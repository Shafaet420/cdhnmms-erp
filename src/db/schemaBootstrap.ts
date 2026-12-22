import type pg from 'pg';
import {
  createPool,
  ensureDecimalFinanceColumns,
  extractSqlErrorInfo,
  isSqlConfigured,
  registerSchemaBootstrapHook,
} from './index.ts';

export const CORE_SQL_TABLES = [
  'institutions',
  'users',
  'students',
  'teachers',
  'admissions',
  'website_pages',
  'website_notices',
  'website_events',
  'accounting_transactions',
  'fee_invoices',
  'staff',
  'attendance_records',
  'exams',
  'exam_marks',
  'parent_teacher_messages',
  'app_kv_store',
] as const;

type CoreSqlTableName = (typeof CORE_SQL_TABLES)[number];

const TABLE_DDL: Record<CoreSqlTableName, string> = {
  institutions: `
    CREATE TABLE IF NOT EXISTS institutions (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      short_name TEXT,
      address TEXT,
      phone TEXT,
      email TEXT,
      meta_payload JSONB,
      status TEXT DEFAULT 'Active',
      created_at TIMESTAMP DEFAULT NOW(),
      updated_at TIMESTAMP DEFAULT NOW(),
      deleted_at TIMESTAMP
    );
  `,
  users: `
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      uid TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL,
      role TEXT DEFAULT 'student',
      institution_id INTEGER REFERENCES institutions(id),
      status TEXT DEFAULT 'Active',
      created_at TIMESTAMP DEFAULT NOW(),
      updated_at TIMESTAMP DEFAULT NOW(),
      deleted_at TIMESTAMP
    );
  `,
  students: `
    CREATE TABLE IF NOT EXISTS students (
      id SERIAL PRIMARY KEY,
      institution_id INTEGER REFERENCES institutions(id),
      student_id TEXT NOT NULL,
      full_name_bn TEXT,
      full_name_en TEXT NOT NULL,
      mobile TEXT,
      email TEXT,
      meta_payload JSONB,
      status TEXT DEFAULT 'Active',
      created_at TIMESTAMP DEFAULT NOW(),
      updated_at TIMESTAMP DEFAULT NOW(),
      deleted_at TIMESTAMP
    );
  `,
  teachers: `
    CREATE TABLE IF NOT EXISTS teachers (
      id SERIAL PRIMARY KEY,
      institution_id INTEGER REFERENCES institutions(id),
      teacher_id TEXT NOT NULL,
      full_name_en TEXT NOT NULL,
      mobile TEXT,
      email TEXT,
      meta_payload JSONB,
      status TEXT DEFAULT 'Active',
      created_at TIMESTAMP DEFAULT NOW(),
      updated_at TIMESTAMP DEFAULT NOW(),
      deleted_at TIMESTAMP
    );
  `,
  admissions: `
    CREATE TABLE IF NOT EXISTS admissions (
      id SERIAL PRIMARY KEY,
      institution_id INTEGER REFERENCES institutions(id),
      application_no TEXT NOT NULL,
      applicant_name_bn TEXT,
      applicant_name_en TEXT,
      guardian_name TEXT,
      guardian_mobile TEXT,
      class_applied TEXT,
      meta_payload JSONB,
      status TEXT DEFAULT 'Submitted',
      created_at TIMESTAMP DEFAULT NOW(),
      updated_at TIMESTAMP DEFAULT NOW(),
      deleted_at TIMESTAMP
    );
  `,
  website_pages: `
    CREATE TABLE IF NOT EXISTS website_pages (
      id SERIAL PRIMARY KEY,
      institution_id INTEGER REFERENCES institutions(id),
      title TEXT NOT NULL,
      slug TEXT NOT NULL,
      content TEXT,
      meta_title TEXT,
      meta_description TEXT,
      meta_payload JSONB,
      status TEXT DEFAULT 'Published',
      created_at TIMESTAMP DEFAULT NOW(),
      updated_at TIMESTAMP DEFAULT NOW()
    );
  `,
  website_notices: `
    CREATE TABLE IF NOT EXISTS website_notices (
      id SERIAL PRIMARY KEY,
      institution_id INTEGER REFERENCES institutions(id),
      title TEXT NOT NULL,
      content TEXT,
      category TEXT DEFAULT 'General',
      publish_date TIMESTAMP DEFAULT NOW(),
      attachment_url TEXT,
      meta_payload JSONB,
      status TEXT DEFAULT 'Published',
      created_at TIMESTAMP DEFAULT NOW(),
      updated_at TIMESTAMP DEFAULT NOW()
    );
  `,
  website_events: `
    CREATE TABLE IF NOT EXISTS website_events (
      id SERIAL PRIMARY KEY,
      institution_id INTEGER REFERENCES institutions(id),
      title TEXT NOT NULL,
      description TEXT,
      event_date TIMESTAMP NOT NULL,
      location TEXT,
      image_url TEXT,
      meta_payload JSONB,
      status TEXT DEFAULT 'Upcoming',
      created_at TIMESTAMP DEFAULT NOW(),
      updated_at TIMESTAMP DEFAULT NOW()
    );
  `,
  accounting_transactions: `
    CREATE TABLE IF NOT EXISTS accounting_transactions (
      id SERIAL PRIMARY KEY,
      institution_id INTEGER REFERENCES institutions(id),
      voucher_no TEXT NOT NULL,
      type TEXT NOT NULL,
      category_head TEXT NOT NULL,
      amount DOUBLE PRECISION NOT NULL,
      description TEXT,
      transaction_date TIMESTAMP DEFAULT NOW(),
      logged_by TEXT,
      meta_payload JSONB,
      created_at TIMESTAMP DEFAULT NOW()
    );
  `,
  fee_invoices: `
    CREATE TABLE IF NOT EXISTS fee_invoices (
      id SERIAL PRIMARY KEY,
      institution_id INTEGER REFERENCES institutions(id),
      invoice_no TEXT NOT NULL,
      student_id INTEGER REFERENCES students(id),
      total_amount DOUBLE PRECISION NOT NULL,
      paid_amount DOUBLE PRECISION DEFAULT 0,
      due_amount DOUBLE PRECISION NOT NULL,
      status TEXT DEFAULT 'Unpaid',
      issue_date TIMESTAMP DEFAULT NOW(),
      due_date TIMESTAMP,
      meta_payload JSONB,
      created_at TIMESTAMP DEFAULT NOW()
    );
  `,
  staff: `
    CREATE TABLE IF NOT EXISTS staff (
      id SERIAL PRIMARY KEY,
      institution_id INTEGER REFERENCES institutions(id),
      staff_id TEXT NOT NULL,
      full_name_en TEXT NOT NULL,
      mobile TEXT,
      email TEXT,
      meta_payload JSONB,
      status TEXT DEFAULT 'Active',
      created_at TIMESTAMP DEFAULT NOW(),
      updated_at TIMESTAMP DEFAULT NOW()
    );
  `,
  attendance_records: `
    CREATE TABLE IF NOT EXISTS attendance_records (
      id SERIAL PRIMARY KEY,
      institution_id INTEGER REFERENCES institutions(id),
      record_id TEXT NOT NULL,
      student_id TEXT NOT NULL,
      date TEXT NOT NULL,
      status TEXT NOT NULL,
      remarks TEXT,
      meta_payload JSONB,
      created_at TIMESTAMP DEFAULT NOW()
    );
  `,
  exams: `
    CREATE TABLE IF NOT EXISTS exams (
      id SERIAL PRIMARY KEY,
      institution_id INTEGER REFERENCES institutions(id),
      exam_id TEXT NOT NULL,
      title TEXT NOT NULL,
      term TEXT,
      meta_payload JSONB,
      status TEXT DEFAULT 'Upcoming',
      created_at TIMESTAMP DEFAULT NOW()
    );
  `,
  exam_marks: `
    CREATE TABLE IF NOT EXISTS exam_marks (
      id SERIAL PRIMARY KEY,
      institution_id INTEGER REFERENCES institutions(id),
      exam_id TEXT NOT NULL,
      student_id TEXT NOT NULL,
      subject_id TEXT NOT NULL,
      marks REAL NOT NULL,
      meta_payload JSONB,
      created_at TIMESTAMP DEFAULT NOW()
    );
  `,
  parent_teacher_messages: `
    CREATE TABLE IF NOT EXISTS parent_teacher_messages (
      id SERIAL PRIMARY KEY,
      institution_id INTEGER REFERENCES institutions(id),
      conversation_id TEXT NOT NULL,
      sender_id TEXT NOT NULL,
      sender_name TEXT NOT NULL,
      sender_role TEXT NOT NULL,
      receiver_id TEXT NOT NULL,
      receiver_name TEXT NOT NULL,
      receiver_role TEXT NOT NULL,
      student_id TEXT,
      student_name TEXT,
      class_name TEXT,
      subject TEXT,
      message_text TEXT NOT NULL,
      attachment_url TEXT,
      attachment_name TEXT,
      attachment_type TEXT,
      is_read BOOLEAN DEFAULT FALSE,
      read_at TIMESTAMP,
      meta_payload JSONB,
      created_at TIMESTAMP DEFAULT NOW()
    );
  `,
  app_kv_store: `
    CREATE TABLE IF NOT EXISTS app_kv_store (
      store_key TEXT PRIMARY KEY,
      payload JSONB NOT NULL,
      updated_at TIMESTAMP DEFAULT NOW()
    );
  `,
};

export interface SchemaHealthResult {
  ready: boolean;
  existingTables: string[];
  missingTables: CoreSqlTableName[];
}

export interface SchemaBootstrapResult {
  ok: boolean;
  createdTables: CoreSqlTableName[];
  missingTables: CoreSqlTableName[];
  error?: string;
}

let schemaVerifiedReady = false;
let inFlightBootstrap: Promise<SchemaBootstrapResult> | null = null;

/**
 * Checks whether all core Drizzle PostgreSQL tables exist in the public schema
 * using a single lightweight parameterized query.
 */
export async function checkCoreSchemaHealth(poolOverride?: pg.Pool): Promise<SchemaHealthResult> {
  const activePool = poolOverride || createPool();
  if (!isSqlConfigured || !activePool) {
    return { ready: false, existingTables: [], missingTables: [...CORE_SQL_TABLES] };
  }

  const res = await activePool.query<{ table_name: string }>(
    `SELECT table_name
     FROM information_schema.tables
     WHERE table_schema = 'public'
       AND table_name = ANY($1::text[])`,
    [CORE_SQL_TABLES]
  );

  const existingSet = new Set((res.rows || []).map((r) => String(r.table_name || '').trim()));
  const missingTables = CORE_SQL_TABLES.filter((tbl) => !existingSet.has(tbl));
  return {
    ready: missingTables.length === 0,
    existingTables: Array.from(existingSet),
    missingTables,
  };
}

/**
 * Idempotently ensures all 16 core PostgreSQL tables exist (creating only missing ones
 * in foreign-key dependency order). Zero DDL runs if tables are already present.
 */
export async function ensureCoreTablesExist(options?: {
  force?: boolean;
}): Promise<SchemaBootstrapResult> {
  if (!isSqlConfigured) {
    return { ok: false, createdTables: [], missingTables: [...CORE_SQL_TABLES] };
  }
  if (schemaVerifiedReady && !options?.force) {
    return { ok: true, createdTables: [], missingTables: [] };
  }
  if (inFlightBootstrap) {
    return inFlightBootstrap;
  }

  inFlightBootstrap = (async (): Promise<SchemaBootstrapResult> => {
    const activePool = createPool();
    if (!activePool) {
      return { ok: false, createdTables: [], missingTables: [...CORE_SQL_TABLES] };
    }

    try {
      const initialCheck = await checkCoreSchemaHealth(activePool);
      if (initialCheck.ready) {
        schemaVerifiedReady = true;
        await ensureDecimalFinanceColumns();
        return { ok: true, createdTables: [], missingTables: [] };
      }

      const createdTables: CoreSqlTableName[] = [];
      for (const tableName of initialCheck.missingTables) {
        await activePool.query(TABLE_DDL[tableName]);
        createdTables.push(tableName);
      }

      const postCheck = await checkCoreSchemaHealth(activePool);
      schemaVerifiedReady = postCheck.ready;
      if (postCheck.ready) {
        await ensureDecimalFinanceColumns();
        if (createdTables.length > 0) {
          console.info(`[DB:bootstrap] Auto-created ${createdTables.length} PostgreSQL table(s): ${createdTables.join(', ')}`);
        }
      }

      return {
        ok: postCheck.ready,
        createdTables,
        missingTables: postCheck.missingTables,
      };
    } catch (err: any) {
      const info = extractSqlErrorInfo(err);
      console.warn('[DB:bootstrap] Schema auto-bootstrap failed:', info.primaryCode || info.primaryMessage);
      return {
        ok: false,
        createdTables: [],
        missingTables: [...CORE_SQL_TABLES],
        error: info.primaryMessage,
      };
    } finally {
      inFlightBootstrap = null;
    }
  })();

  return inFlightBootstrap;
}

// Register automatic 42P01 (missing table) self-healing hook with db retry layer
registerSchemaBootstrapHook(async () => {
  const res = await ensureCoreTablesExist({ force: true });
  return res.ok;
});
