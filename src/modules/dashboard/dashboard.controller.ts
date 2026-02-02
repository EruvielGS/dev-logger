import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiQuery } from '@nestjs/swagger';
import { BitacoraService } from '../bitacoras/services/bitacora.service';
import { DevelopersService } from '../developers/developers.service';
import { ProjectsService } from '../projects/projects.service';

interface DashboardStats {
  totalHours: number;
  totalActivities: number;
  totalProjects: number;
  totalDevelopers: number;
  hoursByType: Record<string, number>;
  activitiesByProject: Record<string, number>;
  recentActivities: any[];
}

@ApiTags('Dashboard')
@Controller('dashboard')
export class DashboardController {
  constructor(
    private readonly bitacoraService: BitacoraService,
    private readonly developersService: DevelopersService,
    private readonly projectsService: ProjectsService,
  ) {}

  @Get('stats')
  @ApiOperation({
    summary: 'Get dashboard statistics',
    description: 'Get aggregated statistics for the dashboard',
  })
  @ApiResponse({
    status: 200,
    description: 'Dashboard statistics',
  })
  @ApiQuery({
    name: 'developerId',
    required: false,
    description: 'Filter by developer ID',
  })
  @ApiQuery({
    name: 'startDate',
    required: false,
    description: 'Start date for filtering',
  })
  @ApiQuery({
    name: 'endDate',
    required: false,
    description: 'End date for filtering',
  })
  async getStats(
    @Query('developerId') developerId?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ): Promise<DashboardStats> {
    // Get all activities with filters
    const activities = await this.bitacoraService.findAll({
      developerId,
      startDate: startDate ? new Date(startDate) : undefined,
      endDate: endDate ? new Date(endDate) : undefined,
    });

    // Calculate total hours
    const totalHours = activities.reduce((sum, activity) => sum + activity.hours, 0);

    // Group by type
    const hoursByType: Record<string, number> = {};
    activities.forEach((activity) => {
      hoursByType[activity.type] = (hoursByType[activity.type] || 0) + activity.hours;
    });

    // Group by project
    const activitiesByProject: Record<string, number> = {};
    activities.forEach((activity) => {
      const projectName = activity.project?.name || 'Unknown';
      activitiesByProject[projectName] = (activitiesByProject[projectName] || 0) + 1;
    });

    // Get recent activities
    const recentActivities = activities
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 10);

    // Get total counts
    const [allProjects, allDevelopers] = await Promise.all([
      this.projectsService.findAll(),
      this.developersService.findAll(),
    ]);

    return {
      totalHours,
      totalActivities: activities.length,
      totalProjects: allProjects.length,
      totalDevelopers: allDevelopers.length,
      hoursByType,
      activitiesByProject,
      recentActivities,
    };
  }
}
