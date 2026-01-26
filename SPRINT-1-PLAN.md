# 📋 Sprint 1: Core Modules - Plan de Desarrollo

**Duración Estimada**: 2 semanas  
**Story Points**: 21  
**Estado**: 🔜 Por Iniciar

---

## 🎯 Objetivos del Sprint

Implementar los módulos centrales del sistema que permitirán la gestión de proyectos y desarrolladores, así como la lectura de configuraciones desde archivos YAML.

## 📦 Módulos a Implementar

### 1. Projects Module (8 Story Points)

Gestión completa de proyectos con operaciones CRUD.

#### Entidades
```typescript
// src/modules/projects/entities/project.entity.ts
@Entity('projects')
export class Project {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  name: string;

  @Column({ type: 'varchar' })
  type: GitPlatform;

  @Column()
  repository: string;

  @Column({ nullable: true })
  accessToken?: string;

  @Column({ type: 'varchar' })
  visibility: RepositoryVisibility;

  @Column()
  squad: string;

  @Column({ nullable: true, type: 'text' })
  aiContext?: string;

  @Column({ type: 'varchar' })
  defaultType: ActivityType;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
```

#### Servicios
- `ProjectsService`: Lógica de negocio
  - `create(createProjectDto: CreateProjectDto): Promise<Project>`
  - `findAll(): Promise<Project[]>`
  - `findOne(id: string): Promise<Project>`
  - `update(id: string, updateProjectDto: UpdateProjectDto): Promise<Project>`
  - `remove(id: string): Promise<void>`
  - `findBySquad(squad: string): Promise<Project[]>`

#### Controllers
- `ProjectsController`: Endpoints REST
  - `POST /api/v1/projects` - Crear proyecto
  - `GET /api/v1/projects` - Listar todos
  - `GET /api/v1/projects/:id` - Obtener uno
  - `PATCH /api/v1/projects/:id` - Actualizar
  - `DELETE /api/v1/projects/:id` - Eliminar
  - `GET /api/v1/projects/squad/:squad` - Por squad

#### DTOs
- `CreateProjectDto`
- `UpdateProjectDto`
- `ProjectResponseDto`

#### Tests
- Unit tests para `ProjectsService`
- E2E tests para `ProjectsController`

---

### 2. Developers Module (8 Story Points)

Gestión de desarrolladores con soporte para múltiples identidades Git.

#### Entidades
```typescript
// src/modules/developers/entities/developer.entity.ts
@Entity('developers')
export class Developer {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  name: string;

  @Column({ unique: true })
  email: string;

  @Column()
  squad: string;

  @Column({ nullable: true })
  calendarId?: string;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @OneToMany(() => GitIdentity, identity => identity.developer, {
    cascade: true,
    eager: true,
  })
  gitIdentities: GitIdentity[];
}

// src/modules/developers/entities/git-identity.entity.ts
@Entity('git_identities')
export class GitIdentity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  email: string;

  @Column()
  name: string;

  @ManyToOne(() => Developer, developer => developer.gitIdentities)
  developer: Developer;
}
```

#### Servicios
- `DevelopersService`: Lógica de negocio
  - `create(createDeveloperDto: CreateDeveloperDto): Promise<Developer>`
  - `findAll(): Promise<Developer[]>`
  - `findOne(id: string): Promise<Developer>`
  - `update(id: string, updateDeveloperDto: UpdateDeveloperDto): Promise<Developer>`
  - `remove(id: string): Promise<void>`
  - `findBySquad(squad: string): Promise<Developer[]>`
  - `addGitIdentity(developerId: string, identity: GitIdentityDto): Promise<Developer>`

#### Controllers
- `DevelopersController`: Endpoints REST
  - `POST /api/v1/developers` - Crear desarrollador
  - `GET /api/v1/developers` - Listar todos
  - `GET /api/v1/developers/:id` - Obtener uno
  - `PATCH /api/v1/developers/:id` - Actualizar
  - `DELETE /api/v1/developers/:id` - Eliminar
  - `GET /api/v1/developers/squad/:squad` - Por squad
  - `POST /api/v1/developers/:id/identities` - Agregar identidad Git

#### DTOs
- `CreateDeveloperDto`
- `UpdateDeveloperDto`
- `DeveloperResponseDto`
- `AddGitIdentityDto`

#### Tests
- Unit tests para `DevelopersService`
- E2E tests para `DevelopersController`

---

### 3. Configuration Module (5 Story Points)

Lectura y validación de archivos de configuración YAML.

#### Servicios
```typescript
// src/modules/configuration/services/yaml-parser.service.ts
@Injectable()
export class YamlParserService {
  /**
   * Parse projects.yaml file
   */
  async parseProjectsConfig(filePath: string): Promise<ProjectsConfig> {
    const content = await fs.readFile(filePath, 'utf-8');
    const parsed = yaml.load(content);
    return this.validateProjectsConfig(parsed);
  }

  /**
   * Validate parsed configuration against schema
   */
  private validateProjectsConfig(config: any): ProjectsConfig {
    // Use class-validator to validate
  }
}

// src/modules/configuration/services/config-loader.service.ts
@Injectable()
export class ConfigLoaderService {
  constructor(
    private yamlParser: YamlParserService,
    private projectsService: ProjectsService,
    private developersService: DevelopersService,
  ) {}

  /**
   * Load configuration from YAML and populate database
   */
  async loadFromYaml(filePath: string): Promise<void> {
    const config = await this.yamlParser.parseProjectsConfig(filePath);
    
    // Load projects
    for (const project of config.projects) {
      await this.projectsService.create(project);
    }
    
    // Load developers
    for (const developer of config.developers) {
      await this.developersService.create(developer);
    }
  }
}
```

#### Controllers
- `ConfigurationController`:
  - `POST /api/v1/config/load` - Cargar desde YAML
  - `POST /api/v1/config/import` - Importar configuración
  - `GET /api/v1/config/export` - Exportar configuración actual

#### Tests
- Unit tests para parseo de YAML
- Tests de validación de schemas
- E2E tests para carga de configuración

---

## 🗂️ Estructura de Archivos Nueva

```
src/modules/
├── projects/
│   ├── dto/
│   │   ├── create-project.dto.ts
│   │   ├── update-project.dto.ts
│   │   └── project-response.dto.ts
│   ├── entities/
│   │   └── project.entity.ts
│   ├── projects.controller.ts
│   ├── projects.service.ts
│   ├── projects.module.ts
│   ├── projects.controller.spec.ts
│   └── projects.service.spec.ts
│
├── developers/
│   ├── dto/
│   │   ├── create-developer.dto.ts
│   │   ├── update-developer.dto.ts
│   │   ├── add-git-identity.dto.ts
│   │   └── developer-response.dto.ts
│   ├── entities/
│   │   ├── developer.entity.ts
│   │   └── git-identity.entity.ts
│   ├── developers.controller.ts
│   ├── developers.service.ts
│   ├── developers.module.ts
│   ├── developers.controller.spec.ts
│   └── developers.service.spec.ts
│
└── configuration/
    ├── dto/
    │   └── projects-config.dto.ts
    ├── services/
    │   ├── yaml-parser.service.ts
    │   └── config-loader.service.ts
    ├── configuration.controller.ts
    ├── configuration.module.ts
    └── configuration.service.spec.ts
```

---

## 🧪 Criterios de Aceptación

### Projects Module
- [ ] CRUD completo funcional
- [ ] Validación de DTOs
- [ ] Manejo de errores personalizado
- [ ] Tests con cobertura >80%
- [ ] Documentación Swagger completa
- [ ] Endpoints probados con E2E tests

### Developers Module
- [ ] CRUD completo funcional
- [ ] Gestión de identidades Git
- [ ] Relación OneToMany funcionando
- [ ] Validación de emails únicos
- [ ] Tests con cobertura >80%
- [ ] Documentación Swagger completa

### Configuration Module
- [ ] Parseo de YAML funcional
- [ ] Validación de schemas
- [ ] Carga automática a DB
- [ ] Exportación a YAML
- [ ] Manejo de errores robusto
- [ ] Tests unitarios completos

---

## 📊 Endpoints a Implementar

### Projects
```
POST   /api/v1/projects
GET    /api/v1/projects
GET    /api/v1/projects/:id
PATCH  /api/v1/projects/:id
DELETE /api/v1/projects/:id
GET    /api/v1/projects/squad/:squad
```

### Developers
```
POST   /api/v1/developers
GET    /api/v1/developers
GET    /api/v1/developers/:id
PATCH  /api/v1/developers/:id
DELETE /api/v1/developers/:id
GET    /api/v1/developers/squad/:squad
POST   /api/v1/developers/:id/identities
```

### Configuration
```
POST   /api/v1/config/load
POST   /api/v1/config/import
GET    /api/v1/config/export
```

---

## 🔧 Dependencias Nuevas

```json
{
  "dependencies": {
    "js-yaml": "^4.1.0",
    "@types/js-yaml": "^4.0.9"
  }
}
```

---

## ✅ Checklist de Tareas

### Preparación
- [ ] Revisar y entender el plan del Sprint 1
- [ ] Configurar las ramas de desarrollo

### Desarrollo - Projects Module
- [ ] Crear entidad Project
- [ ] Crear DTOs (Create, Update, Response)
- [ ] Implementar ProjectsService
- [ ] Implementar ProjectsController
- [ ] Escribir unit tests
- [ ] Escribir E2E tests
- [ ] Documentar en Swagger

### Desarrollo - Developers Module
- [ ] Crear entidades (Developer, GitIdentity)
- [ ] Crear DTOs
- [ ] Implementar DevelopersService
- [ ] Implementar DevelopersController
- [ ] Escribir unit tests
- [ ] Escribir E2E tests
- [ ] Documentar en Swagger

### Desarrollo - Configuration Module
- [ ] Crear YamlParserService
- [ ] Crear ConfigLoaderService
- [ ] Implementar validaciones
- [ ] Implementar ConfigurationController
- [ ] Escribir unit tests
- [ ] Escribir E2E tests

### Testing e Integración
- [ ] Ejecutar todos los tests
- [ ] Verificar cobertura de código >80%
- [ ] Probar integración entre módulos
- [ ] Probar carga desde YAML de ejemplo

### Documentación
- [ ] Actualizar README con nuevos endpoints
- [ ] Actualizar QUICKSTART con ejemplos
- [ ] Documentar formato de YAML
- [ ] Crear ejemplos de uso

---

## 🎯 Objetivos de Aprendizaje

1. Diseño de APIs RESTful con NestJS
2. Relaciones en TypeORM (OneToMany, ManyToOne)
3. Validación de DTOs con class-validator
4. Testing de servicios y controladores
5. Parseo y validación de archivos YAML

---

## 📈 Métricas Esperadas

- **Cobertura de tests**: >80%
- **Endpoints implementados**: 15+
- **Entidades creadas**: 3
- **Tests pasando**: 100%
- **Documentación Swagger**: Completa

---

## 🚀 Comandos Útiles

```bash
# Generar módulo de proyectos
nest g module projects
nest g controller projects
nest g service projects

# Generar módulo de desarrolladores
nest g module developers
nest g controller developers
nest g service developers

# Generar módulo de configuración
nest g module configuration
nest g controller configuration
nest g service configuration

# Ejecutar tests
npm run test
npm run test:e2e
npm run test:cov

# Ejecutar en desarrollo
npm run start:dev
```

---

**Inicio Estimado**: Por confirmar  
**Fin Estimado**: Por confirmar  
**Revisión**: Al finalizar el sprint

¿Listo para comenzar el Sprint 1? 🚀
