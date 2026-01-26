# Sprint 4: AI Integration - Gemini Analysis

## 🎯 Objetivo del Sprint

Implementar integración con Gemini AI para análisis inteligente de commits, generación de descripciones de actividades, y clasificación automática del trabajo de desarrolladores.

## 📊 Story Points: 34

## 🏆 Sprint Goals

1. **Gemini Service (8 SP)**: Servicio base de integración con Gemini AI
2. **Commit Analyzer (8 SP)**: Análisis individual de commits con IA
3. **Activity Generator (8 SP)**: Generación de actividades descriptivas
4. **Prompt Engineering (5 SP)**: Templates optimizados de prompts
5. **AI Cache (3 SP)**: Sistema de caché para respuestas IA
6. **Cost Tracking (2 SP)**: Seguimiento de uso y costos

---

## 📋 Módulos a Implementar

### 1. AI Module Base (8 SP)

#### **GeminiService** (5 SP)
**Objetivo**: Servicio base para interactuar con Gemini AI

**Features**:
- Integración con `@google/generative-ai`
- Soporte para gemini-1.5-flash y gemini-1.5-pro
- Configuración de temperature, topP, topK
- Safety settings configurables
- Error handling y retry logic
- Token counting

**Archivos**:
- `src/modules/ai/services/gemini.service.ts`
- `src/modules/ai/config/ai.config.ts`

**Métodos principales**:
```typescript
class GeminiService {
  async generateText(prompt: string, options?: GenerationOptions): Promise<string>
  async generateStructuredOutput<T>(prompt: string, schema: Schema): Promise<T>
  async chat(messages: ChatMessage[]): Promise<string>
  countTokens(text: string): number
}
```

#### **AI Configuration** (2 SP)
**Objetivo**: Configuración centralizada de IA

```typescript
// ai.config.ts
{
  gemini: {
    apiKey: process.env.GEMINI_API_KEY,
    model: 'gemini-1.5-flash', // or gemini-1.5-pro
    temperature: 0.7,
    maxOutputTokens: 2048,
    safetySettings: [...]
  }
}
```

#### **AI Module Setup** (1 SP)
**Archivo**: `src/modules/ai/ai.module.ts`

---

### 2. Commit Analyzer Service (8 SP)

#### **CommitAnalyzerService** (5 SP)
**Objetivo**: Analizar commits individuales con IA

**Tasks**:
- Extraer información clave del commit
- Generar descripción clara de cambios
- Clasificar tipo de actividad
- Estimar complejidad y horas

**Métodos**:
```typescript
class CommitAnalyzerService {
  async analyzeCommit(commit: GitCommitInfo): Promise<CommitAnalysis>
  async batchAnalyze(commits: GitCommitInfo[]): Promise<CommitAnalysis[]>
}

interface CommitAnalysis {
  activityDescription: string;
  activityType: ActivityType;
  notes: string;
  estimatedHours: number;
  confidence: 'high' | 'medium' | 'low';
  tags: string[];
}
```

#### **Prompt Templates** (3 SP)
**Objetivo**: Templates optimizados para análisis de commits

```typescript
const COMMIT_ANALYSIS_PROMPT = `
Analyze this Git commit and extract key information:

Commit Message: {message}
Files Changed: {files}
Lines Added: {linesAdded}
Lines Deleted: {linesDeleted}
File Types: {fileTypes}

Generate a JSON response with:
{
  "activityDescription": "Clear description of what was done",
  "activityType": "Backend|Frontend|DevOps|Testing|Documentation",
  "notes": "Detailed explanation of changes and context",
  "estimatedHours": 2.5,
  "confidence": "high|medium|low",
  "tags": ["api", "database", "performance"]
}
`;
```

---

### 3. Activity Generator Service (8 SP)

#### **ActivityGeneratorService** (5 SP)
**Objetivo**: Generar actividades agrupadas de múltiples commits

**Features**:
- Agrupar commits relacionados
- Generar descripción unificada
- Detectar features completas
- Crear notas contextuales

**Métodos**:
```typescript
class ActivityGeneratorService {
  async generateActivities(
    commits: GitCommitInfo[],
    options?: GenerationOptions
  ): Promise<Activity[]>
  
  async refineActivity(activity: Activity): Promise<Activity>
}

interface Activity {
  date: Date;
  type: ActivityType;
  description: string;
  notes: string;
  hours: number;
  commits: string[]; // hashes
  confidence: 'high' | 'medium' | 'low';
}
```

#### **Commit Grouping Logic** (3 SP)
**Objetivo**: Lógica para agrupar commits relacionados

**Estrategias**:
- Por fecha (mismo día)
- Por archivos modificados (overlap >50%)
- Por mensaje (keywords similares)
- Por IA (análisis semántico)

---

### 4. Prompt Engineering (5 SP)

#### **Prompt Templates Manager** (3 SP)
**Objetivo**: Sistema de templates de prompts

**Templates**:
1. **Single Commit Analysis**
2. **Batch Commit Analysis**
3. **Activity Generation**
4. **Activity Refinement**
5. **Classification**

**Archivo**: `src/modules/ai/templates/prompts.ts`

```typescript
export const PromptTemplates = {
  COMMIT_ANALYSIS: (commit: GitCommitInfo) => `...`,
  BATCH_ANALYSIS: (commits: GitCommitInfo[]) => `...`,
  ACTIVITY_GENERATION: (commits: GitCommitInfo[]) => `...`,
  ACTIVITY_REFINEMENT: (activity: Activity) => `...`,
  CLASSIFICATION: (text: string) => `...`,
};
```

#### **Prompt Optimization** (2 SP)
**Objetivo**: Optimizar prompts para mejores resultados

- Few-shot examples
- Clear instructions
- Structured output requirements
- Context injection

---

### 5. AI Cache Service (3 SP)

#### **AICacheService** (3 SP)
**Objetivo**: Cache de respuestas de IA para reducir costos

**Features**:
- Cache basado en hash de prompts
- TTL configurable
- Estadísticas de hit/miss
- Invalidación selectiva

**Métodos**:
```typescript
class AICacheService {
  async get<T>(key: string): Promise<T | null>
  async set<T>(key: string, value: T, ttl?: number): Promise<void>
  async invalidate(pattern: string): Promise<void>
  getStats(): CacheStats
}
```

**Storage**: In-memory Map (Redis en producción)

---

### 6. Cost Tracking Service (2 SP)

#### **CostTrackingService** (2 SP)
**Objetivo**: Tracking de uso y costos de IA

**Métricas**:
- Tokens usados por request
- Costo estimado por modelo
- Uso por desarrollador/proyecto
- Alertas de límites

```typescript
class CostTrackingService {
  trackUsage(model: string, inputTokens: number, outputTokens: number): void
  getUsageStats(period: 'day' | 'week' | 'month'): UsageStats
  estimateCost(): number
}
```

---

## 🗂️ Estructura de Archivos

```
src/modules/ai/
├── ai.module.ts
├── config/
│   └── ai.config.ts
├── services/
│   ├── gemini.service.ts
│   ├── commit-analyzer.service.ts
│   ├── activity-generator.service.ts
│   ├── ai-cache.service.ts
│   ├── cost-tracking.service.ts
│   └── index.ts
├── templates/
│   ├── prompts.ts
│   └── index.ts
├── interfaces/
│   ├── ai.interface.ts
│   ├── commit-analysis.interface.ts
│   ├── activity.interface.ts
│   └── index.ts
└── dto/
    ├── analyze-commit.dto.ts
    ├── generate-activity.dto.ts
    └── index.ts
```

---

## 📦 Dependencias

```bash
npm install @google/generative-ai
```

---

## 🎨 Interfaces y Types

### **CommitAnalysis**
```typescript
export interface CommitAnalysis {
  activityDescription: string;
  activityType: ActivityType;
  notes: string;
  estimatedHours: number;
  confidence: ConfidenceLevel;
  tags: string[];
  metadata: {
    filesAnalyzed: number;
    linesChanged: number;
    aiModel: string;
    processingTime: number;
  };
}

export enum ActivityType {
  BACKEND = 'Backend',
  FRONTEND = 'Frontend',
  DEVOPS = 'DevOps',
  TESTING = 'Testing',
  DOCUMENTATION = 'Documentation',
  REFACTORING = 'Refactoring',
  BUGFIX = 'Bugfix',
  FEATURE = 'Feature',
  RESEARCH = 'Research',
}

export enum ConfidenceLevel {
  HIGH = 'high',
  MEDIUM = 'medium',
  LOW = 'low',
}
```

### **Activity**
```typescript
export interface Activity {
  date: Date;
  type: ActivityType;
  description: string;
  notes: string;
  hours: number;
  commits: string[];
  confidence: ConfidenceLevel;
  aiGenerated: boolean;
  aiModel: string;
}
```

---

## 🧪 Tests

### **GeminiService Tests**
```typescript
describe('GeminiService', () => {
  it('should generate text from prompt', async () => {
    const text = await geminiService.generateText('Test prompt');
    expect(text).toBeDefined();
  });

  it('should handle rate limiting', async () => {
    // Test retry logic
  });

  it('should count tokens correctly', () => {
    const tokens = geminiService.countTokens('Hello world');
    expect(tokens).toBeGreaterThan(0);
  });
});
```

### **CommitAnalyzerService Tests**
```typescript
describe('CommitAnalyzerService', () => {
  it('should analyze single commit', async () => {
    const analysis = await service.analyzeCommit(mockCommit);
    expect(analysis.activityDescription).toBeDefined();
    expect(analysis.activityType).toBeDefined();
  });

  it('should classify commit type correctly', async () => {
    const backendCommit = { ...mockCommit, files: ['src/service.ts'] };
    const analysis = await service.analyzeCommit(backendCommit);
    expect(analysis.activityType).toBe(ActivityType.BACKEND);
  });
});
```

---

## 📈 Criterios de Aceptación

### Gemini Service
- [x] Conecta con Gemini AI API
- [x] Genera texto a partir de prompts
- [x] Maneja errores y retry logic
- [x] Cuenta tokens correctamente
- [x] Tests pasando con >85% coverage

### Commit Analyzer
- [x] Analiza commits individuales
- [x] Genera descripciones claras
- [x] Clasifica tipo de actividad
- [x] Estima horas basándose en complejidad
- [x] Tests pasando

### Activity Generator
- [x] Agrupa commits relacionados
- [x] Genera actividades descriptivas
- [x] Crea notas contextuales
- [x] Tests pasando

### AI Cache
- [x] Cache funcional reduce llamadas a IA
- [x] Estadísticas de hit/miss disponibles
- [x] TTL configurable

### Cost Tracking
- [x] Tracking de tokens usado
- [x] Estimación de costos
- [x] Estadísticas disponibles

---

## 🎯 Definición de "Done"

- [ ] GeminiService implementado y funcional
- [ ] CommitAnalyzerService implementado
- [ ] ActivityGeneratorService implementado
- [ ] Prompt templates optimizados
- [ ] AI Cache implementado
- [ ] Cost Tracking implementado
- [ ] Tests unitarios escritos y pasando (>85% coverage)
- [ ] Build exitoso sin errores
- [ ] Documentación actualizada
- [ ] Commit del sprint realizado

---

## 📊 Estimación de Tiempo

| Tarea | SP | Horas |
|-------|----|----|
| Gemini Service | 5 | 12h |
| AI Configuration | 2 | 5h |
| AI Module Setup | 1 | 2h |
| Commit Analyzer | 5 | 12h |
| Prompt Templates | 3 | 7h |
| Activity Generator | 5 | 12h |
| Commit Grouping | 3 | 7h |
| Prompt Engineering | 5 | 12h |
| AI Cache | 3 | 7h |
| Cost Tracking | 2 | 5h |
| **Total** | **34** | **81h** |

**Duración estimada**: 2 semanas (2 developers)

---

## 🚀 Orden de Implementación

1. **Día 1-2**: AI Module base + GeminiService
2. **Día 3-4**: Prompt templates + CommitAnalyzerService
3. **Día 5-6**: ActivityGeneratorService
4. **Día 7-8**: Commit grouping logic
5. **Día 9-10**: AI Cache + Cost Tracking
6. **Día 11-12**: Integration con GitService
7. **Día 13-14**: Tests y documentación

---

## 🔗 Integración con GitService

El GitService se actualizará para usar AI:

```typescript
@Injectable()
export class GitService {
  constructor(
    // ... existing dependencies
    private readonly commitAnalyzer: CommitAnalyzerService,
    private readonly activityGenerator: ActivityGeneratorService,
  ) {}

  async analyzeRepository(projectId: string): Promise<AnalysisResult> {
    // 1. Extract commits (existing logic)
    const commits = await this.extractCommits(projectId);
    
    // 2. Analyze with AI (NEW)
    const analyses = await this.commitAnalyzer.batchAnalyze(commits);
    
    // 3. Generate activities (NEW)
    const activities = await this.activityGenerator.generateActivities(
      commits,
      analyses,
    );
    
    // 4. Save to database
    await this.saveActivities(activities);
    
    return { commitsAnalyzed: commits.length, activitiesGenerated: activities.length };
  }
}
```

---

## 📝 Notas Técnicas

### Modelos Gemini

- **gemini-1.5-flash**: Rápido, económico, bueno para análisis básico
- **gemini-1.5-pro**: Más potente, mejor para análisis complejo

### Costos Estimados (Gemini 1.5 Flash)

- Input: $0.075 / 1M tokens
- Output: $0.30 / 1M tokens

**Estimación por commit**:
- Input: ~500 tokens (mensaje, archivos, stats)
- Output: ~300 tokens (análisis JSON)
- Costo: ~$0.0004 por commit

**1000 commits/mes**: ~$0.40

### Rate Limits

- Gemini Flash: 15 RPM (requests per minute)
- Gemini Pro: 2 RPM

Implementar throttling y queue para evitar errores.

---

## 🎉 Próximos Pasos (Sprint 5)

Después de Sprint 4:
- Sprint 5: Multi-AI Provider (Claude, OpenAI)
- Activity Classification avanzada
- Time estimation ML model
- PR/MR detection y análisis
