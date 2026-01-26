# Sprint 3: Git Integration - Remote Platforms

## 🎯 Objetivo del Sprint

Implementar la integración con plataformas Git remotas (GitLab, GitHub, Bitbucket) para extraer commits, Pull Requests, y Merge Requests de repositorios privados y públicos.

## 📊 Story Points: 28

## 🏆 Sprint Goals

1. **GitLab Integration (10 SP)**: Servicio completo de integración con GitLab
2. **GitHub Integration (10 SP)**: Servicio completo de integración con GitHub  
3. **Bitbucket Integration (6 SP)**: Servicio básico de integración con Bitbucket
4. **Unified Interface (2 SP)**: Abstracción común para todas las plataformas

---

## 📋 Módulos a Implementar

### 1. GitLab Integration Module (10 SP)

#### **GitLabService** (5 SP)
**Objetivo**: Servicio para interactuar con GitLab API

**Tasks**:
- [ ] Integración con `@gitbeaker/node`
- [ ] Authentication con Personal Access Tokens
- [ ] Rate limiting y retry logic
- [ ] Manejo de paginación
- [ ] Error handling específico de GitLab

**Archivos**:
- `src/modules/git/services/platforms/gitlab.service.ts`
- `src/modules/git/services/platforms/gitlab.service.spec.ts`

**Endpoints a usar**:
```typescript
// GitLab API endpoints
GET /projects/:id/repository/commits
GET /projects/:id/merge_requests
GET /projects/:id/repository/branches
GET /projects/:id/repository/compare
```

**Métodos principales**:
```typescript
class GitLabService {
  async getCommits(projectId: string, options: CommitOptions): Promise<GitCommitInfo[]>
  async getMergeRequests(projectId: string, options: MROptions): Promise<MergeRequest[]>
  async getProjectInfo(projectId: string): Promise<ProjectInfo>
  async validateAccess(projectId: string): Promise<boolean>
}
```

#### **GitLab Commit Extraction** (3 SP)
**Objetivo**: Extraer commits con toda la información relevante

**Tasks**:
- [ ] Mapping de commits de GitLab a formato interno
- [ ] Extracción de MR asociados
- [ ] Pipeline status (opcional)
- [ ] Labels y milestones

**Features**:
- Commits con MR asociado
- Estado de CI/CD pipelines
- Metadatos de MR (labels, assignees, reviewers)
- Discussion threads (comentarios)

#### **GitLab Tests** (2 SP)
**Objetivo**: Tests unitarios y de integración

**Tasks**:
- [ ] Tests de GitLabService
- [ ] Mocks de API responses
- [ ] Tests de error handling
- [ ] Tests de paginación

---

### 2. GitHub Integration Module (10 SP)

#### **GitHubService** (5 SP)
**Objetivo**: Servicio para interactuar con GitHub API

**Tasks**:
- [ ] Integración con `@octokit/rest`
- [ ] Authentication con Personal Access Tokens
- [ ] GraphQL support para queries eficientes
- [ ] Rate limiting (5000 requests/hour)
- [ ] Conditional requests (ETag caching)

**Archivos**:
- `src/modules/git/services/platforms/github.service.ts`
- `src/modules/git/services/platforms/github.service.spec.ts`

**Endpoints a usar**:
```typescript
// GitHub API endpoints
GET /repos/:owner/:repo/commits
GET /repos/:owner/:repo/pulls
GET /repos/:owner/:repo/issues
GET /repos/:owner/:repo/pulls/:number/reviews
```

**Métodos principales**:
```typescript
class GitHubService {
  async getCommits(owner: string, repo: string, options: CommitOptions): Promise<GitCommitInfo[]>
  async getPullRequests(owner: string, repo: string, options: PROptions): Promise<PullRequest[]>
  async getRepoInfo(owner: string, repo: string): Promise<RepoInfo>
  async validateAccess(owner: string, repo: string): Promise<boolean>
}
```

#### **GitHub Commit Extraction** (3 SP)
**Objetivo**: Extraer commits y PRs de GitHub

**Tasks**:
- [ ] Mapping de commits de GitHub a formato interno
- [ ] Extracción de PR asociados
- [ ] Code review comments
- [ ] Check suites y workflow runs

**Features**:
- Commits con PR asociado
- Review comments
- GitHub Actions status
- Issues relacionadas

#### **GitHub Tests** (2 SP)
**Objetivo**: Tests unitarios y de integración

**Tasks**:
- [ ] Tests de GitHubService
- [ ] Mocks de API responses
- [ ] Tests de GraphQL queries
- [ ] Tests de rate limiting

---

### 3. Bitbucket Integration Module (6 SP)

#### **BitbucketService** (4 SP)
**Objetivo**: Servicio básico para Bitbucket

**Tasks**:
- [ ] Integración con Bitbucket REST API v2
- [ ] OAuth authentication
- [ ] Rate limiting handling
- [ ] Error handling específico

**Archivos**:
- `src/modules/git/services/platforms/bitbucket.service.ts`
- `src/modules/git/services/platforms/bitbucket.service.spec.ts`

**Métodos principales**:
```typescript
class BitbucketService {
  async getCommits(workspace: string, repo: string, options: CommitOptions): Promise<GitCommitInfo[]>
  async getPullRequests(workspace: string, repo: string): Promise<PullRequest[]>
  async getRepoInfo(workspace: string, repo: string): Promise<RepoInfo>
}
```

#### **Bitbucket Tests** (2 SP)
**Objetivo**: Tests básicos

---

### 4. Unified Git Interface (2 SP)

#### **GitPlatformFactory** (1 SP)
**Objetivo**: Factory para crear instancias según plataforma

**Tasks**:
- [ ] Factory pattern implementation
- [ ] Service registry
- [ ] Dynamic service loading

**Archivo**:
- `src/modules/git/services/platforms/git-platform.factory.ts`

```typescript
class GitPlatformFactory {
  create(type: GitPlatformType, config: PlatformConfig): IGitPlatform
}
```

#### **IGitPlatform Interface** (1 SP)
**Objetivo**: Interface común para todas las plataformas

**Archivo**:
- `src/modules/git/interfaces/git-platform.interface.ts`

```typescript
interface IGitPlatform {
  getCommits(identifier: string, options: CommitOptions): Promise<GitCommitInfo[]>
  getPullRequests(identifier: string, options: PROptions): Promise<PullRequest[]>
  validateAccess(identifier: string): Promise<boolean>
  getPlatformType(): GitPlatformType
}
```

---

## 🗂️ Estructura de Archivos

```
src/modules/git/
├── services/
│   ├── platforms/
│   │   ├── gitlab.service.ts           # NEW
│   │   ├── gitlab.service.spec.ts      # NEW
│   │   ├── github.service.ts           # NEW
│   │   ├── github.service.spec.ts      # NEW
│   │   ├── bitbucket.service.ts        # NEW
│   │   ├── bitbucket.service.spec.ts   # NEW
│   │   ├── git-platform.factory.ts     # NEW
│   │   └── index.ts                    # NEW
│   ├── local-git.service.ts
│   ├── file-type-analyzer.service.ts
│   ├── identity-matcher.service.ts
│   └── index.ts                        # UPDATE
├── interfaces/
│   ├── git-platform.interface.ts       # NEW
│   ├── platform-config.interface.ts    # NEW
│   └── index.ts                        # NEW
├── dto/
│   ├── platform-config.dto.ts          # NEW
│   └── index.ts                        # UPDATE
├── entities/
│   ├── commit.entity.ts
│   └── index.ts
├── git.service.ts                      # UPDATE para usar platforms
├── git.controller.ts
└── git.module.ts                       # UPDATE con nuevos providers
```

---

## 📦 Nuevas Dependencias

```bash
npm install @gitbeaker/node       # GitLab API
npm install @octokit/rest         # GitHub API (REST)
npm install @octokit/graphql      # GitHub API (GraphQL)
```

---

## 🎨 DTOs y Interfaces

### **PlatformConfig DTO**
```typescript
export class PlatformConfigDto {
  @IsEnum(GitPlatformType)
  type: GitPlatformType;

  @IsString()
  @IsOptional()
  accessToken?: string;

  @IsString()
  @IsOptional()
  baseUrl?: string;  // Para GitLab self-hosted

  @IsNumber()
  @IsOptional()
  rateLimit?: number;
}
```

### **GitPlatformType Enum**
```typescript
export enum GitPlatformType {
  LOCAL = 'local',
  GITLAB = 'gitlab',
  GITHUB = 'github',
  BITBUCKET = 'bitbucket',
}
```

### **MergeRequest / PullRequest Interface**
```typescript
export interface MergeRequest {
  id: number;
  iid: number;
  title: string;
  description: string;
  state: 'opened' | 'closed' | 'merged';
  author: {
    name: string;
    email: string;
  };
  mergedAt?: Date;
  sourceBranch: string;
  targetBranch: string;
  commits: string[];  // commit hashes
  labels?: string[];
  assignees?: string[];
}
```

---

## 🧪 Tests

### **GitLab Service Tests**
```typescript
describe('GitLabService', () => {
  it('should fetch commits from GitLab project', async () => {
    // Mock GitLab API response
    // Assert commits are correctly parsed
  });

  it('should handle pagination correctly', async () => {
    // Test multi-page responses
  });

  it('should retry on rate limit', async () => {
    // Test retry logic
  });

  it('should extract MR information', async () => {
    // Test MR extraction
  });
});
```

### **GitHub Service Tests**
```typescript
describe('GitHubService', () => {
  it('should fetch commits from GitHub repo', async () => {
    // Mock GitHub API response
  });

  it('should use GraphQL for efficient queries', async () => {
    // Test GraphQL usage
  });

  it('should respect ETag caching', async () => {
    // Test conditional requests
  });
});
```

### **Factory Tests**
```typescript
describe('GitPlatformFactory', () => {
  it('should create GitLab service', () => {
    const service = factory.create(GitPlatformType.GITLAB, config);
    expect(service).toBeInstanceOf(GitLabService);
  });

  it('should create GitHub service', () => {
    const service = factory.create(GitPlatformType.GITHUB, config);
    expect(service).toBeInstanceOf(GitHubService);
  });

  it('should throw error for unknown platform', () => {
    expect(() => factory.create('unknown', config)).toThrow();
  });
});
```

---

## 🔄 Actualización de GitService

El `GitService` existente se actualizará para usar las plataformas remotas:

```typescript
@Injectable()
export class GitService {
  constructor(
    @InjectRepository(Commit)
    private readonly commitRepository: Repository<Commit>,
    private readonly projectsService: ProjectsService,
    private readonly localGitService: LocalGitService,
    private readonly gitPlatformFactory: GitPlatformFactory,  // NEW
    private readonly identityMatcherService: IdentityMatcherService,
    private readonly logger: LoggerService,
  ) {}

  async analyzeRepository(
    projectId: string,
    startDate?: Date,
    endDate?: Date,
    authorEmail?: string,
  ): Promise<AnalysisResult> {
    const project = await this.projectsService.findOne(projectId);
    
    let commits: GitCommitInfo[];
    
    // Determine platform and fetch commits
    if (project.type === 'local') {
      commits = await this.localGitService.getCommits(project.repositoryPath);
    } else {
      const platform = this.gitPlatformFactory.create(project.type, {
        accessToken: project.accessToken,
        baseUrl: project.baseUrl,
      });
      commits = await platform.getCommits(project.repository, {
        since: startDate,
        until: endDate,
        author: authorEmail,
      });
    }
    
    // Rest of analysis logic...
  }
}
```

---

## 📈 Criterios de Aceptación

### GitLab Integration
- [x] Puede autenticarse con token de acceso personal
- [x] Extrae commits de un proyecto
- [x] Extrae Merge Requests
- [x] Maneja paginación correctamente
- [x] Maneja rate limiting
- [x] Tests pasando con >85% coverage

### GitHub Integration
- [x] Puede autenticarse con token de acceso personal
- [x] Extrae commits de un repositorio
- [x] Extrae Pull Requests
- [x] Usa GraphQL para queries eficientes
- [x] Respeta ETag caching
- [x] Tests pasando con >85% coverage

### Bitbucket Integration
- [x] Puede autenticarse con OAuth
- [x] Extrae commits básicos
- [x] Extrae Pull Requests básicos
- [x] Tests pasando con >85% coverage

### Unified Interface
- [x] Factory crea instancias correctas
- [x] Todas las plataformas implementan la misma interface
- [x] GitService puede usar cualquier plataforma transparentemente

---

## 🎯 Definición de "Done"

- [ ] Todos los servicios de plataforma implementados
- [ ] Tests unitarios escritos y pasando (>85% coverage)
- [ ] GitService actualizado para usar plataformas remotas
- [ ] Documentación de API actualizada
- [ ] Build exitoso sin errores
- [ ] Code review completado
- [ ] Integration tests pasando
- [ ] Commit del sprint realizado

---

## 📊 Estimación de Tiempo

| Tarea | SP | Horas Estimadas |
|-------|----|----|
| GitLab Service | 5 | 12h |
| GitLab Commit Extraction | 3 | 7h |
| GitLab Tests | 2 | 5h |
| GitHub Service | 5 | 12h |
| GitHub Commit Extraction | 3 | 7h |
| GitHub Tests | 2 | 5h |
| Bitbucket Service | 4 | 9h |
| Bitbucket Tests | 2 | 5h |
| Unified Interface | 2 | 5h |
| **Total** | **28** | **67h** |

**Duración estimada**: 2 semanas (2 developers)

---

## 🚀 Orden de Implementación

1. **Día 1-2**: Interfaces y Factory pattern
2. **Día 3-5**: GitLab Service completo
3. **Día 6-8**: GitHub Service completo
4. **Día 9-10**: Bitbucket Service básico
5. **Día 11-12**: Integración con GitService
6. **Día 13-14**: Tests, documentación y polish

---

## 📝 Notas Técnicas

### Rate Limiting

Cada plataforma tiene límites diferentes:
- **GitLab**: 10 requests/second (self-hosted configurable)
- **GitHub**: 5000 requests/hour (authenticated)
- **Bitbucket**: 1000 requests/hour

Implementar:
- Exponential backoff
- Request queuing
- Rate limit detection y auto-throttling

### Authentication

- **GitLab**: Personal Access Token con scopes `read_api`, `read_repository`
- **GitHub**: Personal Access Token con scopes `repo`, `read:org`
- **Bitbucket**: OAuth 2.0 o App Password

### Error Handling

Errores comunes:
- 401: Token inválido o expirado
- 403: Rate limit excedido
- 404: Repositorio no encontrado
- 422: Validación fallida

---

## 🎉 Próximos Pasos (Sprint 4)

Después de completar Sprint 3:
- Sprint 4: AI Integration con Gemini
- Análisis inteligente de commits
- Generación automática de descripciones
- Clasificación de actividades
