import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Project } from './entities/project.entity';
import { CreateProjectDto, UpdateProjectDto } from './dto';
import { LoggerService } from '../common/services/logger.service';
import { ProjectNotFoundError } from '../common/exceptions';

/**
 * Service for managing projects
 * Handles all business logic related to project CRUD operations
 */
@Injectable()
export class ProjectsService {
  constructor(
    @InjectRepository(Project)
    private readonly projectRepository: Repository<Project>,
    private readonly logger: LoggerService,
  ) {
    this.logger.setContext('ProjectsService');
  }

  /**
   * Create a new project
   * @param createProjectDto - Project data
   * @returns Created project
   */
  async create(createProjectDto: CreateProjectDto): Promise<Project> {
    this.logger.debug(`Creating new project: ${createProjectDto.name}`);

    const project = this.projectRepository.create(createProjectDto);
    const savedProject = await this.projectRepository.save(project);

    this.logger.log(`Project created successfully: ${savedProject.id}`);
    return savedProject;
  }

  /**
   * Find all projects
   * @returns Array of all projects
   */
  async findAll(): Promise<Project[]> {
    this.logger.debug('Fetching all projects');
    const projects = await this.projectRepository.find({
      order: { createdAt: 'DESC' },
    });

    this.logger.debug(`Found ${projects.length} projects`);
    return projects;
  }

  /**
   * Find a project by ID
   * @param id - Project ID
   * @returns Project if found
   * @throws ProjectNotFoundError if project doesn't exist
   */
  async findOne(id: string): Promise<Project> {
    this.logger.debug(`Fetching project: ${id}`);

    const project = await this.projectRepository.findOne({ where: { id } });

    if (!project) {
      this.logger.warn(`Project not found: ${id}`);
      throw new ProjectNotFoundError(id);
    }

    return project;
  }

  /**
   * Update a project
   * @param id - Project ID
   * @param updateProjectDto - Updated project data
   * @returns Updated project
   * @throws ProjectNotFoundError if project doesn't exist
   */
  async update(id: string, updateProjectDto: UpdateProjectDto): Promise<Project> {
    this.logger.debug(`Updating project: ${id}`);

    const project = await this.findOne(id);

    Object.assign(project, updateProjectDto);
    const updatedProject = await this.projectRepository.save(project);

    this.logger.log(`Project updated successfully: ${id}`);
    return updatedProject;
  }

  /**
   * Remove a project
   * @param id - Project ID
   * @throws ProjectNotFoundError if project doesn't exist
   */
  async remove(id: string): Promise<void> {
    this.logger.debug(`Removing project: ${id}`);

    const project = await this.findOne(id);
    await this.projectRepository.remove(project);

    this.logger.log(`Project removed successfully: ${id}`);
  }

  /**
   * Find all projects by squad
   * @param squad - Squad name
   * @returns Array of projects in the squad
   */
  async findBySquad(squad: string): Promise<Project[]> {
    this.logger.debug(`Fetching projects for squad: ${squad}`);

    const projects = await this.projectRepository.find({
      where: { squad },
      order: { createdAt: 'DESC' },
    });

    this.logger.debug(`Found ${projects.length} projects for squad: ${squad}`);
    return projects;
  }
}
