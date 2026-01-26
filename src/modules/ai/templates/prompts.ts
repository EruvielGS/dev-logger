import { GitCommitInfo } from '../../git/services/local-git.service';
import { Activity } from '../interfaces/ai.interface';

/**
 * Prompt template for analyzing a single commit
 */
export function createCommitAnalysisPrompt(commit: GitCommitInfo, projectContext?: string): string {
  const filesSummary = commit.files.map((f: any) => `- ${f.file} (${f.type}): +${f.insertions} -${f.deletions}`).join('\n');
  
  return `You are an expert software developer analyzing Git commits to generate timesheet entries.

${projectContext ? `Project Context: ${projectContext}\n` : ''}
Analyze this Git commit and provide a detailed analysis:

**Commit Information:**
- Message: ${commit.message}
- Author: ${commit.author} <${commit.email}>
- Date: ${commit.date.toISOString()}
- Files Changed: ${commit.filesChanged}
- Lines Added: ${commit.linesAdded}
- Lines Deleted: ${commit.linesDeleted}

**Files Modified:**
${filesSummary}

**Instructions:**
1. Create a clear, professional activity description (what was accomplished)
2. Classify the type of work (Backend, Frontend, DevOps, Testing, Documentation, etc.)
3. Write detailed notes explaining the changes and their purpose
4. Estimate hours based on complexity (consider file count, lines changed, type of work)
5. Assign confidence level (high if clear from commit, medium if some interpretation, low if ambiguous)
6. Add relevant tags for categorization

**Output Format (JSON only, no markdown):**
{
  "activityDescription": "Brief professional description of what was done",
  "activityType": "Backend|Frontend|DevOps|Testing|Documentation|Refactoring|Bugfix|Feature|Research",
  "notes": "Detailed explanation of changes, context, and purpose",
  "estimatedHours": 2.5,
  "confidence": "high|medium|low",
  "tags": ["api", "database", "performance"]
}

Generate the JSON response now:`;
}

/**
 * Prompt template for analyzing multiple commits
 */
export function createBatchCommitAnalysisPrompt(commits: GitCommitInfo[], projectContext?: string): string {
  const commitsSummary = commits.map((c, i) => {
    const fileTypes = [...new Set(c.files.map((f: any) => f.type))].join(', ');
    return `${i + 1}. ${c.message.split('\n')[0]} (${c.filesChanged} files: ${fileTypes}, +${c.linesAdded} -${c.linesDeleted})`;
  }).join('\n');

  return `You are analyzing multiple related Git commits to generate timesheet activities.

${projectContext ? `Project Context: ${projectContext}\n` : ''}
**Commits (${commits.length} total):**
${commitsSummary}

Analyze these commits and generate one cohesive activity that represents the work done.

**Output Format (JSON only):**
{
  "activityDescription": "Unified description of all work",
  "activityType": "Backend|Frontend|DevOps|Testing|Documentation|Refactoring|Bugfix|Feature|Research",
  "notes": "Comprehensive explanation of all changes",
  "estimatedHours": 4.0,
  "confidence": "high|medium|low",
  "tags": ["relevant", "tags"]
}`;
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
