# eQabo.com Backend Service

A complete, production-ready backend service for eQabo.com - a modern property rental platform that powers Admin Dashboard, Owners Portal, Telegram Bot, and future mobile applications.

## 🚀 Features

### Core Platforms
- **Admin Dashboard** - Complete administrative control panel
- **Owners Portal** - Property management for property owners
- **Telegram Bot** - Automated notifications and user interactions
- **Mobile Apps API** - Ready for future mobile app integration

### Key Capabilities
- 🔐 **Advanced Authentication** - JWT with refresh tokens, 2FA, email verification
- 🏠 **Property Management** - Full CRUD operations with image uploads
- 📅 **Booking System** - Complete reservation management
- 💰 **Payment Integration** - Ready for payment processing
- 🤖 **AI Services** - OpenAI GPT-4o-mini + PuterAI (Gemini)
- 📧 **Email System** - Transactional emails with templates
- 🔔 **Telegram Integration** - Bot commands and admin alerts
- 📊 **Analytics & Monitoring** - Health checks, metrics, logging
- 🔒 **Security** - RLS policies, rate limiting, input validation
- 📁 **File Management** - Image processing, document uploads

## 🛠 Tech Stack

### Runtime & Framework
- **Node.js 20+** - Latest LTS runtime
- **Express 5.x** - Modern web framework
- **PostgreSQL** - Primary database with Neon hosting
- **pgvector** - Vector similarity search for AI features

### AI & External Services
- **OpenAI GPT-4o-mini** - Advanced language model
- **PuterAI Service** - Gemini integration (no API key required)
- **Telegram Bot API** - Real-time notifications
- **Nodemailer** - Email delivery system

### Security & Middleware
- **Helmet** - Security headers
- **CORS** - Cross-origin resource sharing
- **express-rate-limit** - Rate limiting
- **bcryptjs** - Password hashing
- **jsonwebtoken** - JWT authentication

### Logging & Monitoring
- **Winston** - Structured logging with daily rotation
- **Pino** - High-performance JSON logging
- **Health Checks** - System monitoring endpoints
- **Swagger** - Auto-generated API documentation

### Development Tools
- **ESLint** - Code linting
- **Prettier** - Code formatting
- **Nodemon** - Development auto-restart
- **Jest** - Testing framework

## 📋 Prerequisites

- Node.js 20+ and npm 10+
- PostgreSQL database (Neon recommended)
- OpenAI API key
- Telegram Bot token (optional)
- SMTP email service (optional)

## 🚀 Quick Start

### 1. Clone and Install

```bash
git clone https://github.com/eqabo/eqabo-core.git
cd eqabo-core
npm install
```

### 2. Environment Setup

```bash
cp .env.example .env
# Edit .env with your configuration
```

### 3. Database Setup

```bash
# Run database migrations
npm run db:migrate

# Seed initial data (optional)
npm run db:seed
```

### 4. Start Development Server

```bash
npm run dev
```

The server will start at `http://localhost:3000`

## 📖 API Documentation

Once the server is running, visit:
- **Swagger UI**: `http://localhost:3000/api-docs`
- **Health Check**: `http://localhost:3000/health`
- **API Spec**: `http://localhost:3000/api-docs.json`

## 🗂 Project Structure

```
eqabo-core/
├── src/
│   ├── database/           # Database configuration and schemas
│   │   ├── connection.js   # PostgreSQL connection with pooling
│   │   ├── schema.sql      # Database schema with RLS
│   │   └── rls-policies.sql # Row Level Security policies
│   ├── middleware/         # Express middleware
│   │   ├── auth.js         # Authentication & authorization
│   │   ├── errorHandler.js # Global error handling
│   │   └── requestLogger.js # Request logging
│   ├── routes/             # API route handlers
│   │   ├── auth.js         # Authentication endpoints
│   │   ├── admin.js        # Admin dashboard API
│   │   ├── owners.js       # Owners portal API
│   │   ├── telegram.js     # Telegram bot API
│   │   ├── ai.js           # AI services integration
│   │   └── upload.js       # File upload handling
│   ├── utils/              # Utility functions
│   │   ├── logger.js       # Logging configuration
│   │   ├── email.js        # Email service
│   │   ├── telegram.js     # Telegram bot service
│   │   ├── ai.js           # AI utilities
│   │   ├── upload.js       # File upload utilities
│   │   ├── healthCheck.js  # Health monitoring
│   │   └── swagger.js      # API documentation
│   └── server.js           # Main application entry point
├── uploads/                # File upload directory
├── logs/                   # Application logs
├── tests/                  # Test files
├── .env.example           # Environment variables template
├── .gitignore             # Git ignore rules
├── eslint.config.js       # ESLint configuration
├── .prettierrc            # Prettier configuration
├── package.json           # Dependencies and scripts
└── README.md              # This file
```

## 🔧 Configuration

### Environment Variables

Key configuration options in `.env`:

```env
# Application
NODE_ENV=development
PORT=3000
BASE_URL=http://localhost:3000

# Database (Neon PostgreSQL)
DATABASE_URL=postgresql://user:pass@host:5432/db?sslmode=require

# Authentication
JWT_SECRET=your-secret-key
JWT_EXPIRES_IN=15m

# AI Services
OPENAI_API_KEY=sk-your-openai-key
PUTERAI_BASE_URL=https://api.puter.com/ai

# Telegram Bot
TELEGRAM_BOT_TOKEN=your-bot-token
TELEGRAM_ADMIN_CHAT_IDS=123456789

# Email
SMTP_HOST=smtp.gmail.com
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
```

See `.env.example` for complete configuration options.

## 🔐 Security Features

### Authentication & Authorization
- JWT tokens with refresh mechanism
- Role-based access control (admin, owner, user)
- Email verification and password reset
- Account lockout after failed attempts
- API key authentication for external services

### Database Security
- Row Level Security (RLS) policies
- Prepared statements (SQL injection prevention)
- Connection pooling with limits
- Encrypted sensitive data

### API Security
- Rate limiting per IP and user
- CORS configuration
- Security headers (Helmet)
- Input validation and sanitization
- File upload restrictions

## 🤖 AI Integration

### OpenAI GPT-4o-mini
- Chat conversations with context
- Property description generation
- Text translation
- Usage tracking and limits

### PuterAI (Gemini)
- Alternative AI provider
- No API key required
- Automatic fallback option

## 📱 Telegram Bot

### Features
- User registration and management
- Property notifications
- Booking alerts
- Admin commands
- Statistics and monitoring

### Commands
- `/start` - Welcome message
- `/help` - Available commands
- `/status` - Bot status
- `/stats` - Platform statistics (admin)
- `/users` - User management (admin)

## 📧 Email System

### Features
- Transactional emails
- HTML templates with Handlebars
- Email verification
- Password reset
- Booking confirmations
- Admin alerts

### Templates
- Welcome email
- Email verification
- Password reset
- Booking confirmation
- Payment receipt

## 📊 Monitoring & Logging

### Health Checks
- Database connectivity
- External service status
- Memory and CPU usage
- Response time monitoring

### Logging
- Structured JSON logs (Pino)
- Daily log rotation (Winston)
- Security event logging
- Performance monitoring
- Error tracking with context

## 🧪 Testing

```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Generate coverage report
npm run test:coverage
```

## 🚀 Deployment

### Production Setup

1. **Environment Configuration**
   ```bash
   NODE_ENV=production
   # Set all production environment variables
   ```

2. **Database Migration**
   ```bash
   npm run db:migrate
   ```

3. **Build and Start**
   ```bash
   npm run build
   npm start
   ```

### Docker Deployment

```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
EXPOSE 3000
CMD ["npm", "start"]
```

### PM2 Process Manager

```bash
# Install PM2
npm install -g pm2

# Start application
pm2 start src/server.js --name eqabo-core

# Monitor
pm2 monit

# View logs
pm2 logs eqabo-core
```

## 📝 API Endpoints

### Authentication
- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login
- `POST /api/auth/refresh` - Refresh token
- `POST /api/auth/logout` - User logout
- `POST /api/auth/verify-email` - Email verification
- `POST /api/auth/forgot-password` - Password reset request
- `POST /api/auth/reset-password` - Password reset

### Admin Dashboard
- `GET /api/admin/dashboard` - Dashboard overview
- `GET /api/admin/users` - User management
- `GET /api/admin/properties` - Property management
- `GET /api/admin/bookings` - Booking oversight
- `GET /api/admin/analytics` - Platform analytics

### Owners Portal
- `GET /api/owners/dashboard` - Owner dashboard
- `POST /api/owners/properties` - Create property
- `GET /api/owners/properties` - List properties
- `PUT /api/owners/properties/:id` - Update property
- `GET /api/owners/bookings` - Booking management
- `GET /api/owners/earnings` - Earnings tracking

### AI Services
- `POST /api/ai/chat` - AI chat conversation
- `POST /api/ai/generate-description` - Property description
- `POST /api/ai/translate` - Text translation
- `GET /api/ai/usage` - AI usage statistics

### File Upload
- `POST /api/upload/avatar` - Upload user avatar
- `POST /api/upload/property-images` - Upload property images
- `POST /api/upload/document` - Upload documents
- `GET /api/upload/files` - List uploaded files
- `DELETE /api/upload/files/:id` - Delete file

### Telegram Bot
- `POST /api/telegram/webhook` - Telegram webhook
- `POST /api/telegram/send-message` - Send message
- `GET /api/telegram/users` - Telegram users
- `GET /api/telegram/stats` - Bot statistics

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

### Development Guidelines

- Follow ESLint and Prettier configurations
- Write tests for new features
- Update documentation
- Use conventional commit messages
- Ensure all tests pass

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🆘 Support

- **Documentation**: [API Docs](http://localhost:3000/api-docs)
- **Issues**: [GitHub Issues](https://github.com/eqabo/eqabo-core/issues)
- **Email**: support@eqabo.com

## 🙏 Acknowledgments

- [Express.js](https://expressjs.com/) - Web framework
- [PostgreSQL](https://www.postgresql.org/) - Database
- [Neon](https://neon.tech/) - Database hosting
- [OpenAI](https://openai.com/) - AI services
- [Telegram](https://telegram.org/) - Bot platform

---

**eQabo.com** - Making property rental simple and efficient.