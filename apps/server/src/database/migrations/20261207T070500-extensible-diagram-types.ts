import { type Kysely, sql } from 'kysely';

export async function up(db: Kysely<any>): Promise<void> {
  await sql`
    DO $$
    DECLARE
      constraint_rec record;
    BEGIN
      FOR constraint_rec IN
        SELECT c.conname
        FROM pg_constraint c
        JOIN pg_attribute a
          ON a.attrelid = c.conrelid
         AND a.attnum = ANY(c.conkey)
        WHERE c.conrelid = 'attachments'::regclass
          AND c.contype = 'c'
          AND a.attname = 'diagram_type'
      LOOP
        EXECUTE format(
          'ALTER TABLE attachments DROP CONSTRAINT IF EXISTS %I',
          constraint_rec.conname
        );
      END LOOP;
    END $$
  `.execute(db);

  await sql`
    ALTER TABLE attachments
      ADD CONSTRAINT attachments_diagram_type_check
      CHECK (diagram_type ~ '^[a-z][a-z0-9_-]{1,31}$')
  `.execute(db);
}

export async function down(db: Kysely<any>): Promise<void> {
  await sql`
    ALTER TABLE attachments
      DROP CONSTRAINT IF EXISTS attachments_diagram_type_check
  `.execute(db);

  await sql`
    ALTER TABLE attachments
      ADD CONSTRAINT attachments_diagram_type_check
      CHECK (diagram_type IN ('drawio', 'excalidraw'))
  `.execute(db);
}
