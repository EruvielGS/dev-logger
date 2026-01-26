# Sprint 6: Multi-Provider AI & Advanced Classification

**Duración estimada:** 2 semanas  
**Story Points:** 30  
**Objetivo:** Desacoplar de Gemini, agregar soporte para múltiples providers de IA (Claude, OpenAI), y mejorar el sistema de clasificación de actividades.

---

## Tareas

### 1. AI Provider Abstraction (5 SP)

#### 1.1 IAIProvider Interface (1 SP)
**Archivo:** `src/modules/ai/interfaces/ai-provider.interface.ts`
```typescript
interface IAIProvider {
  name: string;
  isAvailable(): boolean;
  generateText(prompt: string, options?: GenerationOptions): Promise<string>;
  generateStructuredOutput<T>(prompt: string, schema: any): Promise<T>;
  estimateCost(prompt: string, response?: string): Promise<CostEstimate>;
  countTokens(text: string): Promise<number>;
}
```

#### 1.2 Provider Registry (2 SP)
**Archivo:** `src/modules/ai/services/ai-provider-registry.service.ts`
- Registro centralizado de providers disponibles
- `registerProvider(provider: IAIProvider): void`
- `getProvider(name: string): IAIProvider`
- `getAvailableProviders(): IAIProvider[]`
- `getPreferredProvider(): IAIProvider` (basado en config)

#### 1.3 Provider Factory (2 SP)
**Archivo:** `src/modules/ai/services/ai-provider-factory.service.ts`
- Factory pattern para crear instancias
- Configuración dinámica de API keys
- Validación de credenciales

---

### 2. Claude Integration (Anthropic) (8 SP)

#### 2.1 ClaudeService Implementation (4 SP)
**Archivo:** `src/modules/ai/services/claude.service.ts`
- SDK: `@anthropic-ai/sdk`
- Models: `claude-3-5-sonnet-20241022`, `claude-3-haiku-20240307`
- System prompts support
- Streaming support (opcional)
- Implements `IAIProvider`

#### 2.2 Claude-specific Features (2 SP)
- **Thinking tokens**: Para razonamiento complejo
- **Tool use**: Function calling similar a OpenAI
- **Vision**: Análisis de imágenes (futuro)

#### 2.3 Cost Tracking para Claude (1 SP)
- Pricing: 
  - Claude 3.5 Sonnet: $3/$15 per 1M tokens (in/out)
  - Claude 3 Haiku: $0.25/$1.25 per 1M tokens
- Integración con `CostTrackingService`

#### 2.4 Tests (1 SP)
- Unit tests para ClaudeService
- Mock de Anthropic SDK
- Test de fallback cuando falla

---

### 3. OpenAI Integration (7 SP)

#### 3.1 OpenAIService Implementation (3 SP)
**Archivo:** `src/modules/ai/services/openai.service.ts`
- SDK: `openai`
- Models: `gpt-4`, `gpt-4-turbo`, `gpt-3.5-turbo`
- Function calling para structured output
- Implements `IAIProvider`

#### 3.2 Structured Output con Function Calling (2 SP)
```typescript
const response = await openai.chat.completions.create({
  model: 'gpt-4',
  messages: [...],
  tools: [{
    type: 'function',
    function: {
      name: 'analyze_commits',
      parameters: commitAnalysisSchema,
    },
  }],
  tool_choice: { type: 'function', function: { name: 'analyze_commits' } },
});
```

#### 3.3 Cost Tracking para OpenAI (1 SP)
- Pricing:
  - GPT-4 Turbo: $10/$30 per 1M tokens
  - GPT-3.5 Turbo: $0.50/$1.50 per 1M tokens
- Token counting con `tiktoken`

#### 3.4 Tests (1 SP)
- Unit tests para OpenAIService
- Mock de OpenAI SDK
- Structured output validation

---

### 4. Fallback System (5 SP)

#### 4.1 AIFallbackService (3 SP)
**Archivo:** `src/modules/ai/services/ai-fallback.service.ts`

**Features:**
- **Provider priority list**: Configurable en `.env`
  ```
  AI_PROVIDER_PRIORITY=claude,gemini,openai
  ```
- **Circuit breaker**: Prevenir cascadas de fallos
  - Tras 3 fallos consecutivos, marcar provider como "down" por 5 minutos
  - Retry con exponential backoff
- **Automatic switching**: Si provider falla, intentar siguiente
- **Health checks**: Ping cada 60 segundos a providers "down"

#### 4.2 Circuit Breaker Implementation (2 SP)
```typescript
class CircuitBreaker {
  private failures = 0;
  private state: 'closed' | 'open' | 'half-open' = 'closed';
  private nextAttempt: Date;

  async execute<T>(fn: () => Promise<T>): Promise<T> {
    if (this.state === 'open' && Date.now() < this.nextAttempt.getTime()) {
      throw new Error('Circuit breaker is OPEN');
    }
    // ...
  }
}
```

---

### 5. Enhanced Activity Classification (5 SP)

#### 5.1 ActivityClassifierService (3 SP)
**Archivo:** `src/modules/ai/services/activity-classifier.service.ts`

**Multi-factor classification:**
1. **AI suggestion** (weight: 40%)
2. **File analysis** (weight: 30%)
3. **Commit patterns** (weight: 20%)
4. **Historical data** (weight: 10%)

**Scoring algorithm:**
```typescript
interface ClassificationScore {
  type: ActivityType;
  score: number; // 0-100
  reasons: string[];
}

async classify(commit: GitCommit): Promise<ActivityType> {
  const scores = await this.calculateScores(commit);
  const best = scores.sort((a, b) => b.score - a.score)[0];
  
  if (best.score < 50) {
    return ActivityType.OTHER; // Low confidence
  }
  
  return best.type;
}
```

#### 5.2 Historical Learning (2 SP)
- Track developer patterns: "Developer X hace 80% BACKEND"
- Project patterns: "Project Y es 100% FRONTEND"
- Time patterns: "Viernes = más TESTING"
- Store in cache or database

---

## Configuración

**Environment variables (.env):**
```bash
# AI Providers
AI_PROVIDER_PRIORITY=claude,gemini,openai
AI_FALLBACK_ENABLED=true
AI_CIRCUIT_BREAKER_ENABLED=true

# Claude (Anthropic)
ANTHROPIC_API_KEY=sk-ant-...
CLAUDE_MODEL=claude-3-5-sonnet-20241022
CLAUDE_MAX_TOKENS=8192

# OpenAI
OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-4-turbo
OPENAI_MAX_TOKENS=4096

# Gemini (existing)
GEMINI_API_KEY=...
GEMINI_MODEL=gemini-1.5-flash

# Costs
AI_COST_ALERT_THRESHOLD=10.00
AI_COST_MONTHLY_BUDGET=100.00
```

---

## Estructura de Archivos

```
src/modules/ai/
├── interfaces/
│   ├── ai-provider.interface.ts         (NEW)
│   ├── generation-options.interface.ts  (NEW)
│   └── cost-estimate.interface.ts       (NEW)
├── services/
│   ├── gemini.service.ts                (EXISTING)
│   ├── claude.service.ts                (NEW - 4 SP)
│   ├── openai.service.ts                (NEW - 3 SP)
│   ├── ai-provider-registry.service.ts  (NEW - 2 SP)
│   ├── ai-provider-factory.service.ts   (NEW - 2 SP)
│   ├── ai-fallback.service.ts           (NEW - 3 SP)
│   ├── activity-classifier.service.ts   (NEW - 3 SP)
│   ├── commit-analyzer.service.ts       (UPDATE - usar fallback)
│   ├── activity-generator.service.ts    (UPDATE - usar fallback)
│   ├── cost-tracking.service.ts         (UPDATE - multi-provider)
│   └── ai-cache.service.ts              (EXISTING)
├── tests/
│   ├── claude.service.spec.ts           (NEW)
│   ├── openai.service.spec.ts           (NEW)
│   ├── ai-fallback.service.spec.ts      (NEW)
│   └── activity-classifier.service.spec.ts (NEW)
└── ai.module.ts                         (UPDATE)
```

---

## Migration Path

### Phase 1: Abstraction (Día 1-2)
1. Crear `IAIProvider` interface
2. Adaptar `GeminiService` para implementar interface
3. Crear Registry y Factory

### Phase 2: New Providers (Día 3-5)
1. Implementar `ClaudeService`
2. Implementar `OpenAIService`
3. Tests unitarios

### Phase 3: Fallback (Día 6-7)
1. Implementar `AIFallbackService`
2. Circuit breaker
3. Integrar en `CommitAnalyzerService`

### Phase 4: Classification (Día 8-10)
1. `ActivityClassifierService`
2. Historical learning
3. Tests de integración

---

## Tests

### Unit Tests (8 SP worth of tests)
- ClaudeService: 5 tests
- OpenAIService: 5 tests
- AIFallbackService: 8 tests (circuit breaker, priority, switching)
- ActivityClassifierService: 6 tests
- Provider Registry: 3 tests
- Provider Factory: 3 tests

**Total: ~30 tests**

---

## Success Criteria

✅ 3 AI providers funcionando (Gemini, Claude, OpenAI)  
✅ Fallback automático entre providers  
✅ Circuit breaker previene cascadas de fallos  
✅ Clasificación mejorada con multi-factor  
✅ Cost tracking multi-provider  
✅ 30+ tests pasando  
✅ Documentación actualizada  

---

## Dependencias

```bash
npm install @anthropic-ai/sdk openai tiktoken
```

---

## Riesgos

1. **API Keys**: Necesitas keys para Claude y OpenAI
   - Mitigation: Mocks en tests, fallback a Gemini
2. **Rate Limits**: Cada provider tiene límites diferentes
   - Mitigation: Circuit breaker + exponential backoff
3. **Cost Overrun**: Múltiples providers = más caro
   - Mitigation: Cost tracking con alertas

---

## Future Enhancements (Post-Sprint 6)

- **Local LLMs**: Ollama integration (llama3, mistral)
- **Fine-tuning**: Fine-tune modelo para commits específicos
- **A/B Testing**: Comparar outputs de diferentes providers
- **Ensemble**: Combinar respuestas de múltiples AIs
- **Streaming UI**: Streaming responses para mejor UX
