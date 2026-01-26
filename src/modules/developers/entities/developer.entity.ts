import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  OneToMany,
} from 'typeorm';
import { GitIdentity } from './git-identity.entity';

/**
 * Developer entity representing a team member
 */
@Entity('developers')
export class Developer {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  name: string;

  @Column({ unique: true })
  email: string;

  @Column()
  squad: string;

  @Column({ nullable: true })
  calendarId?: string;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @OneToMany(() => GitIdentity, (identity) => identity.developer, {
    cascade: true,
    eager: true,
  })
  gitIdentities: GitIdentity[];
}
