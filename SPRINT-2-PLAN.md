# Sprint 2 - Git Integration (Repositorios Locales)

## Objetivos del Sprint 2

Implementar la integración con repositorios Git locales para extraer commits, analizarlos y asociarlos con desarrolladores. Este sprint sienta las bases para el análisis automático de actividades desde control de versiones.

## Story Points: 26
## Duración: 2 semanas

---

## Módulos a Implementar

### 1. Git Module - Core (8 SP)

**Descripción**: Módulo principal para interacción con repositorios Git locales usando `simple-git`.

**Tareas**:
- ✅ Instalar y configurar `simple-git`
- ⏳ Crear `LocalGitService` con operaciones básicas
- ⏳ Implementar `getCommits()` con filtros por fecha y autor
- ⏳ Implementar `cloneRepository()` para repos remotos
- ⏳ Parseo de metadata de commits (hash, author, date, message, files)
- ⏳ Manejo de errores (repo inválido, permisos, no-git)

**Endpoints REST**:
- `POST /git/analyze` - Analizar repositorio local
- `GET /git/commits/:projectId` - Obtener commits de un proyecto
- `POST /git/clone` - Clonar repositorio remoto

**Tests**: 
- Unit tests para LocalGitService
- Tests de manejo de errores
- Tests de parseo de commits

---

### 2. Commit Analysis Module (6 SP)

**Descripción**: Análisis de commits para extraer estadísticas y clasificar cambios.

**Tareas**:
- ⏳ Crear `CommitStatisticsService`
- ⏳ Análisis de líneas añadidas/eliminadas
- ⏳ Análisis de archivos modificados por tipo
- ⏳ Crear `FileTypeAnalyzer` para clasificar archivos
  - Backend: `.ts`, `.js`, `.java`, `.py`, `.go`, `.rb`, `.php`
  - Frontend: `.tsx`, `.jsx`, `.vue`, `.html`, `.css`, `.scss`
  - Config: `.json`, `.yaml`, `.yml`, `.xml`, `.toml`
  - Tests: `.spec.ts`, `.test.js`, `*.test.tsx`
  - Docs: `.md`, `.txt`
- ⏳ Cálculo de complejidad de cambios (tamaño)

**DTOs**:
- `CommitStatisticsDto` - Estadísticas de commit
- `FileChangeDto` - Información de archivo cambiado
- `AnalyzeRepositoryDto` - Request para análisis

**Tests**:
- Tests de clasificación de archivos
- Tests de cálculo de estadísticas
- Tests con diferentes tipos de commits

---

### 3. Developer Identity Matching (5 SP)

**Descripción**: Sistema para asociar commits con desarrolladores registrados basado en email/nombre Git.

**Tareas**:
- ⏳ Crear `IdentityMatcherService`
- ⏳ Matching exacto por email
- ⏳ Matching por nombre (case-insensitive)
- ⏳ Normalización de emails y nombres
- ⏳ Cache de identidades mapeadas
- ⏳ Manejo de desarrolladores no encontrados

**Algoritmo**:
```typescript
1. Normalizar email del commit
2. Buscar en GitIdentity por email exacto
3. Si no encuentra, buscar por nombre normalizado
4. Cachear resultado para próximas búsquedas
5. Retornar Developer o null
```

**Tests**:
- Tests de matching exacto
- Tests de normalización
- Tests de cache
- Tests con identidades no encontradas

---

### 4. Commit Entity & Repository (4 SP)

**Descripción**: Persistencia de commits analizados en base de datos.

**Tareas**:
- ⏳ Crear entity `Commit` con TypeORM
  - hash (PK)
  - projectId (FK → projects)
  - developerId (FK → developers, nullable)
  - authorEmail, authorName
  - date, message
  - filesChanged, linesAdded, linesDeleted
  - analyzed (boolean)
- ⏳ Crear `CommitsService` para CRUD
- ⏳ Evitar duplicados (por hash)
- ⏳ Query builders para filtros complejos

**Endpoints REST**:
- `GET /commits` - Listar commits
- `GET /commits/:hash` - Obtener commit específico
- `GET /commits/developer/:developerId` - Commits por developer
- `GET /commits/project/:projectId` - Commits por proyecto
- `DELETE /commits/:hash` - Eliminar commit

**Tests**:
- Tests CRUD
- Tests de queries con filtros
- Tests de prevención de duplicados

---

### 5. Repository Scanner (3 SP)

**Descripción**: Escaneo de múltiples repositorios y batch processing.

**Tareas**:
- ⏳ Crear `RepositoryScannerService`
- ⏳ Escaneo recursivo de directorios
- ⏳ Detección automática de repos Git
- ⏳ Batch processing para múltiples repos
- ⏳ Progress tracking (opcional)

**Endpoints REST**:
- `POST /git/scan` - Escanear directorio buscando repos
- `POST /git/scan-all` - Analizar todos los proyectos configurados

**Tests**:
- Tests de detección de repos
- Tests de batch processing
- Tests de manejo de errores

---

## Entidades de Base de Datos

### Commit Entity

```typescript
@Entity('commits')
export class Commit {
  @PrimaryColumn()
  hash: string;

  @ManyToOne(() => Project)
  project: Project;

  @ManyToOne(() => Developer, { nullable: true })
  developer?: Developer;

  @Column()
  authorEmail: string;

  @Column()
  authorName: string;

  @Column({ type: 'timestamp' })
  date: Date;

  @Column({ type: 'text' })
  message: string;

  @Column({ type: 'int', default: 0 })
  filesChanged: number;

  @Column({ type: 'int', default: 0 })
  linesAdded: number;

  @Column({ type: 'int', default: 0 })
  linesDeleted: number;

  @Column({ type: 'json', nullable: true })
  files?: FileChange[];

  @Column({ default: false })
  analyzed: boolean;

  @CreateDateColumn()
  createdAt: Date;
}
```

---

## Dependencias Nuevas

```json
{
  "dependencies": {
    "simple-git": "^3.21.0"
  },
  "devDependencies": {
    "@types/simple-git": "^3.0.0"
  }
}
```

---

## Ejemplo de Uso

```typescript
// Analizar repositorio local
POST /git/analyze
{
  "projectId": "123",
  "startDate": "2025-01-01",
  "endDate": "2025-01-31"
}

// Response
{
  "success": true,
  "data": {
    "commitsFound": 45,
    "commitsNew": 12,
    "commitsDuplicate": 33,
    "developers": [
      {
        "name": "John Doe",
        "commits": 15
      }
    ]
  }
}
```

---

## Tests Coverage Target

- Unit tests: >85%
- E2E tests: Endpoints principales
- Integration tests: Git operations

---

## Criterios de Aceptación

✅ El sistema puede clonar repositorios remotos  
✅ El sistema puede extraer commits de repos locales  
✅ Los commits se asocian correctamente con developers  
✅ Se calculan estadísticas de cada commit  
✅ Los archivos se clasifican por tipo correctamente  
✅ No se crean commits duplicados  
✅ Todos los endpoints REST funcionan correctamente  
✅ Tests >85% coverage  
✅ Documentación Swagger actualizada  
✅ SPRINT-2-SUMMARY.md creado  

---

## Notas Técnicas

### Consideraciones de Performance

1. **Batch Processing**: Procesar commits en lotes de 100
2. **Async Operations**: Usar promesas para operaciones Git
3. **Caching**: Cachear resultados de identity matching
4. **Indexing**: Indexes en hash, projectId, developerId, date

### Manejo de Errores

1. Repositorio no existe
2. Repositorio no es Git
3. Permisos insuficientes
4. Developer no encontrado (asignar null)
5. Commit malformado

### Seguridad

1. Validar paths de repositorio (no permitir ../)
2. Sanitizar inputs
3. No exponer rutas absolutas del servidor
4. Limitar tamaño de análisis (max 10000 commits)

---

**Próximo Sprint**: Sprint 3 - Git Integration (Plataformas Remotas: GitHub, GitLab, Bitbucket)
