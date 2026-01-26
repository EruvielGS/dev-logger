# 🚀 DevLogger Backend

Automated development timesheet generation system - Backend API built with NestJS

## 📋 Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Tech Stack](#tech-stack)
- [Getting Started](#getting-started)
- [Project Structure](#project-structure)
- [API Documentation](#api-documentation)
- [Development](#development)
- [Testing](#testing)
- [Contributing](#contributing)

## 🎯 Overview

DevLogger is an intelligent system that automatically generates development timesheets by analyzing Git commits, calendar events, and using AI to create meaningful activity descriptions. This backend provides the REST API and core business logic.

## ✨ Features

### Sprint 0 (Current) - Foundation
- ✅ NestJS project setup with TypeScript
- ✅ SQLite database configuration
- ✅ Winston logging system
- ✅ Global exception handling
- ✅ Response standardization
- ✅ Health check endpoints
- ✅ Swagger API documentation
- ✅ Environment configuration with validation

### Upcoming Features
- 🔄 Git integration (local repositories)
- 🔄 Remote Git platforms (GitLab, GitHub, Bitbucket)
- 🔄 AI integration (Gemini, Claude, OpenAI)
- 🔄 Calendar integration
- 🔄 Timesheet generation and management
- 🔄 Export to multiple formats (JSON, Excel, PDF)

## 🛠️ Tech Stack

- **Framework**: NestJS v10
- **Language**: TypeScript 5.x
- **Database**: SQLite (development), PostgreSQL (production)
- **ORM**: TypeORM
- **Logging**: Winston
- **Documentation**: Swagger/OpenAPI
- **Testing**: Jest
- **Code Quality**: ESLint + Prettier

## 🚀 Getting Started

### Prerequisites

- Node.js >= 18.x
- npm >= 9.x

### Installation

1. **Clone the repository**
   ```bash
   cd back
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure environment**
   ```bash
   cp .env.example .env
   # Edit .env with your configuration
   ```

4. **Run the application**
   ```bash
   # Development mode with hot reload
   npm run start:dev

   # Production mode
   npm run build
   npm run start:prod
   ```

5. **Access the application**
   - API: http://localhost:3000/api/v1
   - Swagger Docs: http://localhost:3000/api/docs
   - Health Check: http://localhost:3000/api/v1/health

## 📁 Project Structure

```
back/
├── src/
│   ├── config/                  # Configuration files
│   │   └── config.validation.ts # Environment validation schema
│   ├── modules/
│   │   ├── common/              # Shared utilities
│   │   │   ├── dto/            # Data Transfer Objects
│   │   │   ├── enums/          # Enumerations
│   │   │   ├── exceptions/     # Custom exceptions
│   │   │   ├── filters/        # Exception filters
│   │   │   ├── interceptors/   # Response interceptors
│   │   │   └── services/       # Common services (Logger)
│   │   ├── database/           # Database configuration
│   │   ├── health/             # Health check module
│   │   ├── projects/           # Project management (Sprint 1+)
│   │   ├── developers/         # Developer management (Sprint 1+)
│   │   ├── git/                # Git integration (Sprint 2+)
│   │   └── timesheets/         # Timesheet generation (Sprint 3+)
│   ├── app.module.ts           # Root module
│   └── main.ts                 # Application entry point
├── data/                        # SQLite database files
├── logs/                        # Application logs
├── test/                        # E2E tests
├── .env                         # Environment variables
├── package.json                 # Dependencies
└── README.md                    # This file
```

## 📚 API Documentation

### Health Check Endpoints

#### GET /api/v1/health
Complete health check including database, memory, and disk

**Response**:
```json
{
  "status": "ok",
  "info": {
    "database": {
      "status": "up",
      "message": "Database is responsive"
    },
    "memory_heap": {
      "status": "up"
    },
    "memory_rss": {
      "status": "up"
    },
    "storage": {
      "status": "up"
    }
  }
}
```

#### GET /api/v1/health/live
Liveness probe - checks if application is running

#### GET /api/v1/health/ready
Readiness probe - checks if application is ready to serve traffic

### Interactive Documentation

Visit http://localhost:3000/api/docs for interactive Swagger documentation with try-it-out functionality.

## 💻 Development

### Available Scripts

```bash
# Development
npm run start:dev          # Start with hot reload
npm run start:debug        # Start in debug mode

# Building
npm run build              # Build for production

# Code Quality
npm run lint               # Run ESLint
npm run format             # Format code with Prettier

# Testing
npm run test               # Run unit tests
npm run test:watch         # Run tests in watch mode
npm run test:cov           # Run tests with coverage
npm run test:e2e           # Run E2E tests
```

### Code Style

This project follows strict coding standards:

- **Language**: All code, comments, and logs in English
- **Naming Conventions**:
  - Classes: `PascalCase` (e.g., `GitService`)
  - Functions/Methods: `camelCase` (e.g., `generateTimesheet`)
  - Constants: `UPPER_SNAKE_CASE` (e.g., `MAX_RETRIES`)
  - Files: `kebab-case` (e.g., `git-integration.service.ts`)

- **File Size**: Maximum 200 lines per file when possible
- **Function Size**: Single responsibility, small and focused
- **Comments**: JSDoc for public APIs, inline comments for complex logic

### Commit Guidelines

We use Conventional Commits:

```bash
feat: add support for Bitbucket integration
fix: resolve timezone issue in commit filtering
docs: update API documentation
refactor: improve AI prompt generation logic
test: add unit tests for CommitFilterService
```

## 🧪 Testing

### Unit Tests

```bash
npm run test
```

Unit tests are located alongside the source files with `.spec.ts` extension.

### E2E Tests

```bash
npm run test:e2e
```

E2E tests are located in the `test/` directory.

### Test Coverage

```bash
npm run test:cov
```

Minimum coverage target: 80%

## 🔐 Environment Variables

### Required Variables

- `NODE_ENV`: Environment (development/production/test)
- `PORT`: Server port (default: 3000)
- `DATABASE_PATH`: Path to SQLite database file
- `JWT_SECRET`: Secret for JWT tokens

### Optional Variables

- `LOG_LEVEL`: Logging level (error/warn/info/debug)
- `GEMINI_API_KEY`: Google Gemini API key
- `CLAUDE_API_KEY`: Anthropic Claude API key
- `OPENAI_API_KEY`: OpenAI API key
- `GITLAB_ACCESS_TOKEN`: GitLab personal access token
- `GITHUB_ACCESS_TOKEN`: GitHub personal access token

See `.env.example` for complete list.

## 🗺️ Roadmap

### ✅ Sprint 0: Foundation (Current)
- Project setup and architecture
- Database configuration
- Logging and error handling
- Health checks

### 🔄 Sprint 1: Core Modules (Next)
- Project management
- Developer management
- Configuration service
- YAML parser

### 🔜 Sprint 2: Git Integration - Local
- Local repository scanning
- Commit extraction and parsing
- Developer identity matching
- CLI commands

### 🔜 Sprint 3: Git Integration - Remote
- GitLab integration
- GitHub integration
- Bitbucket integration
- Unified Git interface

### 🔜 Future Sprints
- AI integration for activity generation
- Calendar integration
- Timesheet generation engine
- Export system (JSON, Excel, PDF)
- Web dashboard

## 🤝 Contributing

1. Follow the coding standards
2. Write tests for new features
3. Update documentation
4. Create feature branches: `feature/short-description`
5. Submit pull requests with clear descriptions

## 📝 License

MIT License - see LICENSE file for details

## 👥 Team

DevLogger Team - Building tools to automate the boring stuff!

---

**Made with ❤️ using NestJS**
