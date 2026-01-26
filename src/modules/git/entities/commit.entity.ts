import {
  Entity,
  PrimaryColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { Project } from '../../projects/entities/project.entity';
import { Developer } from '../../developers/entities/developer.entity';

/**
 * File change information
 */
export interface FileChange {
  file: string;
  insertions: number;
  deletions: number;
  type?: string; // backend, frontend, test, config, docs
}

/**
 * Commit entity representing a Git commit
 */
@Entity('commits')
export class Commit {
  @PrimaryColumn()
  hash: string;

  @ManyToOne(() => Project, { onDelete: 'CASCADE' })
  @JoinColumn()
  project: Project;

  @ManyToOne(() => Developer, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn()
  developer?: Developer;

  @Column()
  authorEmail: string;

  @Column()
  authorName: string;

  @Column({ type: 'datetime' })
  date: Date;

  @Column({ type: 'text' })
  message: string;

  @Column({ type: 'int', default: 0 })
  filesChanged: number;

  @Column({ type: 'int', default: 0 })
  linesAdded: number;

  @Column({ type: 'int', default: 0 })
  linesDeleted: number;

  @Column({ type: 'simple-json', nullable: true })
  files?: FileChange[];

  @Column({ default: false })
  analyzed: boolean;

  @CreateDateColumn()
  createdAt: Date;
}
