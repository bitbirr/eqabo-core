const multer = require('multer');
const path = require('path');
const fs = require('fs').promises;
const crypto = require('crypto');
const sharp = require('sharp');
const logger = require('./logger');

// File type configurations
const FILE_TYPES = {
  IMAGE: {
    extensions: ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg'],
    mimeTypes: ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml'],
    maxSize: 10 * 1024 * 1024, // 10MB
    folder: 'images'
  },
  DOCUMENT: {
    extensions: ['.pdf', '.doc', '.docx', '.txt', '.rtf'],
    mimeTypes: ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'text/plain', 'application/rtf'],
    maxSize: 25 * 1024 * 1024, // 25MB
    folder: 'documents'
  },
  AVATAR: {
    extensions: ['.jpg', '.jpeg', '.png', '.webp'],
    mimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
    maxSize: 5 * 1024 * 1024, // 5MB
    folder: 'avatars'
  },
  PROPERTY: {
    extensions: ['.jpg', '.jpeg', '.png', '.webp'],
    mimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
    maxSize: 15 * 1024 * 1024, // 15MB
    folder: 'properties'
  }
};

// Upload directories
const UPLOAD_BASE_DIR = path.join(process.cwd(), 'uploads');
const TEMP_DIR = path.join(UPLOAD_BASE_DIR, 'temp');

/**
 * Ensure upload directories exist
 */
async function ensureUploadDirectories() {
  try {
    await fs.mkdir(UPLOAD_BASE_DIR, { recursive: true });
    await fs.mkdir(TEMP_DIR, { recursive: true });
    
    for (const fileType of Object.values(FILE_TYPES)) {
      const dir = path.join(UPLOAD_BASE_DIR, fileType.folder);
      await fs.mkdir(dir, { recursive: true });
    }
    
    logger.info('Upload directories ensured');
  } catch (error) {
    logger.error('Failed to create upload directories', { error: error.message });
    throw error;
  }
}

/**
 * Generate unique filename
 * @param {string} originalName - Original filename
 * @param {string} userId - User ID for namespacing
 * @returns {string} - Unique filename
 */
function generateUniqueFilename(originalName, userId = 'anonymous') {
  const ext = path.extname(originalName).toLowerCase();
  const timestamp = Date.now();
  const random = crypto.randomBytes(8).toString('hex');
  const userHash = crypto.createHash('md5').update(userId).digest('hex').substring(0, 8);
  
  return `${userHash}_${timestamp}_${random}${ext}`;
}

/**
 * Validate file type and size
 * @param {Object} file - Multer file object
 * @param {string} fileType - File type key from FILE_TYPES
 * @returns {Object} - Validation result
 */
function validateFile(file, fileType) {
  const config = FILE_TYPES[fileType];
  
  if (!config) {
    return { valid: false, error: 'Invalid file type configuration' };
  }
  
  // Check file size
  if (file.size > config.maxSize) {
    return { 
      valid: false, 
      error: `File size exceeds limit of ${(config.maxSize / 1024 / 1024).toFixed(1)}MB` 
    };
  }
  
  // Check file extension
  const ext = path.extname(file.originalname).toLowerCase();
  if (!config.extensions.includes(ext)) {
    return { 
      valid: false, 
      error: `File extension ${ext} not allowed. Allowed: ${config.extensions.join(', ')}` 
    };
  }
  
  // Check MIME type
  if (!config.mimeTypes.includes(file.mimetype)) {
    return { 
      valid: false, 
      error: `File type ${file.mimetype} not allowed` 
    };
  }
  
  return { valid: true };
}

/**
 * Create multer storage configuration
 * @param {string} fileType - File type key from FILE_TYPES
 * @returns {Object} - Multer storage configuration
 */
function createStorage(fileType) {
  return multer.diskStorage({
    destination: async (req, file, cb) => {
      try {
        const config = FILE_TYPES[fileType];
        const uploadDir = path.join(UPLOAD_BASE_DIR, config.folder);
        await fs.mkdir(uploadDir, { recursive: true });
        cb(null, uploadDir);
      } catch (error) {
        cb(error);
      }
    },
    filename: (req, file, cb) => {
      const userId = req.user?.id || 'anonymous';
      const filename = generateUniqueFilename(file.originalname, userId);
      cb(null, filename);
    }
  });
}

/**
 * Create multer upload middleware
 * @param {string} fileType - File type key from FILE_TYPES
 * @param {Object} options - Additional options
 * @returns {Object} - Multer middleware
 */
function createUploadMiddleware(fileType, options = {}) {
  const config = FILE_TYPES[fileType];
  const { multiple = false, maxFiles = 5 } = options;
  
  const upload = multer({
    storage: createStorage(fileType),
    limits: {
      fileSize: config.maxSize,
      files: multiple ? maxFiles : 1
    },
    fileFilter: (req, file, cb) => {
      const validation = validateFile(file, fileType);
      if (validation.valid) {
        cb(null, true);
      } else {
        cb(new Error(validation.error), false);
      }
    }
  });
  
  return multiple ? upload.array('files', maxFiles) : upload.single('file');
}

/**
 * Process uploaded image (resize, optimize)
 * @param {string} filePath - Path to uploaded file
 * @param {Object} options - Processing options
 * @returns {Object} - Processing result
 */
async function processImage(filePath, options = {}) {
  try {
    const {
      resize = null,
      quality = 85,
      format = null,
      createThumbnail = false,
      thumbnailSize = { width: 300, height: 300 }
    } = options;
    
    const ext = path.extname(filePath).toLowerCase();
    const isVector = ext === '.svg';
    
    // Skip processing for SVG files
    if (isVector) {
      return {
        processed: false,
        originalPath: filePath,
        reason: 'SVG files are not processed'
      };
    }
    
    let pipeline = sharp(filePath);
    
    // Get image metadata
    const metadata = await pipeline.metadata();
    
    // Resize if specified
    if (resize) {
      pipeline = pipeline.resize(resize.width, resize.height, {
        fit: resize.fit || 'inside',
        withoutEnlargement: true
      });
    }
    
    // Set format and quality
    if (format === 'webp' || (!format && ext !== '.webp')) {
      pipeline = pipeline.webp({ quality });
    } else if (format === 'jpeg' || ext === '.jpg' || ext === '.jpeg') {
      pipeline = pipeline.jpeg({ quality });
    } else if (format === 'png' || ext === '.png') {
      pipeline = pipeline.png({ quality });
    }
    
    // Process main image
    const processedPath = filePath.replace(ext, format ? `.${format}` : '.webp');
    await pipeline.toFile(processedPath);
    
    // Create thumbnail if requested
    let thumbnailPath = null;
    if (createThumbnail) {
      thumbnailPath = filePath.replace(ext, '_thumb.webp');
      await sharp(filePath)
        .resize(thumbnailSize.width, thumbnailSize.height, {
          fit: 'cover',
          position: 'center'
        })
        .webp({ quality: 80 })
        .toFile(thumbnailPath);
    }
    
    // Remove original if format changed
    if (processedPath !== filePath) {
      await fs.unlink(filePath);
    }
    
    return {
      processed: true,
      originalPath: filePath,
      processedPath,
      thumbnailPath,
      metadata: {
        width: metadata.width,
        height: metadata.height,
        format: metadata.format,
        size: metadata.size
      }
    };
  } catch (error) {
    logger.error('Image processing failed', {
      filePath,
      error: error.message
    });
    throw error;
  }
}

/**
 * Delete uploaded file
 * @param {string} filePath - Path to file to delete
 * @returns {boolean} - Success status
 */
async function deleteFile(filePath) {
  try {
    await fs.unlink(filePath);
    logger.info('File deleted', { filePath });
    return true;
  } catch (error) {
    if (error.code !== 'ENOENT') {
      logger.error('Failed to delete file', {
        filePath,
        error: error.message
      });
    }
    return false;
  }
}

/**
 * Clean up old temporary files
 * @param {number} maxAge - Maximum age in milliseconds (default: 24 hours)
 */
async function cleanupTempFiles(maxAge = 24 * 60 * 60 * 1000) {
  try {
    const files = await fs.readdir(TEMP_DIR);
    const now = Date.now();
    let deletedCount = 0;
    
    for (const file of files) {
      const filePath = path.join(TEMP_DIR, file);
      const stats = await fs.stat(filePath);
      
      if (now - stats.mtime.getTime() > maxAge) {
        await deleteFile(filePath);
        deletedCount++;
      }
    }
    
    logger.info('Temporary files cleanup completed', {
      deletedCount,
      totalFiles: files.length
    });
  } catch (error) {
    logger.error('Temporary files cleanup failed', {
      error: error.message
    });
  }
}

/**
 * Get file URL for serving
 * @param {string} filePath - File path
 * @param {string} baseUrl - Base URL for the application
 * @returns {string} - Public file URL
 */
function getFileUrl(filePath, baseUrl = process.env.BASE_URL || 'http://localhost:3000') {
  const relativePath = path.relative(UPLOAD_BASE_DIR, filePath);
  return `${baseUrl}/uploads/${relativePath.replace(/\\/g, '/')}`;
}

/**
 * Get file info
 * @param {string} filePath - File path
 * @returns {Object} - File information
 */
async function getFileInfo(filePath) {
  try {
    const stats = await fs.stat(filePath);
    const ext = path.extname(filePath).toLowerCase();
    
    return {
      path: filePath,
      size: stats.size,
      extension: ext,
      mimeType: getMimeType(ext),
      created: stats.birthtime,
      modified: stats.mtime,
      isImage: FILE_TYPES.IMAGE.extensions.includes(ext)
    };
  } catch (error) {
    logger.error('Failed to get file info', {
      filePath,
      error: error.message
    });
    return null;
  }
}

/**
 * Get MIME type from extension
 * @param {string} ext - File extension
 * @returns {string} - MIME type
 */
function getMimeType(ext) {
  const mimeTypes = {
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.gif': 'image/gif',
    '.webp': 'image/webp',
    '.svg': 'image/svg+xml',
    '.pdf': 'application/pdf',
    '.doc': 'application/msword',
    '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    '.txt': 'text/plain',
    '.rtf': 'application/rtf'
  };
  
  return mimeTypes[ext] || 'application/octet-stream';
}

module.exports = {
  FILE_TYPES,
  UPLOAD_BASE_DIR,
  TEMP_DIR,
  ensureUploadDirectories,
  generateUniqueFilename,
  validateFile,
  createUploadMiddleware,
  processImage,
  deleteFile,
  cleanupTempFiles,
  getFileUrl,
  getFileInfo,
  getMimeType
};