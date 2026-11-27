// Layer 1: checks SQL written by the AI before it runs.
// Layer 2 is the read-only `explorer` database user (schema.sql), which enforces the same rules
// again inside ClickHouse, so a query that slips past these checks still can't do harm.
import { ALLOWED_TABLES } from "./schema";

export const MAX_ROWS = 1000;

export type SqlCheck = { ok: true; sql: string } | { ok: false; reason: string };

const BLOCKED_WORDS = [
  "INSERT",
  "UPDATE",
  "DELETE",
  "ALTER",
  "DROP",
  "CREATE",
  "TRUNCATE",
  "RENAME",
  "ATTACH",
  "DETACH",
  "OPTIMIZE",
  "GRANT",
  "REVOKE",
  "SYSTEM",
  "KILL",
  "SET",
  "SETTINGS",
  "INTO",
  "FORMAT",
];

// Table functions that read files, URLs or other databases.
const BLOCKED_FUNCTIONS = [
  "url",
  "file",
  "s3",
  "s3cluster",
  "remote",
  "remotesecure",
  "cluster",
  "mysql",
  "postgresql",
  "jdbc",
  "odbc",
  "hdfs",
  "input",
  "executable",
  "azureblobstorage",
  "gcs",
  "mongodb",
  "redis",
];

/**
 * Must be one SELECT that reads only the allowed tables.
 * Returns the SQL wrapped in a row limit, or the reason it was blocked.
 */
export const checkSql = (raw: string): SqlCheck => {
  const sql = raw.trim().replace(/;\s*$/, "");

  if (!sql) return { ok: false, reason: "The query is empty." };
  if (sql.includes(";")) return { ok: false, reason: "Only one statement is allowed." };
  if (/--|\/\*|#/.test(sql)) return { ok: false, reason: "Comments are not allowed." };
  if (!/^(SELECT|WITH)\b/i.test(sql))
    return { ok: false, reason: "Only SELECT queries are allowed." };

  const word = BLOCKED_WORDS.find(w => new RegExp(`\\b${w}\\b`, "i").test(sql));
  if (word) return { ok: false, reason: `"${word}" is not allowed in a read-only query.` };

  const fn = BLOCKED_FUNCTIONS.find(f => new RegExp(`\\b${f}\\s*\\(`, "i").test(sql));
  if (fn) return { ok: false, reason: `The function ${fn}() is not allowed.` };

  // Names defined in the query itself (WITH name AS (...)) count as allowed tables.
  const ownNames = [...sql.matchAll(/\b(\w+)\s+AS\s*\(/gi)].map(m => m[1].toLowerCase());

  // Every name after FROM or JOIN must be an allowed table (optionally written as analytics.name).
  // EXTRACT(HOUR FROM x), trim(... FROM x) and substring(x FROM n) use FROM without a table.
  const withoutFromFunctions = sql.replace(/\b(?:EXTRACT|TRIM|SUBSTRING)\s*\([^)]*\)/gi, "");
  for (const [, name] of withoutFromFunctions.matchAll(/\b(?:FROM|JOIN)\s+([\w.]+)/gi)) {
    const table = name.toLowerCase().replace(/^analytics\./, "");
    if (!ALLOWED_TABLES.has(table) && !ownNames.includes(table)) {
      return { ok: false, reason: `The table "${name}" is not available.` };
    }
  }

  return { ok: true, sql: `SELECT * FROM (${sql}) LIMIT ${MAX_ROWS}` };
};
