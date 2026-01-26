import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Developer, GitIdentity } from './entities';
import { CreateDeveloperDto, UpdateDeveloperDto, AddGitIdentityDto } from './dto';
import { LoggerService } from '../common/services/logger.service';
import { DeveloperNotFoundError } from '../common/exceptions';

/**
 * Service for managing developers
 */
@Injectable()
export class DevelopersService {
  constructor(
    @InjectRepository(Developer)
    private readonly developerRepository: Repository<Developer>,
    @InjectRepository(GitIdentity)
    private readonly gitIdentityRepository: Repository<GitIdentity>,
    private readonly logger: LoggerService,
  ) {
    this.logger.setContext(DevelopersService.name);
  }

  /**
   * Create a new developer with Git identities
   */
  async create(createDeveloperDto: CreateDeveloperDto): Promise<Developer> {
    this.logger.log(`Creating developer: ${createDeveloperDto.email}`);
    
    const developer = this.developerRepository.create({
      name: createDeveloperDto.name,
      email: createDeveloperDto.email,
      squad: createDeveloperDto.squad,
      calendarId: createDeveloperDto.calendarId,
      gitIdentities: createDeveloperDto.gitIdentities.map(identity =>
        this.gitIdentityRepository.create(identity),
      ),
    });

    const saved = await this.developerRepository.save(developer);
    this.logger.log(`Developer created successfully: ${saved.id}`);
    return saved;
  }

  /**
   * Get all developers
   */
  async findAll(): Promise<Developer[]> {
    this.logger.log('Fetching all developers');
    return this.developerRepository.find();
  }

  /**
   * Get a developer by ID
   */
  async findOne(id: string): Promise<Developer> {
    this.logger.log(`Fetching developer: ${id}`);
    const developer = await this.developerRepository.findOne({
      where: { id },
    });

    if (!developer) {
      this.logger.warn(`Developer not found: ${id}`);
      throw new DeveloperNotFoundError(id);
    }

    return developer;
  }

  /**
   * Get developers by squad
   */
  async findBySquad(squad: string): Promise<Developer[]> {
    this.logger.log(`Fetching developers for squad: ${squad}`);
    return this.developerRepository.find({
      where: { squad },
    });
  }

  /**
   * Update a developer
   */
  async update(id: string, updateDeveloperDto: UpdateDeveloperDto): Promise<Developer> {
    this.logger.log(`Updating developer: ${id}`);
    
    const developer = await this.findOne(id);

    // Update basic fields
    Object.assign(developer, {
      name: updateDeveloperDto.name ?? developer.name,
      email: updateDeveloperDto.email ?? developer.email,
      squad: updateDeveloperDto.squad ?? developer.squad,
      calendarId: updateDeveloperDto.calendarId ?? developer.calendarId,
    });

    // Update Git identities if provided
    if (updateDeveloperDto.gitIdentities) {
      // Remove existing identities
      if (developer.gitIdentities?.length > 0) {
        await this.gitIdentityRepository.remove(developer.gitIdentities);
      }

      // Create new identities
      developer.gitIdentities = updateDeveloperDto.gitIdentities.map(identity =>
        this.gitIdentityRepository.create({ ...identity, developer }),
      );
    }

    const updated = await this.developerRepository.save(developer);
    this.logger.log(`Developer updated successfully: ${id}`);
    return updated;
  }

  /**
   * Add a Git identity to a developer
   */
  async addGitIdentity(id: string, addGitIdentityDto: AddGitIdentityDto): Promise<Developer> {
    this.logger.log(`Adding Git identity to developer: ${id}`);
    
    const developer = await this.findOne(id);

    const gitIdentity = this.gitIdentityRepository.create({
      ...addGitIdentityDto,
      developer,
    });

    await this.gitIdentityRepository.save(gitIdentity);
    
    // Reload to get updated identities
    const updated = await this.findOne(id);
    this.logger.log(`Git identity added successfully to developer: ${id}`);
    return updated;
  }

  /**
   * Remove a developer
   */
  async remove(id: string): Promise<void> {
    this.logger.log(`Removing developer: ${id}`);
    const developer = await this.findOne(id);
    await this.developerRepository.remove(developer);
    this.logger.log(`Developer removed successfully: ${id}`);
  }
}
