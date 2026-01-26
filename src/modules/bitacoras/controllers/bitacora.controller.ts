import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  HttpCode,
  HttpStatus,
  Res,
  StreamableFile,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiQuery,
} from '@nestjs/swagger';
import { Response } from 'express';
import { BitacoraService } from '../services/bitacora.service';
import { BitacoraGeneratorService } from '../services/bitacora-generator.service';
import { BitacoraExportService } from '../services/bitacora-export.service';
import {
  CreateActivityDto,
  UpdateActivityDto,
  GenerateBitacoraDto,
  ActivityFilterDto,
  ActivityResponseDto,
  BitacoraStatsDto,
} from '../dto';

/**
 * Controller for bitacora (timesheet) operations
 */
@ApiTags('Bitacoras')
@Controller('bitacoras')
export class BitacoraController {
  constructor(
    private readonly bitacoraService: BitacoraService,
    private readonly generatorService: BitacoraGeneratorService,
    private readonly exportService: BitacoraExportService,
  ) {}

  /**
   * Generate bitacora activities from Git commits
   */
  @Post('generate')
  @ApiOperation({
    summary: 'Generate bitacora from Git commits using AI',
    description: 'Analyzes Git commits and generates timesheet activities with AI-powered descriptions and time estimations',
  })
  @ApiResponse({
    status: 201,
    description: 'Activities generated successfully',
    type: [ActivityResponseDto],
  })
  @ApiResponse({
    status: 404,
    description: 'Project, developer, or commits not found',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid request parameters',
  })
  async generate(@Body() dto: GenerateBitacoraDto) {
    return this.generatorService.generate(dto);
  }

  /**
   * Get all activities with optional filters
   */
  @Get()
  @ApiOperation({
    summary: 'Get all bitacora activities',
    description: 'Retrieve activities with optional filtering by developer, project, date range, and type',
  })
  @ApiResponse({
    status: 200,
    description: 'List of activities',
    type: [ActivityResponseDto],
  })
  async findAll(@Query() filter: ActivityFilterDto) {
    return this.bitacoraService.findAll(filter);
  }

  /**
   * Get statistics for activities
   */
  @Get('stats')
  @ApiOperation({
    summary: 'Get bitacora statistics',
    description: 'Get aggregated statistics including total hours, hours by type, and project breakdown',
  })
  @ApiResponse({
    status: 200,
    description: 'Bitacora statistics',
    type: BitacoraStatsDto,
  })
  async getStats(@Query() filter: ActivityFilterDto) {
    return this.bitacoraService.getStats(filter);
  }

  /**
   * Get a single activity by ID
   */
  @Get(':id')
  @ApiOperation({
    summary: 'Get activity by ID',
    description: 'Retrieve detailed information about a specific activity',
  })
  @ApiParam({ name: 'id', description: 'Activity ID (UUID)' })
  @ApiResponse({
    status: 200,
    description: 'Activity details',
    type: ActivityResponseDto,
  })
  @ApiResponse({
    status: 404,
    description: 'Activity not found',
  })
  async findOne(@Param('id') id: string) {
    return this.bitacoraService.findOne(id);
  }

  /**
   * Create a new activity manually
   */
  @Post()
  @ApiOperation({
    summary: 'Create activity manually',
    description: 'Create a new timesheet activity manually (not generated from commits)',
  })
  @ApiResponse({
    status: 201,
    description: 'Activity created successfully',
    type: ActivityResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid activity data or validation failed',
  })
  @ApiResponse({
    status: 404,
    description: 'Developer or project not found',
  })
  async create(@Body() dto: CreateActivityDto) {
    return this.bitacoraService.create(dto);
  }

  /**
   * Update an existing activity
   */
  @Put(':id')
  @ApiOperation({
    summary: 'Update activity',
    description: 'Update an existing timesheet activity',
  })
  @ApiParam({ name: 'id', description: 'Activity ID (UUID)' })
  @ApiResponse({
    status: 200,
    description: 'Activity updated successfully',
    type: ActivityResponseDto,
  })
  @ApiResponse({
    status: 404,
    description: 'Activity not found',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid update data',
  })
  async update(@Param('id') id: string, @Body() dto: UpdateActivityDto) {
    return this.bitacoraService.update(id, dto);
  }

  /**
   * Delete an activity
   */
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Delete activity',
    description: 'Permanently delete a timesheet activity',
  })
  @ApiParam({ name: 'id', description: 'Activity ID (UUID)' })
  @ApiResponse({
    status: 204,
    description: 'Activity deleted successfully',
  })
  @ApiResponse({
    status: 404,
    description: 'Activity not found',
  })
  async remove(@Param('id') id: string) {
    await this.bitacoraService.remove(id);
  }

  /**
   * Export activities to Excel or CSV
   */
  @Get('export/:format')
  @ApiOperation({
    summary: 'Export bitacora data',
    description: 'Export activities to Excel (.xlsx) or CSV format with statistics',
  })
  @ApiParam({
    name: 'format',
    enum: ['xlsx', 'csv'],
    description: 'Export format (xlsx or csv)',
  })
  @ApiResponse({
    status: 200,
    description: 'File exported successfully',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid format',
  })
  async export(
    @Param('format') format: string,
    @Query() filter: ActivityFilterDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const timestamp = new Date().toISOString().split('T')[0];

    if (format === 'xlsx') {
      const buffer = await this.exportService.exportToExcel(filter);
      
      res.set({
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="bitacora-${timestamp}.xlsx"`,
        'Content-Length': buffer.length,
      });

      return new StreamableFile(buffer);
    } else if (format === 'csv') {
      const csv = await this.exportService.exportToCSV(filter);
      
      res.set({
        'Content-Type': 'text/csv',
        'Content-Disposition': `attachment; filename="bitacora-${timestamp}.csv"`,
      });

      return csv;
    }

    throw new Error('Invalid format. Use "xlsx" or "csv"');
  }
}
