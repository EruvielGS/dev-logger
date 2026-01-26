import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { DevelopersService } from './developers.service';
import { CreateDeveloperDto, UpdateDeveloperDto, AddGitIdentityDto } from './dto';
import { Developer } from './entities';

@ApiTags('developers')
@Controller('developers')
export class DevelopersController {
  constructor(private readonly developersService: DevelopersService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new developer' })
  @ApiResponse({
    status: 201,
    description: 'The developer has been successfully created.',
  })
  @ApiResponse({ status: 400, description: 'Bad Request.' })
  create(@Body() createDeveloperDto: CreateDeveloperDto): Promise<Developer> {
    return this.developersService.create(createDeveloperDto);
  }

  @Get()
  @ApiOperation({ summary: 'Get all developers' })
  @ApiResponse({
    status: 200,
    description: 'Returns all developers.',
  })
  findAll(): Promise<Developer[]> {
    return this.developersService.findAll();
  }

  @Get('squad/:squad')
  @ApiOperation({ summary: 'Get developers by squad' })
  @ApiResponse({
    status: 200,
    description: 'Returns all developers for the specified squad.',
  })
  findBySquad(@Param('squad') squad: string): Promise<Developer[]> {
    return this.developersService.findBySquad(squad);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a developer by ID' })
  @ApiResponse({
    status: 200,
    description: 'Returns the developer.',
  })
  @ApiResponse({ status: 404, description: 'Developer not found.' })
  findOne(@Param('id') id: string): Promise<Developer> {
    return this.developersService.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a developer' })
  @ApiResponse({
    status: 200,
    description: 'The developer has been successfully updated.',
  })
  @ApiResponse({ status: 404, description: 'Developer not found.' })
  update(
    @Param('id') id: string,
    @Body() updateDeveloperDto: UpdateDeveloperDto,
  ): Promise<Developer> {
    return this.developersService.update(id, updateDeveloperDto);
  }

  @Post(':id/identities')
  @ApiOperation({ summary: 'Add a Git identity to a developer' })
  @ApiResponse({
    status: 200,
    description: 'The Git identity has been successfully added.',
  })
  @ApiResponse({ status: 404, description: 'Developer not found.' })
  addGitIdentity(
    @Param('id') id: string,
    @Body() addGitIdentityDto: AddGitIdentityDto,
  ): Promise<Developer> {
    return this.developersService.addGitIdentity(id, addGitIdentityDto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a developer' })
  @ApiResponse({
    status: 204,
    description: 'The developer has been successfully deleted.',
  })
  @ApiResponse({ status: 404, description: 'Developer not found.' })
  remove(@Param('id') id: string): Promise<void> {
    return this.developersService.remove(id);
  }
}
