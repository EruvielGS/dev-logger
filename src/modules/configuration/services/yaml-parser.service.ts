import { Injectable } from '@nestjs/common';
import * as yaml from 'js-yaml';
import * as fs from 'fs/promises';
import { LoggerService } from '../../common/services/logger.service';
import { YamlConfigDto } from '../dto';
import { plainToClass } from 'class-transformer';
import { validate } from 'class-validator';

/**
 * Service for parsing YAML configuration files
 */
@Injectable()
export class YamlParserService {
  constructor(private readonly logger: LoggerService) {
    this.logger.setContext(YamlParserService.name);
  }

  /**
   * Parse YAML file and validate against YamlConfigDto
   */
  async parseYamlFile(filePath: string): Promise<YamlConfigDto> {
    try {
      this.logger.log(`Parsing YAML file: ${filePath}`);
      
      const fileContent = await fs.readFile(filePath, 'utf8');
      const parsedYaml = yaml.load(fileContent) as any;

      // Transform to DTO
      const config = plainToClass(YamlConfigDto, parsedYaml);

      // Validate
      const errors = await validate(config, {
        whitelist: true,
        forbidNonWhitelisted: false,
      });

      if (errors.length > 0) {
        const errorMessages = errors.map((error) => Object.values(error.constraints || {})).flat();
        throw new Error(`YAML validation failed: ${errorMessages.join(', ')}`);
      }

      this.logger.log(`YAML file parsed successfully: ${config.projects.length} projects, ${config.developers.length} developers`);
      return config;
    } catch (error) {
      this.logger.error(`Failed to parse YAML file: ${error.message}`, error.stack);
      throw error;
    }
  }

  /**
   * Convert configuration object to YAML string
   */
  async exportToYaml(config: YamlConfigDto): Promise<string> {
    try {
      this.logger.log('Exporting configuration to YAML');
      
      const yamlString = yaml.dump(config, {
        indent: 2,
        lineWidth: 120,
        noRefs: true,
      });

      this.logger.log('Configuration exported to YAML successfully');
      return yamlString;
    } catch (error) {
      this.logger.error(`Failed to export to YAML: ${error.message}`, error.stack);
      throw error;
    }
  }

  /**
   * Save YAML string to file
   */
  async saveYamlFile(filePath: string, yamlContent: string): Promise<void> {
    try {
      this.logger.log(`Saving YAML file: ${filePath}`);
      await fs.writeFile(filePath, yamlContent, 'utf8');
      this.logger.log('YAML file saved successfully');
    } catch (error) {
      this.logger.error(`Failed to save YAML file: ${error.message}`, error.stack);
      throw error;
    }
  }
}
