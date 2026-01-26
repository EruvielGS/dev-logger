import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';
import { GitPlatform, RepositoryVisibility, ActivityType } from '../../common/enums';

/**
 * Project entity representing a code repository to analyze
 */
@Entity('projects')
export class Project {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true })
  name: string;

  @Column({ type: 'varchar' })
  type: GitPlatform;

  @Column()
  repository: string;

  @Column({ nullable: true })
  accessToken?: string;

  @Column({ type: 'varchar' })
  visibility: RepositoryVisibility;

  @Column()
  squad: string;

  @Column({ nullable: true, type: 'text' })
  aiContext?: string;

  @Column({ type: 'varchar' })
  defaultType: ActivityType;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
