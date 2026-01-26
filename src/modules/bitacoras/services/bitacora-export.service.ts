import { Injectable, Logger } from '@nestjs/common';
import { BitacoraService } from './bitacora.service';
import { ActivityFilterDto } from '../dto';
import * as ExcelJS from 'exceljs';
import { ActivityType } from '../../ai/interfaces';

/**
 * Service for exporting bitacora data to various formats
 */
@Injectable()
export class BitacoraExportService {
  private readonly logger = new Logger(BitacoraExportService.name);

  constructor(private readonly bitacoraService: BitacoraService) {}

  /**
   * Export activities to Excel (.xlsx)
   */
  async exportToExcel(filter: ActivityFilterDto = {}): Promise<Buffer> {
    this.logger.log('Generating Excel export', filter);

    const activities = await this.bitacoraService.findAll(filter);
    const stats = await this.bitacoraService.getStats(filter);

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'DevLogger';
    workbook.created = new Date();

    // Sheet 1: Activities List
    const activitiesSheet = workbook.addWorksheet('Activities', {
      properties: { tabColor: { argb: 'FF4472C4' } },
    });

    // Headers
    activitiesSheet.columns = [
      { header: 'Date', key: 'date', width: 12 },
      { header: 'Developer', key: 'developer', width: 20 },
      { header: 'Project', key: 'project', width: 25 },
      { header: 'Type', key: 'type', width: 12 },
      { header: 'Description', key: 'description', width: 50 },
      { header: 'Hours', key: 'hours', width: 10 },
      { header: 'AI Generated', key: 'aiGenerated', width: 12 },
      { header: 'Confidence', key: 'confidence', width: 12 },
      { header: 'Tags', key: 'tags', width: 30 },
    ];

    // Style header
    activitiesSheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    activitiesSheet.getRow(1).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF4472C4' },
    };
    activitiesSheet.getRow(1).alignment = { vertical: 'middle', horizontal: 'center' };

    // Add data
    activities.forEach(activity => {
      activitiesSheet.addRow({
        date: new Date(activity.date),
        developer: activity.developer?.name || 'N/A',
        project: activity.project?.name || 'N/A',
        type: activity.type,
        description: activity.description,
        hours: activity.hours,
        aiGenerated: activity.aiGenerated ? 'Yes' : 'No',
        confidence: activity.confidence || 'N/A',
        tags: activity.tags?.join(', ') || '',
      });
    });

    // Format date column
    activitiesSheet.getColumn('date').numFmt = 'yyyy-mm-dd';

    // Format hours with 1 decimal
    activitiesSheet.getColumn('hours').numFmt = '0.0';

    // Freeze header row
    activitiesSheet.views = [{ state: 'frozen', ySplit: 1 }];

    // Auto-filter
    activitiesSheet.autoFilter = {
      from: 'A1',
      to: `I${activities.length + 1}`,
    };

    // Sheet 2: Statistics
    const statsSheet = workbook.addWorksheet('Statistics', {
      properties: { tabColor: { argb: 'FF70AD47' } },
    });

    // Stats header
    statsSheet.mergeCells('A1:B1');
    statsSheet.getCell('A1').value = 'Bitacora Statistics';
    statsSheet.getCell('A1').font = { bold: true, size: 16, color: { argb: 'FFFFFFFF' } };
    statsSheet.getCell('A1').fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF70AD47' },
    };
    statsSheet.getCell('A1').alignment = { vertical: 'middle', horizontal: 'center' };

    let row = 3;

    // Overall stats
    statsSheet.getCell(`A${row}`).value = 'Total Activities:';
    statsSheet.getCell(`A${row}`).font = { bold: true };
    statsSheet.getCell(`B${row}`).value = stats.totalActivities;
    row++;

    statsSheet.getCell(`A${row}`).value = 'Total Hours:';
    statsSheet.getCell(`A${row}`).font = { bold: true };
    statsSheet.getCell(`B${row}`).value = stats.totalHours;
    statsSheet.getCell(`B${row}`).numFmt = '0.0';
    row++;

    statsSheet.getCell(`A${row}`).value = 'AI Generated:';
    statsSheet.getCell(`A${row}`).font = { bold: true };
    statsSheet.getCell(`B${row}`).value = `${stats.aiGeneratedPercentage}%`;
    row += 2;

    // Hours by type
    statsSheet.getCell(`A${row}`).value = 'Hours by Type';
    statsSheet.getCell(`A${row}`).font = { bold: true, size: 12 };
    row++;

    statsSheet.getCell(`A${row}`).value = 'Type';
    statsSheet.getCell(`B${row}`).value = 'Hours';
    statsSheet.getRow(row).font = { bold: true };
    row++;

    Object.entries(stats.hoursByType).forEach(([type, hours]) => {
      statsSheet.getCell(`A${row}`).value = type;
      statsSheet.getCell(`B${row}`).value = hours;
      statsSheet.getCell(`B${row}`).numFmt = '0.0';
      row++;
    });

    row += 2;

    // Activities by project
    if (stats.activitiesByProject.length > 0) {
      statsSheet.getCell(`A${row}`).value = 'Activities by Project';
      statsSheet.getCell(`A${row}`).font = { bold: true, size: 12 };
      row++;

      statsSheet.getCell(`A${row}`).value = 'Project';
      statsSheet.getCell(`B${row}`).value = 'Hours';
      statsSheet.getCell(`C${row}`).value = 'Count';
      statsSheet.getRow(row).font = { bold: true };
      row++;

      stats.activitiesByProject.forEach(project => {
        statsSheet.getCell(`A${row}`).value = project.projectName;
        statsSheet.getCell(`B${row}`).value = project.hours;
        statsSheet.getCell(`B${row}`).numFmt = '0.0';
        statsSheet.getCell(`C${row}`).value = project.count;
        row++;
      });
    }

    // Set column widths for stats sheet
    statsSheet.getColumn('A').width = 25;
    statsSheet.getColumn('B').width = 15;
    statsSheet.getColumn('C').width = 15;

    // Generate buffer
    const buffer = await workbook.xlsx.writeBuffer();
    this.logger.log(`Excel export generated: ${activities.length} activities`);

    return Buffer.from(buffer);
  }

  /**
   * Export activities to CSV
   */
  async exportToCSV(filter: ActivityFilterDto = {}): Promise<string> {
    this.logger.log('Generating CSV export', filter);

    const activities = await this.bitacoraService.findAll(filter);

    // CSV header
    const headers = [
      'Date',
      'Developer',
      'Project',
      'Type',
      'Description',
      'Hours',
      'AI Generated',
      'Confidence',
      'Tags',
    ];

    // CSV rows
    const rows = activities.map(activity => [
      new Date(activity.date).toISOString().split('T')[0],
      activity.developer?.name || 'N/A',
      activity.project?.name || 'N/A',
      activity.type,
      `"${activity.description.replace(/"/g, '""')}"`, // Escape quotes
      activity.hours,
      activity.aiGenerated ? 'Yes' : 'No',
      activity.confidence || 'N/A',
      `"${activity.tags?.join(', ') || ''}"`,
    ]);

    const csv = [headers.join(','), ...rows.map(row => row.join(','))].join('\n');

    this.logger.log(`CSV export generated: ${activities.length} activities`);
    return csv;
  }
}
