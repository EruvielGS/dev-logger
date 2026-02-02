import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between, MoreThanOrEqual, LessThanOrEqual } from 'typeorm';
import { BitacoraActivity } from '../entities/bitacora-activity.entity';
import { CreateActivityDto, UpdateActivityDto, ActivityFilterDto, BitacoraStatsDto } from '../dto';
import { DevelopersService } from '../../developers/developers.service';
import { ProjectsService } from '../../projects/projects.service';
import { ActivityType, ConfidenceLevel } from '../../ai/interfaces';

/**
 * Service for managing bitacora activities (CRUD operations)
 */
@Injectable()
export class BitacoraService {
  private readonly logger = new Logger(BitacoraService.name);

  constructor(
    @InjectRepository(BitacoraActivity)
    private readonly bitacoraRepository: Repository<BitacoraActivity>,
    private readonly developersService: DevelopersService,
    private readonly projectsService: ProjectsService,
  ) {}

  /**
   * Create a new activity
   */
  async create(dto: CreateActivityDto): Promise<BitacoraActivity> {
    this.logger.log(`Creating activity for developer ${dto.developerId}`);

    // Validate developer exists
    const developer = await this.developersService.findOne(dto.developerId);
    if (!developer) {
      throw new NotFoundException(`Developer with ID ${dto.developerId} not found`);
    }

    // Validate project exists (if provided)
    let project = null;
    if (dto.projectId) {
      project = await this.projectsService.findOne(dto.projectId);
      if (!project) {
        throw new NotFoundException(`Project with ID ${dto.projectId} not found`);
      }
    }

    // Validate date is not in the future
    const activityDate = new Date(dto.date);
    if (activityDate > new Date()) {
      throw new BadRequestException('Activity date cannot be in the future');
    }

    // Check total hours for the day doesn't exceed 16
    await this.validateDailyHours(dto.developerId, activityDate, dto.hours);

    // Create activity
    const activity = this.bitacoraRepository.create({
      developer,
      project,
      date: activityDate,
      type: dto.type,
      description: dto.description,
      notes: dto.notes || null,
      hours: dto.hours,
      commits: dto.commits || [],
      confidence: ConfidenceLevel.HIGH, // Manual entries have high confidence
      aiGenerated: false,
      aiModel: null,
      tags: dto.tags || [],
      metadata: null,
    });

    const saved = await this.bitacoraRepository.save(activity);
    this.logger.log(`Activity ${saved.id} created successfully`);
    
    return saved;
  }

  /**
   * Create multiple activities in bulk
   */
  async createBulk(dtos: CreateActivityDto[]): Promise<BitacoraActivity[]> {
    this.logger.log(`Creating ${dtos.length} activities in bulk`);

    const activities: BitacoraActivity[] = [];

    for (const dto of dtos) {
      const activity = await this.create(dto);
      activities.push(activity);
    }

    return activities;
  }

  /**
   * Find all activities with optional filters
   */
  async findAll(filter: ActivityFilterDto = {}): Promise<BitacoraActivity[]> {
    this.logger.log('Finding activities with filters', filter);

    const query = this.bitacoraRepository.createQueryBuilder('activity')
      .leftJoinAndSelect('activity.developer', 'developer')
      .leftJoinAndSelect('activity.project', 'project');

    if (filter.developerId) {
      query.andWhere('activity.developerId = :developerId', { developerId: filter.developerId });
    }

    if (filter.projectId) {
      query.andWhere('activity.projectId = :projectId', { projectId: filter.projectId });
    }

    if (filter.startDate && filter.endDate) {
      query.andWhere('activity.date BETWEEN :startDate AND :endDate', {
        startDate: filter.startDate,
        endDate: filter.endDate,
      });
    } else if (filter.startDate) {
      query.andWhere('activity.date >= :startDate', { startDate: filter.startDate });
    } else if (filter.endDate) {
      query.andWhere('activity.date <= :endDate', { endDate: filter.endDate });
    }

    if (filter.type) {
      query.andWhere('activity.type = :type', { type: filter.type });
    }

    if (filter.aiGenerated !== undefined) {
      query.andWhere('activity.aiGenerated = :aiGenerated', { aiGenerated: filter.aiGenerated });
    }

    query.orderBy('activity.date', 'DESC');
    query.addOrderBy('activity.createdAt', 'DESC');

    return query.getMany();
  }

  /**
   * Find one activity by ID
   */
  async findOne(id: string): Promise<BitacoraActivity> {
    const activity = await this.bitacoraRepository.findOne({
      where: { id },
      relations: ['developer', 'project'],
    });

    if (!activity) {
      throw new NotFoundException(`Activity with ID ${id} not found`);
    }

    return activity;
  }

  /**
   * Update an existing activity
   */
  async update(id: string, dto: UpdateActivityDto): Promise<BitacoraActivity> {
    this.logger.log(`Updating activity ${id}`);

    const activity = await this.findOne(id);

    // Validate project if changed
    if (dto.projectId && dto.projectId !== activity.project?.id) {
      const project = await this.projectsService.findOne(dto.projectId);
      if (!project) {
        throw new NotFoundException(`Project with ID ${dto.projectId} not found`);
      }
      activity.project = project;
    }

    // Validate date if changed
    if (dto.date) {
      const newDate = new Date(dto.date);
      if (newDate > new Date()) {
        throw new BadRequestException('Activity date cannot be in the future');
      }

      // If date or hours changed, validate daily hours
      if (dto.hours || newDate.toDateString() !== activity.date.toDateString()) {
        const newHours = dto.hours || activity.hours;
        await this.validateDailyHours(
          activity.developer.id,
          newDate,
          newHours,
          activity.id, // Exclude current activity from validation
        );
      }

      activity.date = newDate;
    }

    // Update other fields
    if (dto.type) activity.type = dto.type;
    if (dto.description) activity.description = dto.description;
    if (dto.notes !== undefined) activity.notes = dto.notes;
    if (dto.hours) activity.hours = dto.hours;
    if (dto.commits) activity.commits = dto.commits;
    if (dto.tags) activity.tags = dto.tags;

    const updated = await this.bitacoraRepository.save(activity);
    this.logger.log(`Activity ${id} updated successfully`);
    
    return updated;
  }

  /**
   * Delete an activity
   */
  async remove(id: string): Promise<void> {
    this.logger.log(`Deleting activity ${id}`);

    const activity = await this.findOne(id);
    await this.bitacoraRepository.remove(activity);

    this.logger.log(`Activity ${id} deleted successfully`);
  }

  /**
   * Check if activities exist for a specific developer, project, and date range
   */
  async existsForPeriod(
    developerId: string,
    projectId: string,
    startDate: Date,
    endDate: Date,
  ): Promise<{ exists: boolean; count: number; activities: BitacoraActivity[] }> {
    this.logger.log(
      `Checking if activities exist for developer ${developerId}, project ${projectId}, ` +
      `period ${startDate.toISOString()} to ${endDate.toISOString()}`,
    );

    const activities = await this.bitacoraRepository.find({
      where: {
        developer: { id: developerId },
        project: { id: projectId },
        date: Between(startDate, endDate),
      },
      relations: ['developer', 'project'],
      order: { date: 'ASC' },
    });

    return {
      exists: activities.length > 0,
      count: activities.length,
      activities,
    };
  }

  /**
   * Delete activities for a specific developer, project, and date range
   */
  async deleteByPeriod(
    developerId: string,
    projectId: string,
    startDate: Date,
    endDate: Date,
  ): Promise<number> {
    this.logger.log(
      `Deleting activities for developer ${developerId}, project ${projectId}, ` +
      `period ${startDate.toISOString()} to ${endDate.toISOString()}`,
    );

    const result = await this.bitacoraRepository.delete({
      developer: { id: developerId },
      project: { id: projectId },
      date: Between(startDate, endDate),
    });

    const deletedCount = result.affected || 0;
    this.logger.log(`Deleted ${deletedCount} activities`);

    return deletedCount;
  }

  /**
   * Get statistics for activities
   */
  async getStats(filter: ActivityFilterDto = {}): Promise<BitacoraStatsDto> {
    this.logger.log('Calculating statistics', filter);

    const activities = await this.findAll(filter);

    if (activities.length === 0) {
      return {
        totalHours: 0,
        totalActivities: 0,
        hoursByType: {} as Record<ActivityType, number>,
        activitiesByProject: [],
        aiGeneratedPercentage: 0,
        dateRange: {
          start: filter.startDate || new Date(),
          end: filter.endDate || new Date(),
        },
      };
    }

    // Calculate total hours
    const totalHours = activities.reduce((sum, a) => sum + Number(a.hours), 0);

    // Hours by type
    const hoursByType: Record<ActivityType, number> = {} as any;
    activities.forEach(a => {
      hoursByType[a.type] = (hoursByType[a.type] || 0) + Number(a.hours);
    });

    // Activities by project
    const projectMap = new Map<string, { name: string; hours: number; count: number }>();
    activities.forEach(a => {
      if (a.project) {
        const existing = projectMap.get(a.project.id) || { name: a.project.name, hours: 0, count: 0 };
        existing.hours += Number(a.hours);
        existing.count += 1;
        projectMap.set(a.project.id, existing);
      }
    });

    const activitiesByProject = Array.from(projectMap.entries()).map(([projectId, data]) => ({
      projectId,
      projectName: data.name,
      hours: data.hours,
      count: data.count,
    }));

    // AI generated percentage
    const aiGenerated = activities.filter(a => a.aiGenerated).length;
    const aiGeneratedPercentage = (aiGenerated / activities.length) * 100;

    // Date range
    const dates = activities.map(a => new Date(a.date));
    const start = new Date(Math.min(...dates.map(d => d.getTime())));
    const end = new Date(Math.max(...dates.map(d => d.getTime())));

    return {
      totalHours: Math.round(totalHours * 100) / 100,
      totalActivities: activities.length,
      hoursByType,
      activitiesByProject,
      aiGeneratedPercentage: Math.round(aiGeneratedPercentage * 100) / 100,
      dateRange: { start, end },
    };
  }

  /**
   * Validate that adding hours doesn't exceed 16 hours per day
   */
  private async validateDailyHours(
    developerId: string,
    date: Date,
    newHours: number,
    excludeActivityId?: string,
  ): Promise<void> {
    const startOfDay = new Date(date);
    startOfDay.setHours(0, 0, 0, 0);
    
    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);

    const query = this.bitacoraRepository
      .createQueryBuilder('activity')
      .where('activity.developerId = :developerId', { developerId })
      .andWhere('activity.date BETWEEN :startOfDay AND :endOfDay', { startOfDay, endOfDay });

    if (excludeActivityId) {
      query.andWhere('activity.id != :excludeActivityId', { excludeActivityId });
    }

    const existingActivities = await query.getMany();
    const existingHours = existingActivities.reduce((sum, a) => sum + Number(a.hours), 0);
    const totalHours = existingHours + newHours;

    if (totalHours > 16) {
      throw new BadRequestException(
        `Total hours for ${date.toDateString()} would be ${totalHours.toFixed(1)}h, exceeding 16h limit`,
      );
    }
  }
}
