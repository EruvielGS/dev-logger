import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { Developer } from './developer.entity';

/**
 * GitIdentity entity representing a developer's Git identity
 * Allows tracking multiple emails/names for the same developer
 */
@Entity('git_identities')
export class GitIdentity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  email: string;

  @Column()
  name: string;

  @ManyToOne(() => Developer, (developer) => developer.gitIdentities, {
    onDelete: 'CASCADE',
  })
  @JoinColumn()
  developer: Developer;
}
