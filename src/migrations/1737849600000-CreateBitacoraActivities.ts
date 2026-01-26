import { MigrationInterface, QueryRunner, Table, TableIndex, TableForeignKey } from 'typeorm';

export class CreateBitacoraActivities1737849600000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // Create bitacora_activities table
    await queryRunner.createTable(
      new Table({
        name: 'bitacora_activities',
        columns: [
          {
            name: 'id',
            type: 'varchar',
            length: '36',
            isPrimary: true,
            generationStrategy: 'uuid',
          },
          {
            name: 'developerId',
            type: 'varchar',
            length: '36',
          },
          {
            name: 'projectId',
            type: 'varchar',
            length: '36',
            isNullable: true,
          },
          {
            name: 'date',
            type: 'date',
          },
          {
            name: 'type',
            type: 'varchar',
            length: '50',
          },
          {
            name: 'description',
            type: 'text',
          },
          {
            name: 'notes',
            type: 'text',
            isNullable: true,
          },
          {
            name: 'hours',
            type: 'decimal',
            precision: 4,
            scale: 2,
          },
          {
            name: 'commits',
            type: 'text',
            isNullable: true,
          },
          {
            name: 'confidence',
            type: 'varchar',
            length: '20',
            default: "'medium'",
          },
          {
            name: 'aiGenerated',
            type: 'boolean',
            default: false,
          },
          {
            name: 'aiModel',
            type: 'varchar',
            length: '50',
            isNullable: true,
          },
          {
            name: 'tags',
            type: 'text',
            isNullable: true,
          },
          {
            name: 'metadata',
            type: 'text',
            isNullable: true,
          },
          {
            name: 'createdAt',
            type: 'datetime',
            default: 'CURRENT_TIMESTAMP',
          },
          {
            name: 'updatedAt',
            type: 'datetime',
            default: 'CURRENT_TIMESTAMP',
          },
        ],
      }),
      true,
    );

    // Create indexes
    await queryRunner.createIndex(
      'bitacora_activities',
      new TableIndex({
        name: 'IDX_BITACORA_DEVELOPER_DATE',
        columnNames: ['developerId', 'date'],
      }),
    );

    await queryRunner.createIndex(
      'bitacora_activities',
      new TableIndex({
        name: 'IDX_BITACORA_PROJECT',
        columnNames: ['projectId'],
      }),
    );

    await queryRunner.createIndex(
      'bitacora_activities',
      new TableIndex({
        name: 'IDX_BITACORA_DATE',
        columnNames: ['date'],
      }),
    );

    await queryRunner.createIndex(
      'bitacora_activities',
      new TableIndex({
        name: 'IDX_BITACORA_TYPE',
        columnNames: ['type'],
      }),
    );

    // Create foreign keys
    await queryRunner.createForeignKey(
      'bitacora_activities',
      new TableForeignKey({
        columnNames: ['developerId'],
        referencedColumnNames: ['id'],
        referencedTableName: 'developers',
        onDelete: 'CASCADE',
      }),
    );

    await queryRunner.createForeignKey(
      'bitacora_activities',
      new TableForeignKey({
        columnNames: ['projectId'],
        referencedColumnNames: ['id'],
        referencedTableName: 'projects',
        onDelete: 'SET NULL',
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const table = await queryRunner.getTable('bitacora_activities');

    if (table) {
      // Drop foreign keys
      const developerFk = table.foreignKeys.find(fk => fk.columnNames.indexOf('developerId') !== -1);
      if (developerFk) {
        await queryRunner.dropForeignKey('bitacora_activities', developerFk);
      }

      const projectFk = table.foreignKeys.find(fk => fk.columnNames.indexOf('projectId') !== -1);
      if (projectFk) {
        await queryRunner.dropForeignKey('bitacora_activities', projectFk);
      }

      // Drop indexes
      await queryRunner.dropIndex('bitacora_activities', 'IDX_BITACORA_DEVELOPER_DATE');
      await queryRunner.dropIndex('bitacora_activities', 'IDX_BITACORA_PROJECT');
      await queryRunner.dropIndex('bitacora_activities', 'IDX_BITACORA_DATE');
      await queryRunner.dropIndex('bitacora_activities', 'IDX_BITACORA_TYPE');
    }

    // Drop table
    await queryRunner.dropTable('bitacora_activities');
  }
}
