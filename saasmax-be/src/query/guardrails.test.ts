import { describe, expect, it } from "vitest";
import { checkSql } from "./guardrails";

const allowed = (sql: string) => expect(checkSql(sql).ok).toBe(true);
const blocked = (sql: string) => expect(checkSql(sql).ok).toBe(false);

describe("checkSql", () => {
  it("allows a plain SELECT and wraps it in a row limit", () => {
    expect(checkSql("SELECT count() FROM trips;")).toEqual({
      ok: true,
      sql: "SELECT * FROM (SELECT count() FROM trips) LIMIT 1000",
    });
  });

  it("allows joins, CTEs, subqueries and the analytics. prefix", () => {
    allowed(
      "SELECT z.zone, count() FROM trips t JOIN zones z ON z.zone_id = t.pu_zone_id GROUP BY 1"
    );
    allowed("WITH busy AS (SELECT pu_zone_id FROM trips) SELECT count() FROM busy");
    allowed("SELECT * FROM (SELECT day, sum(revenue) r FROM zone_daily GROUP BY day)");
    allowed("SELECT count() FROM analytics.trips");
    allowed("SELECT EXTRACT(HOUR FROM pickup_at) h, count() FROM trips GROUP BY h");
    allowed("SELECT zone FROM zones WHERE zone = 'Sunset Park West'");
  });

  it("blocks anything that isn't a single SELECT", () => {
    blocked("DROP TABLE trips");
    blocked("INSERT INTO zones VALUES (1, 'a', 'b', 'c')");
    blocked("SELECT 1; DROP TABLE trips");
    blocked("ALTER TABLE trips DELETE WHERE 1");
    blocked("SELECT count() FROM trips SETTINGS max_execution_time = 999");
    blocked("SELECT * FROM trips INTO OUTFILE '/tmp/x'");
    blocked("");
  });

  it("blocks comments, which could hide part of a query", () => {
    blocked("SELECT 1 -- DROP");
    blocked("SELECT /* x */ 1");
  });

  it("blocks tables that aren't exposed", () => {
    blocked("SELECT * FROM system.users");
    blocked("SELECT * FROM llm_log");
    blocked("SELECT * FROM trips t JOIN secrets s ON 1 = 1");
  });

  it("blocks table functions that read files, URLs or other databases", () => {
    blocked("SELECT * FROM url('https://example.com', 'CSV')");
    blocked("SELECT * FROM file('/etc/passwd')");
    blocked("SELECT * FROM remote('host', db.t)");
  });
});
