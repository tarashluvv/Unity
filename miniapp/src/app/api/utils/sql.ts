import { neon, NeonQueryFunction } from '@neondatabase/serverless';
import { Pool, QueryResultRow } from 'pg';

type SqlFn = ((strings: TemplateStringsArray | string, ...values: any[]) => Promise<any[]>) & {
  query: (text: string, params?: any[]) => Promise<any[]>;
  pool?: Pool;
};

let pgPool: Pool | null = null;

function getPgPool() {
  if (pgPool) return pgPool;
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL is not set');
  }
  pgPool = new Pool({
    connectionString,
    options: '-c client_encoding=UTF8',
  });
  return pgPool;
}

function isPostgresUrl(url: string | undefined) {
  if (!url) return false;
  return url.startsWith('postgres://') || url.startsWith('postgresql://');
}

function buildTaggedQuery(strings: TemplateStringsArray, values: any[]) {
  let text = '';
  const params: any[] = [];
  for (let i = 0; i < strings.length; i++) {
    text += strings[i];
    if (i < values.length) {
      params.push(values[i]);
      text += `$${params.length}`;
    }
  }
  return { text, params };
}

const neonSql = process.env.NEON_URL ? (neon(process.env.NEON_URL) as NeonQueryFunction<false, false>) : null;

const sql: SqlFn = (async (strings: TemplateStringsArray | string, ...values: any[]) => {
  // Function call form: sql(queryText, params?)
  if (typeof strings === 'string') {
    const params = Array.isArray(values[0]) ? values[0] : values;
    if (isPostgresUrl(process.env.DATABASE_URL)) {
      const res = await getPgPool().query(strings, params);
      return res.rows as QueryResultRow[];
    }
    if (neonSql) {
      return await (neonSql as any)(strings, params);
    }
    throw new Error('No database configured. Set DATABASE_URL or NEON_URL.');
  }

  // Tagged template form
  if (isPostgresUrl(process.env.DATABASE_URL)) {
    const { text, params } = buildTaggedQuery(strings, values);
    const res = await getPgPool().query(text, params);
    return res.rows as QueryResultRow[];
  }
  if (neonSql) {
    return await (neonSql as any)(strings, ...values);
  }
  throw new Error('No database configured. Set DATABASE_URL or NEON_URL.');
}) as SqlFn;

sql.query = async (text: string, params: any[] = []) => sql(text, params);
sql.pool = isPostgresUrl(process.env.DATABASE_URL) ? getPgPool() : undefined;

export default sql;
