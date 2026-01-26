import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Param,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { GitService } from './git.service';
import { AnalyzeRepositoryDto, CloneRepositoryDto } from './dto';
import { Commit } from './entities/commit.entity';

@ApiTags('git')
@Controller('git')
export class GitController {
  constructor(private readonly gitService: GitService) {}

  @Post('analyze')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Analyze a Git repository and extract commits' })
  @ApiResponse({
    status: 200,
    description: 'Repository analyzed successfully.',
  })
  @ApiResponse({ status: 404, description: 'Project not found.' })
  async analyzeRepository(@Body() analyzeDto: AnalyzeRepositoryDto) {
    const startDate = analyzeDto.startDate ? new Date(analyzeDto.startDate) : undefined;
    const endDate = analyzeDto.endDate ? new Date(analyzeDto.endDate) : undefined;

    const result = await this.gitService.analyzeRepository(
      analyzeDto.projectId,
      startDate,
      endDate,
      analyzeDto.authorEmail,
    );

    return {
      success: true,
      data: result,
    };
  }

  @Post('clone')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Clone a remote Git repository' })
  @ApiResponse({
    status: 200,
    description: 'Repository cloned successfully.',
  })
  @ApiResponse({ status: 404, description: 'Project not found.' })
  @ApiResponse({ status: 400, description: 'Failed to clone repository.' })
  async cloneRepository(@Body() cloneDto: CloneRepositoryDto) {
    const targetPath = await this.gitService.cloneRepository(
      cloneDto.projectId,
      cloneDto.repositoryUrl,
      cloneDto.accessToken,
    );

    return {
      success: true,
      data: {
        targetPath,
        message: 'Repository cloned successfully',
      },
    };
  }

  @Get('commits')
  @ApiOperation({ summary: 'Get all commits' })
  @ApiResponse({
    status: 200,
    description: 'Returns all commits.',
  })
  findAllCommits(): Promise<Commit[]> {
    return this.gitService.findAll();
  }

  @Get('commits/unmatched')
  @ApiOperation({ summary: 'Get commits without developer match' })
  @ApiResponse({
    status: 200,
    description: 'Returns unmatched commits.',
  })
  findUnmatchedCommits(): Promise<Commit[]> {
    return this.gitService.findUnmatched();
  }

  @Get('commits/:hash')
  @ApiOperation({ summary: 'Get a commit by hash' })
  @ApiResponse({
    status: 200,
    description: 'Returns the commit.',
  })
  @ApiResponse({ status: 404, description: 'Commit not found.' })
  findOneCommit(@Param('hash') hash: string): Promise<Commit> {
    return this.gitService.findOne(hash);
  }

  @Get('commits/project/:projectId')
  @ApiOperation({ summary: 'Get commits by project ID' })
  @ApiResponse({
    status: 200,
    description: 'Returns commits for the project.',
  })
  findCommitsByProject(@Param('projectId') projectId: string): Promise<Commit[]> {
    return this.gitService.findByProject(projectId);
  }

  @Get('commits/developer/:developerId')
  @ApiOperation({ summary: 'Get commits by developer ID' })
  @ApiResponse({
    status: 200,
    description: 'Returns commits for the developer.',
  })
  findCommitsByDeveloper(@Param('developerId') developerId: string): Promise<Commit[]> {
    return this.gitService.findByDeveloper(developerId);
  }

  @Delete('commits/:hash')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a commit' })
  @ApiResponse({
    status: 204,
    description: 'The commit has been successfully deleted.',
  })
  @ApiResponse({ status: 404, description: 'Commit not found.' })
  removeCommit(@Param('hash') hash: string): Promise<void> {
    return this.gitService.remove(hash);
  }
}
