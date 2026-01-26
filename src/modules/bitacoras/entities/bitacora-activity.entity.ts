import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';
import { Developer } from '../../developers/entities/developer.entity';
import { Project } from '../../projects/entities/project.entity';
import { ActivityType, ConfidenceLevel } from '../../ai/interfaces';

/**
 * BitacoraActivity entity - Represents a timesheet activity entry
 */
@Entity('bitacora_activities')
@Index(['developer', 'date'])
@Index(['project'])
@Index(['date'])
@Index(['type'])
export class BitacoraActivity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => Developer, { eager: true })
  developer: Developer;

  @ManyToOne(() => Project, { nullable: true, eager: true })
  project: Project | null;

  @Column({ type: 'date' })
  date: Date;

  @Column({ type: 'varchar', length: 50 })
  type: ActivityType;

  @Column({ type: 'text' })
  description: string;

  @Column({ type: 'text', nullable: true })
  notes: string | null;

  @Column({ type: 'decimal', precision: 4, scale: 2 })
  hours: number;

  @Column({ type: 'simple-array', nullable: true })
  commits: string[];

  @Column({ type: 'varchar', length: 20, default: ConfidenceLevel.MEDIUM })
  confidence: ConfidenceLevel;

  @Column({ default: false })
  aiGenerated: boolean;

  @Column({ nullable: true })
  aiModel: string | null;

  @Column({ type: 'simple-array', nullable: true })
  tags: string[];

  @Column({ type: 'json', nullable: true })
  metadata: Record<string, any> | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
