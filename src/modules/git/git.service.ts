import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between, IsNull, Not } from 'typeorm';
import { Commit } from './entities/commit.entity';
import { Project } from '../projects/entities/project.entity';
import { Developer } from '../developers/entities/developer.entity';
import { LoggerService } from '../common/services/logger.service';
import { LocalGitService, IdentityMatcherService, GitCommitInfo } from './services';
import { ProjectsService } from '../projects/projects.service';
import * as path from 'path';

/**
 * Analysis result
 */
export interface AnalysisResult {
  commitsFound: number;
  commitsNew: number;
  commitsDuplicate: number;
  developers: Array<{ name: string; commits: number }>;
}

/**
 * Service for managing commits
 */
@Injectable()
export class GitService {
  constructor(
    @InjectRepository(Commit)
    private readonly commitRepository: Repository<Commit>,
    private readonly projectsService: ProjectsService,
    private readonly localGitService: LocalGitService,
    private readonly identityMatcherService: IdentityMatcherService,
    private readonly logger: LoggerService,
  ) {
    this.logger.setContext(GitService.name);
  }

  /**
   * Analyze a repository and store commits
   */
  async analyzeRepository(
    projectId: string,
    startDate?: Date,
    endDate?: Date,
    authorEmail?: string,
  ): Promise<AnalysisResult> {
    this.logger.log(`Analyzing repository for project: ${projectId}`);

    // Get project
    const project = await this.projectsService.findOne(projectId);

    // Determine repository path
    const repoPath = this.getRepositoryPath(project);

    // Get commits from Git
    const gitCommits = await this.localGitService.getCommits(repoPath, {
      from: startDate,
      to: endDate,
      author: authorEmail,
    });

    let commitsNew = 0;
    let commitsDuplicate = 0;
    const developerStats: Map<string, number> = new Map();

    // Process each commit
    for (const gitCommit of gitCommits) {
      // Check if commit already exists
      const existing = await this.commitRepository.findOne({
        where: { hash: gitCommit.hash },
      });

      if (existing) {
        commitsDuplicate++;
        continue;
      }

      // Match developer
      const developer = await this.identityMatcherService.findDeveloperByIdentity(
        gitCommit.email,
        gitCommit.author,
      );

      // Create commit entity
      const commit = this.commitRepository.create({
        hash: gitCommit.hash,
        project,
        developer: developer || undefined,
        authorEmail: gitCommit.email,
        authorName: gitCommit.author,
        date: gitCommit.date,
        message: gitCommit.message,
        filesChanged: gitCommit.filesChanged,
        linesAdded: gitCommit.linesAdded,
        linesDeleted: gitCommit.linesDeleted,
        files: gitCommit.files,
        analyzed: false,
      });

      await this.commitRepository.save(commit);
      commitsNew++;

      // Update developer stats
      if (developer) {
        const count = developerStats.get(developer.name) || 0;
        developerStats.set(developer.name, count + 1);
      }
    }

    this.logger.log(`Analysis complete: ${commitsNew} new, ${commitsDuplicate} duplicate`);

    return {
      commitsFound: gitCommits.length,
      commitsNew,
      commitsDuplicate,
      developers: Array.from(developerStats.entries()).map(([name, commits]) => ({
        name,
        commits,
      })),
    };
  }

  /**
   * Clone a repository
   */
  async cloneRepository(
    projectId: string,
    repositoryUrl: string,
    accessToken?: string,
  ): Promise<string> {
    this.logger.log(`Cloning repository for project: ${projectId}`);

    const project = await this.projectsService.findOne(projectId);

    // Determine target path
    const targetPath = this.getRepositoryPath(project);

    // Clone repository
    await this.localGitService.cloneRepository(repositoryUrl, targetPath, accessToken);

    return targetPath;
  }

  /**
   * Get all commits
   */
  async findAll(): Promise<Commit[]> {
    return this.commitRepository.find({
      relations: ['project', 'developer'],
      order: { date: 'DESC' },
    });
  }

  /**
   * Get commit by hash
   */
  async findOne(hash: string): Promise<Commit> {
    const commit = await this.commitRepository.findOne({
      where: { hash },
      relations: ['project', 'developer'],
    });

    if (!commit) {
      throw new Error(`Commit not found: ${hash}`);
    }

    return commit;
  }

  /**
   * Get commits by project
   */
  async findByProject(projectId: string): Promise<Commit[]> {
    return this.commitRepository.find({
      where: { project: { id: projectId } },
      relations: ['developer'],
      order: { date: 'DESC' },
    });
  }

  /**
   * Get commits by developer
   */
  async findByDeveloper(developerId: string): Promise<Commit[]> {
    return this.commitRepository.find({
      where: { developer: { id: developerId } },
      relations: ['project'],
      order: { date: 'DESC' },
    });
  }

  /**
   * Get unmatched commits (no developer assigned)
   */
  async findUnmatched(): Promise<Commit[]> {
    return this.commitRepository.find({
      where: { developer: IsNull() },
      relations: ['project'],
      order: { date: 'DESC' },
    });
  }

  /**
   * Delete commit
   */
  async remove(hash: string): Promise<void> {
    const commit = await this.findOne(hash);
    await this.commitRepository.remove(commit);
    this.logger.log(`Commit removed: ${hash}`);
  }

  /**
   * Get repository path for a project
   */
  private getRepositoryPath(project: Project): string {
    // For local development, use a repos directory
    const baseReposPath = process.env.REPOS_PATH || path.join(process.cwd(), 'repos');
    return path.join(baseReposPath, project.name);
  }
}
