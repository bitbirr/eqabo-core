const express = require('express');
const path = require('path');
const { authenticateToken, requireRole } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errorHandler');
const db = require('../database/connection');
const logger = require('../utils/logger');
const {
  createUploadMiddleware,
  processImage,
  deleteFile,
  getFileUrl,
  getFileInfo,
  FILE_TYPES
} = require('../utils/upload');

const router = express.Router();

/**
 * @swagger
 * components:
 *   schemas:
 *     UploadResponse:
 *       type: object
 *       properties:
 *         success:
 *           type: boolean
 *         file:
 *           type: object
 *           properties:
 *             id:
 *               type: string
 *             filename:
 *               type: string
 *             originalName:
 *               type: string
 *             url:
 *               type: string
 *             size:
 *               type: integer
 *             mimeType:
 *               type: string
 *             category:
 *               type: string
 *         message:
 *           type: string
 *     
 *     FileInfo:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *         filename:
 *           type: string
 *         originalName:
 *           type: string
 *         url:
 *           type: string
 *         size:
 *           type: integer
 *         mimeType:
 *           type: string
 *         category:
 *           type: string
 *         uploadedBy:
 *           type: string
 *         uploadedAt:
 *           type: string
 *           format: date-time
 */

/**
 * Save file record to database
 */
async function saveFileRecord(file, userId, category, metadata = {}) {
  const query = `
    INSERT INTO uploads (
      filename, original_name, file_path, file_size, mime_type, 
      category, uploaded_by, metadata
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
    RETURNING id, filename, original_name, file_path, file_size, 
             mime_type, category, uploaded_at
  `;
  
  const values = [
    file.filename,
    file.originalname,
    file.path,
    file.size,
    file.mimetype,
    category,
    userId,
    JSON.stringify(metadata)
  ];
  
  const result = await db.query(query, values);
  return result.rows[0];
}

/**
 * @swagger
 * /api/upload/avatar:
 *   post:
 *     summary: Upload user avatar
 *     tags: [Upload]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               file:
 *                 type: string
 *                 format: binary
 *                 description: Avatar image file
 *     responses:
 *       200:
 *         description: Avatar uploaded successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/UploadResponse'
 *       400:
 *         description: Invalid file or upload error
 *       401:
 *         description: Unauthorized
 */
router.post('/avatar', 
  authenticateToken,
  createUploadMiddleware('AVATAR'),
  asyncHandler(async (req, res) => {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No file uploaded'
      });
    }

    try {
      // Process the image
      const processResult = await processImage(req.file.path, {
        resize: { width: 400, height: 400, fit: 'cover' },
        quality: 90,
        format: 'webp',
        createThumbnail: true,
        thumbnailSize: { width: 150, height: 150 }
      });

      // Update file path if processed
      if (processResult.processed) {
        req.file.path = processResult.processedPath;
        req.file.filename = path.basename(processResult.processedPath);
      }

      // Save to database
      const fileRecord = await saveFileRecord(
        req.file, 
        req.user.id, 
        'avatar',
        {
          processed: processResult.processed,
          thumbnailPath: processResult.thumbnailPath,
          originalMetadata: processResult.metadata
        }
      );

      // Update user's avatar
      await db.query(
        'UPDATE users SET avatar_url = $1 WHERE id = $2',
        [getFileUrl(req.file.path), req.user.id]
      );

      logger.info('Avatar uploaded', {
        userId: req.user.id,
        fileId: fileRecord.id,
        filename: fileRecord.filename
      });

      res.json({
        success: true,
        file: {
          id: fileRecord.id,
          filename: fileRecord.filename,
          originalName: fileRecord.original_name,
          url: getFileUrl(req.file.path),
          size: fileRecord.file_size,
          mimeType: fileRecord.mime_type,
          category: fileRecord.category
        },
        message: 'Avatar uploaded successfully'
      });
    } catch (error) {
      // Clean up file on error
      if (req.file?.path) {
        await deleteFile(req.file.path);
      }
      throw error;
    }
  })
);

/**
 * @swagger
 * /api/upload/property-images:
 *   post:
 *     summary: Upload property images
 *     tags: [Upload]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               files:
 *                 type: array
 *                 items:
 *                   type: string
 *                   format: binary
 *                 description: Property image files (max 10)
 *               propertyId:
 *                 type: string
 *                 description: Property ID (optional for new properties)
 *     responses:
 *       200:
 *         description: Images uploaded successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 files:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/UploadResponse/properties/file'
 *                 message:
 *                   type: string
 */
router.post('/property-images',
  authenticateToken,
  requireRole(['owner', 'admin']),
  createUploadMiddleware('PROPERTY', { multiple: true, maxFiles: 10 }),
  asyncHandler(async (req, res) => {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No files uploaded'
      });
    }

    const { propertyId } = req.body;
    const uploadedFiles = [];
    const errors = [];

    try {
      for (const file of req.files) {
        try {
          // Process the image
          const processResult = await processImage(file.path, {
            resize: { width: 1200, height: 800, fit: 'inside' },
            quality: 85,
            format: 'webp',
            createThumbnail: true,
            thumbnailSize: { width: 400, height: 300 }
          });

          // Update file path if processed
          if (processResult.processed) {
            file.path = processResult.processedPath;
            file.filename = path.basename(processResult.processedPath);
          }

          // Save to database
          const fileRecord = await saveFileRecord(
            file,
            req.user.id,
            'property_image',
            {
              propertyId,
              processed: processResult.processed,
              thumbnailPath: processResult.thumbnailPath,
              originalMetadata: processResult.metadata
            }
          );

          uploadedFiles.push({
            id: fileRecord.id,
            filename: fileRecord.filename,
            originalName: fileRecord.original_name,
            url: getFileUrl(file.path),
            thumbnailUrl: processResult.thumbnailPath ? getFileUrl(processResult.thumbnailPath) : null,
            size: fileRecord.file_size,
            mimeType: fileRecord.mime_type,
            category: fileRecord.category
          });
        } catch (error) {
          errors.push({
            filename: file.originalname,
            error: error.message
          });
          // Clean up file on error
          await deleteFile(file.path);
        }
      }

      logger.info('Property images uploaded', {
        userId: req.user.id,
        propertyId,
        uploadedCount: uploadedFiles.length,
        errorCount: errors.length
      });

      res.json({
        success: true,
        files: uploadedFiles,
        errors: errors.length > 0 ? errors : undefined,
        message: `${uploadedFiles.length} images uploaded successfully${errors.length > 0 ? `, ${errors.length} failed` : ''}`
      });
    } catch (error) {
      // Clean up all files on error
      for (const file of req.files) {
        await deleteFile(file.path);
      }
      throw error;
    }
  })
);

/**
 * @swagger
 * /api/upload/document:
 *   post:
 *     summary: Upload document
 *     tags: [Upload]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               file:
 *                 type: string
 *                 format: binary
 *                 description: Document file
 *               category:
 *                 type: string
 *                 description: Document category
 *                 enum: [contract, invoice, receipt, other]
 *     responses:
 *       200:
 *         description: Document uploaded successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/UploadResponse'
 */
router.post('/document',
  authenticateToken,
  createUploadMiddleware('DOCUMENT'),
  asyncHandler(async (req, res) => {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No file uploaded'
      });
    }

    const { category = 'other' } = req.body;

    try {
      // Save to database
      const fileRecord = await saveFileRecord(
        req.file,
        req.user.id,
        `document_${category}`,
        { documentCategory: category }
      );

      logger.info('Document uploaded', {
        userId: req.user.id,
        fileId: fileRecord.id,
        filename: fileRecord.filename,
        category
      });

      res.json({
        success: true,
        file: {
          id: fileRecord.id,
          filename: fileRecord.filename,
          originalName: fileRecord.original_name,
          url: getFileUrl(req.file.path),
          size: fileRecord.file_size,
          mimeType: fileRecord.mime_type,
          category: fileRecord.category
        },
        message: 'Document uploaded successfully'
      });
    } catch (error) {
      // Clean up file on error
      await deleteFile(req.file.path);
      throw error;
    }
  })
);

/**
 * @swagger
 * /api/upload/files:
 *   get:
 *     summary: Get user's uploaded files
 *     tags: [Upload]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: category
 *         schema:
 *           type: string
 *         description: Filter by file category
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *         description: Page number
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *         description: Items per page
 *     responses:
 *       200:
 *         description: Files retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 files:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/FileInfo'
 *                 pagination:
 *                   $ref: '#/components/schemas/Pagination'
 */
router.get('/files',
  authenticateToken,
  asyncHandler(async (req, res) => {
    const { category, page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;

    let query = `
      SELECT id, filename, original_name, file_path, file_size, mime_type, 
             category, uploaded_at, metadata
      FROM uploads 
      WHERE uploaded_by = $1
    `;
    const values = [req.user.id];

    if (category) {
      query += ' AND category = $2';
      values.push(category);
    }

    query += ' ORDER BY uploaded_at DESC LIMIT $' + (values.length + 1) + ' OFFSET $' + (values.length + 2);
    values.push(limit, offset);

    const result = await db.query(query, values);

    // Get total count
    let countQuery = 'SELECT COUNT(*) FROM uploads WHERE uploaded_by = $1';
    const countValues = [req.user.id];
    if (category) {
      countQuery += ' AND category = $2';
      countValues.push(category);
    }
    const countResult = await db.query(countQuery, countValues);
    const total = parseInt(countResult.rows[0].count);

    const files = result.rows.map(file => ({
      id: file.id,
      filename: file.filename,
      originalName: file.original_name,
      url: getFileUrl(file.file_path),
      size: file.file_size,
      mimeType: file.mime_type,
      category: file.category,
      uploadedAt: file.uploaded_at,
      metadata: file.metadata
    }));

    res.json({
      success: true,
      files,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  })
);

/**
 * @swagger
 * /api/upload/files/{fileId}:
 *   delete:
 *     summary: Delete uploaded file
 *     tags: [Upload]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: fileId
 *         required: true
 *         schema:
 *           type: string
 *         description: File ID
 *     responses:
 *       200:
 *         description: File deleted successfully
 *       404:
 *         description: File not found
 *       403:
 *         description: Not authorized to delete this file
 */
router.delete('/files/:fileId',
  authenticateToken,
  asyncHandler(async (req, res) => {
    const { fileId } = req.params;

    // Get file record
    const fileQuery = `
      SELECT * FROM uploads 
      WHERE id = $1 AND (uploaded_by = $2 OR $3 = ANY(ARRAY['admin']))
    `;
    const fileResult = await db.query(fileQuery, [fileId, req.user.id, req.user.role]);

    if (fileResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'File not found or not authorized'
      });
    }

    const file = fileResult.rows[0];

    try {
      // Delete physical file
      await deleteFile(file.file_path);

      // Delete thumbnail if exists
      const metadata = file.metadata || {};
      if (metadata.thumbnailPath) {
        await deleteFile(metadata.thumbnailPath);
      }

      // Delete database record
      await db.query('DELETE FROM uploads WHERE id = $1', [fileId]);

      logger.info('File deleted', {
        userId: req.user.id,
        fileId,
        filename: file.filename
      });

      res.json({
        success: true,
        message: 'File deleted successfully'
      });
    } catch (error) {
      logger.error('Failed to delete file', {
        fileId,
        error: error.message
      });
      throw error;
    }
  })
);

/**
 * @swagger
 * /api/upload/cleanup:
 *   post:
 *     summary: Cleanup orphaned files (Admin only)
 *     tags: [Upload]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Cleanup completed
 *       403:
 *         description: Admin access required
 */
router.post('/cleanup',
  authenticateToken,
  requireRole(['admin']),
  asyncHandler(async (req, res) => {
    // Find orphaned files (files in database but not on disk)
    const filesQuery = 'SELECT id, file_path, filename FROM uploads';
    const filesResult = await db.query(filesQuery);
    
    let orphanedCount = 0;
    const orphanedFiles = [];

    for (const file of filesResult.rows) {
      try {
        await getFileInfo(file.file_path);
      } catch (error) {
        // File doesn't exist on disk
        orphanedFiles.push(file.id);
        orphanedCount++;
      }
    }

    // Remove orphaned records
    if (orphanedFiles.length > 0) {
      await db.query(
        'DELETE FROM uploads WHERE id = ANY($1)',
        [orphanedFiles]
      );
    }

    logger.info('File cleanup completed', {
      userId: req.user.id,
      orphanedCount,
      totalFiles: filesResult.rows.length
    });

    res.json({
      success: true,
      message: `Cleanup completed. Removed ${orphanedCount} orphaned records.`,
      stats: {
        totalFiles: filesResult.rows.length,
        orphanedFiles: orphanedCount,
        cleanFiles: filesResult.rows.length - orphanedCount
      }
    });
  })
);

module.exports = router;