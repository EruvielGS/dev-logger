# DevLogger Backend - Quick Start Guide

## First Time Setup

### 1. Install Dependencies
```bash
npm install
```

This will install all required packages including:
- NestJS core and platform
- TypeORM and SQLite
- Winston for logging
- Swagger for API documentation
- And more...

### 2. Configure Environment
```bash
# Copy the example environment file
cp .env.example .env

# Edit .env with your settings (optional, defaults work for development)
# The default configuration is ready to use!
```

### 3. Start the Application
```bash
# Development mode with hot reload
npm run start:dev
```

The server will start on http://localhost:3000

### 4. Access the Application

- **API Base URL**: http://localhost:3000/api/v1
- **Swagger Docs**: http://localhost:3000/api/docs
- **Health Check**: http://localhost:3000/api/v1/health

## What's Working Right Now

### ✅ Sprint 0 - Foundation Complete

1. **Health Check Endpoints**
   - GET /api/v1/health - Full health check
   - GET /api/v1/health/live - Liveness probe
   - GET /api/v1/health/ready - Readiness probe

2. **Swagger Documentation**
   - Interactive API documentation
   - Try out endpoints directly from browser

3. **Database**
   - SQLite database auto-created in `./data/devlogger.sqlite`
   - Auto-synchronization in development mode

4. **Logging**
   - Structured logging with Winston
   - Log files in `./logs/` directory
   - Console output with colors

5. **Error Handling**
   - Global exception filter
   - Consistent error response format
   - Stack traces in development mode

## Testing the API

### Using cURL

```bash
# Health check
curl http://localhost:3000/api/v1/health

# Liveness probe
curl http://localhost:3000/api/v1/health/live

# Readiness probe
curl http://localhost:3000/api/v1/health/ready
```

### Using Swagger UI

1. Open http://localhost:3000/api/docs
2. Expand any endpoint
3. Click "Try it out"
4. Click "Execute"

## Running Tests

```bash
# Unit tests
npm run test

# E2E tests
npm run test:e2e

# Test coverage
npm run test:cov
```

## Development Workflow

```bash
# Start development server
npm run start:dev

# Run linter
npm run lint

# Format code
npm run format

# Build for production
npm run build

# Run production build
npm run start:prod
```

## Project Structure

```
back/
├── src/
│   ├── config/              # Configuration and validation
│   ├── modules/
│   │   ├── common/          # Shared code (DTOs, exceptions, logger)
│   │   ├── database/        # Database configuration
│   │   └── health/          # Health check module
│   ├── app.module.ts        # Root module
│   └── main.ts              # Application entry point
├── data/                    # SQLite database (auto-created)
├── logs/                    # Log files (auto-created)
├── test/                    # E2E tests
└── .env                     # Environment configuration
```

## Next Steps (Sprint 1)

The foundation is ready! Next sprint will add:

- Project management (CRUD operations)
- Developer management (CRUD operations)
- Configuration service for YAML files
- More comprehensive testing

## Troubleshooting

### Port already in use
```bash
# Change PORT in .env file
PORT=3001
```

### Database issues
```bash
# Delete and recreate database
rm -rf data/
# Restart the application
```

### Module not found
```bash
# Reinstall dependencies
rm -rf node_modules package-lock.json
npm install
```

## Need Help?

- Check the main README.md for detailed documentation
- Review Swagger docs at http://localhost:3000/api/docs
- Check logs in `./logs/` directory

---

**Happy Coding! 🚀**
