const nodemailer = require('nodemailer');
const fs = require('fs').promises;
const path = require('path');
const handlebars = require('handlebars');
const logger = require('./logger');

class EmailService {
  constructor() {
    this.transporter = null;
    this.templates = new Map();
    this.init();
  }

  async init() {
    try {
      // Create transporter based on environment
      if (process.env.NODE_ENV === 'production') {
        // Production SMTP configuration
        this.transporter = nodemailer.createTransporter({
          host: process.env.SMTP_HOST,
          port: parseInt(process.env.SMTP_PORT) || 587,
          secure: process.env.SMTP_SECURE === 'true',
          auth: {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASS
          },
          pool: true,
          maxConnections: 5,
          maxMessages: 100,
          rateDelta: 1000,
          rateLimit: 5
        });
      } else {
        // Development configuration - use Ethereal for testing
        const testAccount = await nodemailer.createTestAccount();
        this.transporter = nodemailer.createTransporter({
          host: 'smtp.ethereal.email',
          port: 587,
          secure: false,
          auth: {
            user: testAccount.user,
            pass: testAccount.pass
          }
        });
      }

      // Verify connection
      await this.transporter.verify();
      logger.info('Email service initialized successfully');

      // Load email templates
      await this.loadTemplates();
    } catch (error) {
      logger.error('Failed to initialize email service', { error: error.message });
      throw error;
    }
  }

  async loadTemplates() {
    try {
      const templatesDir = path.join(__dirname, '../templates/email');
      
      // Ensure templates directory exists
      try {
        await fs.access(templatesDir);
      } catch {
        await fs.mkdir(templatesDir, { recursive: true });
        await this.createDefaultTemplates(templatesDir);
      }

      const templateFiles = await fs.readdir(templatesDir);
      
      for (const file of templateFiles) {
        if (file.endsWith('.hbs') || file.endsWith('.handlebars')) {
          const templateName = path.basename(file, path.extname(file));
          const templatePath = path.join(templatesDir, file);
          const templateContent = await fs.readFile(templatePath, 'utf8');
          
          this.templates.set(templateName, handlebars.compile(templateContent));
          logger.debug(`Loaded email template: ${templateName}`);
        }
      }

      logger.info(`Loaded ${this.templates.size} email templates`);
    } catch (error) {
      logger.error('Failed to load email templates', { error: error.message });
    }
  }

  async createDefaultTemplates(templatesDir) {
    const templates = {
      'email-verification': `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Verify Your Email - eQabo</title>
    <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background: #2563eb; color: white; padding: 20px; text-align: center; }
        .content { padding: 30px 20px; background: #f9fafb; }
        .button { display: inline-block; background: #2563eb; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; margin: 20px 0; }
        .footer { padding: 20px; text-align: center; color: #666; font-size: 14px; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>Welcome to eQabo!</h1>
        </div>
        <div class="content">
            <h2>Hi {{firstName}},</h2>
            <p>Thank you for signing up for eQabo! To complete your registration, please verify your email address by clicking the button below:</p>
            <p style="text-align: center;">
                <a href="{{verificationUrl}}" class="button">Verify Email Address</a>
            </p>
            <p>This verification link will expire in {{expiresIn}}.</p>
            <p>If you didn't create an account with eQabo, you can safely ignore this email.</p>
            <p>Best regards,<br>The eQabo Team</p>
        </div>
        <div class="footer">
            <p>&copy; 2024 eQabo. All rights reserved.</p>
        </div>
    </div>
</body>
</html>`,

      'password-reset': `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Reset Your Password - eQabo</title>
    <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background: #dc2626; color: white; padding: 20px; text-align: center; }
        .content { padding: 30px 20px; background: #f9fafb; }
        .button { display: inline-block; background: #dc2626; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; margin: 20px 0; }
        .footer { padding: 20px; text-align: center; color: #666; font-size: 14px; }
        .warning { background: #fef2f2; border-left: 4px solid #dc2626; padding: 15px; margin: 20px 0; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>Password Reset Request</h1>
        </div>
        <div class="content">
            <h2>Hi {{firstName}},</h2>
            <p>We received a request to reset your password for your eQabo account. Click the button below to reset your password:</p>
            <p style="text-align: center;">
                <a href="{{resetUrl}}" class="button">Reset Password</a>
            </p>
            <div class="warning">
                <strong>Security Notice:</strong> This password reset link will expire in {{expiresIn}}. If you didn't request this password reset, please ignore this email or contact our support team.
            </div>
            <p>For security reasons, this link can only be used once.</p>
            <p>Best regards,<br>The eQabo Team</p>
        </div>
        <div class="footer">
            <p>&copy; 2024 eQabo. All rights reserved.</p>
        </div>
    </div>
</body>
</html>`,

      'booking-confirmation': `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Booking Confirmation - eQabo</title>
    <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background: #059669; color: white; padding: 20px; text-align: center; }
        .content { padding: 30px 20px; background: #f9fafb; }
        .booking-details { background: white; padding: 20px; border-radius: 8px; margin: 20px 0; }
        .detail-row { display: flex; justify-content: space-between; padding: 10px 0; border-bottom: 1px solid #e5e7eb; }
        .footer { padding: 20px; text-align: center; color: #666; font-size: 14px; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>Booking Confirmed!</h1>
        </div>
        <div class="content">
            <h2>Hi {{guestName}},</h2>
            <p>Your booking has been confirmed! Here are the details:</p>
            <div class="booking-details">
                <h3>{{propertyTitle}}</h3>
                <div class="detail-row">
                    <span><strong>Booking ID:</strong></span>
                    <span>{{bookingId}}</span>
                </div>
                <div class="detail-row">
                    <span><strong>Check-in:</strong></span>
                    <span>{{checkIn}}</span>
                </div>
                <div class="detail-row">
                    <span><strong>Check-out:</strong></span>
                    <span>{{checkOut}}</span>
                </div>
                <div class="detail-row">
                    <span><strong>Guests:</strong></span>
                    <span>{{guests}}</span>
                </div>
                <div class="detail-row">
                    <span><strong>Total Amount:</strong></span>
                    <span><strong>{{totalAmount}}</strong></span>
                </div>
            </div>
            <p>We'll send you check-in instructions closer to your arrival date.</p>
            <p>Have a great stay!</p>
            <p>Best regards,<br>The eQabo Team</p>
        </div>
        <div class="footer">
            <p>&copy; 2024 eQabo. All rights reserved.</p>
        </div>
    </div>
</body>
</html>`,

      'admin-alert': `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Admin Alert - eQabo</title>
    <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background: #f59e0b; color: white; padding: 20px; text-align: center; }
        .content { padding: 30px 20px; background: #f9fafb; }
        .alert-box { background: #fef3c7; border-left: 4px solid #f59e0b; padding: 15px; margin: 20px 0; }
        .footer { padding: 20px; text-align: center; color: #666; font-size: 14px; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>Admin Alert</h1>
        </div>
        <div class="content">
            <h2>{{alertType}}</h2>
            <div class="alert-box">
                <p><strong>Message:</strong> {{message}}</p>
                {{#if details}}
                <p><strong>Details:</strong></p>
                <pre>{{details}}</pre>
                {{/if}}
                <p><strong>Timestamp:</strong> {{timestamp}}</p>
                {{#if userId}}
                <p><strong>User ID:</strong> {{userId}}</p>
                {{/if}}
                {{#if ip}}
                <p><strong>IP Address:</strong> {{ip}}</p>
                {{/if}}
            </div>
            <p>This is an automated alert from the eQabo system.</p>
        </div>
        <div class="footer">
            <p>&copy; 2024 eQabo. All rights reserved.</p>
        </div>
    </div>
</body>
</html>`
    };

    for (const [name, content] of Object.entries(templates)) {
      await fs.writeFile(path.join(templatesDir, `${name}.hbs`), content);
    }

    logger.info('Created default email templates');
  }

  async sendEmail(options) {
    try {
      const {
        to,
        subject,
        template,
        data = {},
        from = process.env.SMTP_FROM || 'noreply@eqabo.com',
        attachments = []
      } = options;

      let html, text;

      if (template && this.templates.has(template)) {
        // Use template
        const templateFn = this.templates.get(template);
        html = templateFn(data);
        
        // Generate plain text version
        text = this.htmlToText(html);
      } else if (options.html) {
        html = options.html;
        text = options.text || this.htmlToText(html);
      } else if (options.text) {
        text = options.text;
      } else {
        throw new Error('Either template, html, or text content is required');
      }

      const mailOptions = {
        from,
        to: Array.isArray(to) ? to.join(', ') : to,
        subject,
        text,
        html,
        attachments
      };

      const result = await this.transporter.sendMail(mailOptions);

      logger.info('Email sent successfully', {
        to: mailOptions.to,
        subject,
        template,
        messageId: result.messageId
      });

      // Log preview URL for development
      if (process.env.NODE_ENV !== 'production' && result.messageId) {
        const previewUrl = nodemailer.getTestMessageUrl(result);
        if (previewUrl) {
          logger.info(`Email preview: ${previewUrl}`);
        }
      }

      return {
        success: true,
        messageId: result.messageId,
        previewUrl: process.env.NODE_ENV !== 'production' ? nodemailer.getTestMessageUrl(result) : null
      };
    } catch (error) {
      logger.error('Failed to send email', {
        error: error.message,
        to: options.to,
        subject: options.subject,
        template: options.template
      });
      
      throw error;
    }
  }

  async sendBulkEmail(recipients, options) {
    const results = [];
    const batchSize = 10;
    
    for (let i = 0; i < recipients.length; i += batchSize) {
      const batch = recipients.slice(i, i + batchSize);
      const batchPromises = batch.map(async (recipient) => {
        try {
          const emailOptions = {
            ...options,
            to: recipient.email,
            data: { ...options.data, ...recipient.data }
          };
          
          const result = await this.sendEmail(emailOptions);
          return { email: recipient.email, success: true, result };
        } catch (error) {
          logger.error('Bulk email failed for recipient', {
            email: recipient.email,
            error: error.message
          });
          return { email: recipient.email, success: false, error: error.message };
        }
      });

      const batchResults = await Promise.allSettled(batchPromises);
      results.push(...batchResults.map(r => r.value || r.reason));

      // Add delay between batches to avoid rate limiting
      if (i + batchSize < recipients.length) {
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    }

    const successful = results.filter(r => r.success).length;
    const failed = results.filter(r => !r.success).length;

    logger.info('Bulk email completed', {
      total: recipients.length,
      successful,
      failed
    });

    return {
      total: recipients.length,
      successful,
      failed,
      results
    };
  }

  htmlToText(html) {
    // Simple HTML to text conversion
    return html
      .replace(/<style[^>]*>.*?<\/style>/gis, '')
      .replace(/<script[^>]*>.*?<\/script>/gis, '')
      .replace(/<[^>]+>/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  async sendAdminAlert(alertType, message, details = null, metadata = {}) {
    try {
      const adminEmails = process.env.ADMIN_EMAILS?.split(',') || [];
      
      if (adminEmails.length === 0) {
        logger.warn('No admin emails configured for alerts');
        return;
      }

      await this.sendEmail({
        to: adminEmails,
        subject: `[eQabo Alert] ${alertType}`,
        template: 'admin-alert',
        data: {
          alertType,
          message,
          details: details ? JSON.stringify(details, null, 2) : null,
          timestamp: new Date().toISOString(),
          ...metadata
        }
      });
    } catch (error) {
      logger.error('Failed to send admin alert', {
        alertType,
        message,
        error: error.message
      });
    }
  }

  async testConnection() {
    try {
      await this.transporter.verify();
      return { success: true, message: 'Email service is working correctly' };
    } catch (error) {
      return { success: false, message: error.message };
    }
  }
}

// Create singleton instance
const emailService = new EmailService();

// Export convenience functions
const sendEmail = (options) => emailService.sendEmail(options);
const sendBulkEmail = (recipients, options) => emailService.sendBulkEmail(recipients, options);
const sendAdminAlert = (alertType, message, details, metadata) => 
  emailService.sendAdminAlert(alertType, message, details, metadata);
const testEmailConnection = () => emailService.testConnection();

module.exports = {
  EmailService,
  emailService,
  sendEmail,
  sendBulkEmail,
  sendAdminAlert,
  testEmailConnection
};