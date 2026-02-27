import { GitCommitInfo } from '../../git/services/local-git.service';
import { Activity } from '../interfaces/ai.interface';
import { CommitWithDiff } from '../../git/interfaces/commit-with-diff.interface';
import { CommitDiffService } from '../../git/services/commit-diff.service';

/**
 * Prompt template for analyzing a single commit
 */
export function createCommitAnalysisPrompt(
  commit: GitCommitInfo,
  projectContext?: string,
  lang: string = 'es',
): string {
  const filesSummary = commit.files
    .map((f: any) => `- ${f.file} (${f.type}): +${f.insertions} -${f.deletions}`)
    .join('\n');
  if (lang === 'en') {
    return `You are an expert software developer analyzing Git commits to generate timesheet entries.\n\n${projectContext ? `Project Context: ${projectContext}\n` : ''}Analyze this Git commit and provide a detailed analysis:\n\n**Commit Information:**\n- Message: ${commit.message}\n- Author: ${commit.author} <${commit.email}>\n- Date: ${commit.date.toISOString()}\n- Files Changed: ${commit.filesChanged}\n- Lines Added: ${commit.linesAdded}\n- Lines Deleted: ${commit.linesDeleted}\n\n**Files Modified:**\n${filesSummary}\n\n**Instructions:**\n1. Create a clear, professional activity description (what was accomplished)\n2. Classify the type of work (Backend, Frontend, DevOps, Testing, Documentation, etc.)\n3. Write detailed notes explaining the changes and their purpose\n4. Estimate hours based on complexity (consider file count, lines changed, type of work)\n5. Assign confidence level (high if clear from commit, medium if some interpretation, low if ambiguous)\n6. Add relevant tags for categorization\n\n**Output Format (JSON only, no markdown):**\n{\n  "activityDescription": "Brief professional description of what was done",\n  "activityType": "Backend|Frontend|DevOps|Testing|Documentation|Refactoring|Bugfix|Feature|Research",\n  "notes": "Detailed explanation of changes, context, and purpose",\n  "estimatedHours": 2.5,\n  "confidence": "high|medium|low",\n  "tags": ["api", "database", "performance"]\n}\n\nGenerate the JSON response now:`;
  } else {
    return `Eres un desarrollador experto analizando commits de Git para generar registros de bitácora.\n\n${projectContext ? `Contexto del proyecto: ${projectContext}\n` : ''}Analiza este commit de Git y proporciona un análisis detallado:\n\n**Información del commit:**\n- Mensaje: ${commit.message}\n- Autor: ${commit.author} <${commit.email}>\n- Fecha: ${commit.date.toISOString()}\n- Archivos modificados: ${commit.filesChanged}\n- Líneas agregadas: ${commit.linesAdded}\n- Líneas eliminadas: ${commit.linesDeleted}\n\n**Archivos modificados:**\n${filesSummary}\n\n**Instrucciones:**\n1. Redacta una descripción profesional y clara de la actividad (qué se realizó)\n2. Clasifica el tipo de trabajo (Backend, Frontend, DevOps, Testing, Documentación, etc.)\n3. Escribe notas detalladas explicando los cambios y su propósito\n4. Estima las horas según la complejidad (considera cantidad de archivos, líneas modificadas, tipo de trabajo)\n5. Asigna nivel de confianza (alto si es claro, medio si requiere interpretación, bajo si es ambiguo)\n6. Agrega etiquetas relevantes para categorizar\n\n**Formato de salida (solo JSON, sin markdown):**\n{\n  "activityDescription": "Descripción profesional breve de lo realizado",\n  "activityType": "Backend|Frontend|DevOps|Testing|Documentación|Refactoring|Bugfix|Feature|Research",\n  "notes": "Explicación detallada de los cambios, contexto y propósito",\n  "estimatedHours": 2.5,\n  "confidence": "high|medium|low",\n  "tags": ["api", "base de datos", "rendimiento"]\n}\n\nGenera la respuesta en JSON ahora:`;
  }
}

/**
 * Prompt template for analyzing multiple commits
 */
export function createBatchCommitAnalysisPrompt(
  commits: GitCommitInfo[],
  projectContext?: string,
  lang: string = 'es',
): string {
  const commitsSummary = commits
    .map((c, i) => {
      const fileTypes = [...new Set(c.files.map((f: any) => f.type))].join(', ');
      return `${i + 1}. ${c.message.split('\n')[0]} (${c.filesChanged} files: ${fileTypes}, +${c.linesAdded} -${c.linesDeleted})`;
    })
    .join('\n');

  if (lang === 'en') {
    return `You are analyzing multiple related Git commits to generate timesheet activities.\n\n${projectContext ? `Project Context: ${projectContext}\n` : ''}**Commits (${commits.length} total):**\n${commitsSummary}\n\nAnalyze these commits and generate one cohesive activity that represents the work done.\n\n**Output Format (JSON only):**\n{\n  "activityDescription": "Unified description of all work",\n  "activityType": "Backend|Frontend|DevOps|Testing|Documentation|Refactoring|Bugfix|Feature|Research",\n  "notes": "Comprehensive explanation of all changes",\n  "estimatedHours": 4.0,\n  "confidence": "high|medium|low",\n  "tags": ["relevant", "tags"]\n}`;
  } else {
    return `Estás analizando múltiples commits relacionados de Git para generar actividades de bitácora.\n\n${projectContext ? `Contexto del proyecto: ${projectContext}\n` : ''}**Commits (${commits.length} en total):**\n${commitsSummary}\n\nAnaliza estos commits y genera una actividad unificada que represente el trabajo realizado.\n\n**Formato de salida (solo JSON):**\n{\n  "activityDescription": "Descripción unificada de todo el trabajo",\n  "activityType": "Backend|Frontend|DevOps|Testing|Documentación|Refactoring|Bugfix|Feature|Research",\n  "notes": "Explicación completa de todos los cambios",\n  "estimatedHours": 4.0,\n  "confidence": "high|medium|low",\n  "tags": ["relevante", "etiquetas"]\n}`;
  }
}

/**
 * Prompt template for activity classification
 */
export function createClassificationPrompt(text: string): string {
  return `Classify this development activity into one category:

Activity: "${text}"

Categories:
- Backend: Server-side code, APIs, databases, business logic
- Frontend: UI components, styling, user interactions
- DevOps: CI/CD, infrastructure, deployments, Docker, configurations
- Testing: Unit tests, integration tests, E2E tests
- Documentation: README, API docs, comments, guides
- Refactoring: Code restructuring without changing functionality
- Bugfix: Fixing bugs or errors
- Feature: New functionality implementation
- Research: Investigation, proof of concepts, learning
- Code Review: Reviewing pull requests or merge requests
- Meeting: Team meetings, planning sessions

Respond with ONLY the category name (e.g., "Backend" or "Frontend"):`;
}

/**
 * Prompt template for refining activity description
 */
export function createRefinementPrompt(activity: Activity): string {
  return `Improve this development activity description to be more professional and clear:

Current Description: "${activity.description}"
Current Notes: "${activity.notes}"
Activity Type: ${activity.type}
Time Spent: ${activity.hours} hours

Provide a better version that is:
1. Clear and concise
2. Professional (suitable for management review)
3. Specific about what was accomplished
4. Free of technical jargon where possible

**Output Format (JSON only):**
{
  "activityDescription": "Improved description",
  "notes": "Enhanced notes with better context"
}`;
}

/**
 * NEW: Advanced prompt template for batch analyzing commits with detailed diffs
 * This prompt extracts MULTIPLE TASKS per commit by analyzing line-by-line changes
 */
export function createBatchCommitAnalysisWithTasksPrompt(
  commits: CommitWithDiff[],
  projectContext?: string,
  lang: string = 'es',
): string {
  // Create detailed summary for each commit with diffs
  const commitsSummary = commits
    .map((commit, i) => {
      const diffSummary = commit.diffs
        .map((diff) => {
          // Extract key changes (limited to avoid huge prompts)
          const significantLines = diff.diff
            .split('\n')
            .filter(
              (line) =>
                (line.startsWith('+') || line.startsWith('-')) &&
                line.length > 1 &&
                !line.includes('import ') &&
                line.trim() !== '+' &&
                line.trim() !== '-',
            )
            .slice(0, 15) // Max 15 lines per file
            .join('\n');

          return `    - ${diff.path} (${diff.changeType}, ${diff.type})\n      +${diff.additions} -${diff.deletions}\n      Key changes:\n${significantLines || '      (formatting/imports)'}`;
        })
        .join('\n');

      return `
### Commit ${i + 1}: ${commit.hash.substring(0, 7)}
- Message: ${commit.message}
- Author: ${commit.author}
- Date: ${commit.date.toISOString()}
- Files: ${commit.filesChanged}, Lines: +${commit.linesAdded} -${commit.linesDeleted}

Files changed:
${diffSummary}
`;
    })
    .join('\n---\n');

  if (lang === 'en') {
    return `You are an expert software engineer analyzing Git commits with detailed code diffs to generate comprehensive timesheet entries.

${projectContext ? `**Project Context:** ${projectContext}\n\n` : ''}**Your Task:**
Analyze the following ${commits.length} commits and extract MULTIPLE, DETAILED, and DESCRIPTIVE TASKS from each commit. Each task must represent a distinct piece of work identified from the code changes.

**STRICT Guidelines:**
1. **Extract multiple tasks per commit whenever possible.**
2. **NEVER use the commit message or title as the task description.**
3. **Descriptions must be original, detailed, and based on the actual code changes and file context.**
4. **Be specific:** Use file names, function names, and technical context in each task description.
5. **Estimate hours realistically:** Consider complexity, file count, and type of work (simple config changes = 0.5h, complex feature = 3-4h).
6. **Categorize each task:** implementation, refactor, fix, test, documentation, configuration.
7. **Include technical details:** What specifically was changed and why (based on diffs).
8. **Descriptions must be in professional, clear language, suitable for management review.**

**Commits to Analyze:**
${commitsSummary}

**Required Output Format (JSON only, no markdown):**
[
  {
    "commitHash": "abc1234",
    "overallDescription": "Brief summary of what this commit accomplished overall (do NOT copy the commit message)",
    "tasks": [
      {
        "description": "Detailed, original task description based on code changes (never the commit message)",
        "files": ["src/schemas/order.schema.ts"],
        "category": "implementation",
        "estimatedHours": 0.5,
        "technicalDetails": "Added new field with validation and updated TypeScript interface",
        "codeContext": "Optional: relevant code snippet"
      },
      {
        "description": "Another detailed task from same commit (never the commit message)",
        "files": ["src/services/order.service.ts"],
        "category": "implementation",
        "estimatedHours": 1.0,
        "technicalDetails": "Modified createOrder method to accept and validate userId parameter"
      }
    ],
    "activityType": "Backend",
    "confidence": "high",
    "tags": ["database", "schema", "validation"]
  }
]

**IMPORTANT:** Return ONLY valid JSON array. No explanations, no markdown, just the JSON structure.`;
  } else {
    return `Eres un ingeniero de software experto analizando commits de Git con diffs detallados de código para generar registros completos de bitácora.

${projectContext ? `**Contexto del Proyecto:** ${projectContext}\n\n` : ''}**Tu Tarea:**
Analiza los siguientes ${commits.length} commits y extrae MÚLTIPLES TAREAS INDIVIDUALES, DETALLADAS Y DESCRIPTIVAS de cada commit. Cada tarea debe representar un trabajo distinto identificado en los cambios de código.

**Lineamientos ESTRICTOS:**
1. **Extrae múltiples tareas por commit siempre que sea posible.**
2. **NUNCA uses el mensaje o título del commit como descripción de la tarea.**
3. **Las descripciones deben ser originales, detalladas y basadas en los cambios reales de código y el contexto de los archivos.**
4. **Sé específico:** Usa nombres de archivos, funciones y contexto técnico en cada descripción de tarea.
5. **Estima horas de forma realista:** Considera complejidad, cantidad de archivos y tipo de trabajo (cambios simples de config = 0.5h, feature complejo = 3-4h).
6. **Categoriza cada tarea:** implementation, refactor, fix, test, documentation, configuration.
7. **Incluye detalles técnicos:** Qué se cambió específicamente y por qué (basado en los diffs).
8. **Las descripciones deben ser profesionales, claras y aptas para revisión de gestión.**

**Commits a Analizar:**
${commitsSummary}

**Formato de Salida Requerido (solo JSON, sin markdown):**
[
  {
    "commitHash": "abc1234",
    "overallDescription": "Resumen breve de lo que logró este commit en general (NO copies el mensaje del commit)",
    "tasks": [
      {
        "description": "Descripción original y detallada de la tarea basada en los cambios de código (nunca el mensaje del commit)",
        "files": ["src/schemas/order.schema.ts"],
        "category": "implementation",
        "estimatedHours": 0.5,
        "technicalDetails": "Agregó nuevo campo con validación y actualizó interfaz TypeScript",
        "codeContext": "Opcional: fragmento de código relevante"
      },
      {
        "description": "Otra tarea detallada del mismo commit (nunca el mensaje del commit)",
        "files": ["src/services/order.service.ts"],
        "category": "implementation",
        "estimatedHours": 1.0,
        "technicalDetails": "Modificó método createOrder para aceptar y validar parámetro userId"
      }
    ],
    "activityType": "Backend",
    "confidence": "high",
    "tags": ["base de datos", "schema", "validación"]
  }
]

**IMPORTANTE:** Devuelve SOLO un array JSON válido. Sin explicaciones, sin markdown, solo la estructura JSON.`;
  }
}
