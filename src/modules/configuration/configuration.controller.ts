import {
  Controller,
  Post,
  Get,
  Body,
  UploadedFile,
  UseInterceptors,
  BadRequestException,
  HttpCode,
  HttpStatus,
  Header,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiOperation, ApiResponse, ApiConsumes, ApiBody } from '@nestjs/swagger';
import { YamlParserService, ConfigLoaderService } from './services';
import { YamlConfigDto } from './dto';
import * as path from 'path';
import * as fs from 'fs/promises';

@ApiTags('configuration')
@Controller('configuration')
export class ConfigurationController {
  constructor(
    private readonly yamlParserService: YamlParserService,
    private readonly configLoaderService: ConfigLoaderService,
  ) {}

  @Post('import')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Import configuration from YAML file' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
          description: 'YAML configuration file',
        },
      },
    },
  })
  @ApiResponse({
    status: 200,
    description: 'Configuration imported successfully.',
  })
  @ApiResponse({ status: 400, description: 'Invalid YAML file or validation error.' })
  @UseInterceptors(FileInterceptor('file'))
  async importConfiguration(@UploadedFile() file: Express.Multer.File): Promise<{ message: string }> {
    if (!file) {
      throw new BadRequestException('No file uploaded');
    }

    if (!file.originalname.endsWith('.yaml') && !file.originalname.endsWith('.yml')) {
      throw new BadRequestException('File must be a YAML file (.yaml or .yml)');
    }

    try {
      // Save uploaded file temporarily
      const tempFilePath = path.join(process.cwd(), 'temp', `config-${Date.now()}.yaml`);
      await fs.mkdir(path.dirname(tempFilePath), { recursive: true });
      await fs.writeFile(tempFilePath, file.buffer);

      // Parse YAML
      const config = await this.yamlParserService.parseYamlFile(tempFilePath);

      // Load into database
      await this.configLoaderService.loadConfiguration(config);

      // Clean up temp file
      await fs.unlink(tempFilePath);

      return {
        message: `Configuration imported successfully: ${config.projects.length} projects, ${config.developers.length} developers`,
      };
    } catch (error) {
      throw new BadRequestException(`Failed to import configuration: ${error.message}`);
    }
  }

  @Post('import/json')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Import configuration from JSON' })
  @ApiResponse({
    status: 200,
    description: 'Configuration imported successfully.',
  })
  @ApiResponse({ status: 400, description: 'Invalid configuration data.' })
  async importConfigurationJson(@Body() config: YamlConfigDto): Promise<{ message: string }> {
    try {
      await this.configLoaderService.loadConfiguration(config);

      return {
        message: `Configuration imported successfully: ${config.projects.length} projects, ${config.developers.length} developers`,
      };
    } catch (error) {
      throw new BadRequestException(`Failed to import configuration: ${error.message}`);
    }
  }

  @Get('export')
  @ApiOperation({ summary: 'Export current configuration as YAML' })
  @ApiResponse({
    status: 200,
    description: 'Configuration exported successfully.',
    content: {
      'application/x-yaml': {
        schema: {
          type: 'string',
        },
      },
    },
  })
  @Header('Content-Type', 'application/x-yaml')
  @Header('Content-Disposition', 'attachment; filename="config.yaml"')
  async exportConfiguration(): Promise<string> {
    const config = await this.configLoaderService.exportConfiguration();
    return this.yamlParserService.exportToYaml(config);
  }

  @Get('export/json')
  @ApiOperation({ summary: 'Export current configuration as JSON' })
  @ApiResponse({
    status: 200,
    description: 'Configuration exported successfully.',
  })
  async exportConfigurationJson(): Promise<YamlConfigDto> {
    return this.configLoaderService.exportConfiguration();
  }
}
