/**
 * Read-only SQL Server access for the live source (MP Cargo ERP database `manilal`, SQL Server 2008 R2).
 *
 * - Credentials come ONLY from env: MSSQL_MANILAL_HOST / _PORT / _USER / _PASSWORD / _DATABASE.
 *   Nothing here logs or returns them.
 * - The app only runs parameterised SELECT statements (no DDL / DML / temp tables / procedures);
 *   `select()` refuses anything else as a last line of defence.
 * - One pool, cached on globalThis so dev hot reloads do not open new pools.
 */
import 'server-only';
import sql from 'mssql';

declare global {
  var __linksAirPool: Promise<sql.ConnectionPool> | undefined;
}

function config(): sql.config {
  const env = process.env;
  const server = env.MSSQL_MANILAL_HOST, user = env.MSSQL_MANILAL_USER, password = env.MSSQL_MANILAL_PASSWORD, database = env.MSSQL_MANILAL_DATABASE;
  if (!server || !user || !password || !database) throw new Error('MSSQL_MANILAL_* environment variables are not set');
  return {
    server,
    port: Number.parseInt(env.MSSQL_MANILAL_PORT ?? '1433', 10) || 1433,
    user,
    password,
    database,
    options: { encrypt: false, trustServerCertificate: true, enableArithAbort: true, readOnlyIntent: true, appName: 'links-air-import' },
    connectionTimeout: 15000,
    requestTimeout: 45000,
    pool: { max: 3, min: 0, idleTimeoutMillis: 30000 },
  };
}

function pool(): Promise<sql.ConnectionPool> {
  let p = globalThis.__linksAirPool;
  if (!p) {
    const cp = new sql.ConnectionPool(config());
    cp.on('error', () => { if (globalThis.__linksAirPool === p) globalThis.__linksAirPool = undefined; });
    p = cp.connect().catch(err => {
      if (globalThis.__linksAirPool === p) globalThis.__linksAirPool = undefined;
      throw err;
    });
    globalThis.__linksAirPool = p;
  }
  const current = p;
  return current.then(cp => {
    if (cp.connected) return cp;
    if (globalThis.__linksAirPool === current) globalThis.__linksAirPool = undefined;
    return pool();
  });
}

const FORBIDDEN = /\b(insert|update|delete|merge|drop|alter|create|truncate|exec|execute|grant|revoke|deny|backup|restore|shutdown|kill|dbcc|reconfigure|openrowset|opendatasource|openquery|into|waitfor|declare|set|use)\b|;|#/i;

type Param = string | number | null;

/** Runs ONE parameterised SELECT and returns its rows. Strings are bound as varchar (the ERP columns are varchar). */
export async function select<T>(text: string, params: Record<string, Param> = {}): Promise<T[]> {
  const bare = text.replace(/'(?:[^']|'')*'/g, "''").replace(/--.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
  if (!/^\s*(select|with)\b/i.test(bare) || FORBIDDEN.test(bare)) throw new Error('live/db: only a single SELECT is allowed');
  const req = (await pool()).request();
  for (const [k, v] of Object.entries(params)) {
    if (typeof v === 'string') req.input(k, sql.VarChar(200), v);
    else req.input(k, v);
  }
  const r = await req.query<T>(text);
  return (r.recordset ?? []) as T[];
}

/** One-line, credential-free description of a DB error for logs. */
export function dbErrorLine(err: unknown): string {
  const e = err as { code?: string; name?: string; message?: string };
  const msg = (e?.message ?? String(err))
    .replace(/\s+/g, ' ')
    .replace(/user '[^']*'/gi, "user '***'")
    .replace(/\b\d{1,3}(?:\.\d{1,3}){3}\b/g, '***')
    .replace(/\bto [^\s]+:\d+/gi, 'to ***')
    .slice(0, 160);
  return [e?.name, e?.code, msg].filter(Boolean).join(' · ');
}
