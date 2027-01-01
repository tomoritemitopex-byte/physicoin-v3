#!/usr/bin/env node
// TOM-30 load harness: no new runtime dependencies.
// Usage: node scripts/load.mjs [--base=http://127.0.0.1:3000] [--levels=100,500,1000,2000]
//        [--routes=/,/app,/api/estate] [--timeout=30000] [--json] [--out=load.json]

const args = parseArgs(process.argv.slice(2));
const base = String(args.base || process.env.LOAD_BASE_URL || "http://127.0.0.1:3000").replace(/\/+$/, "");
const levels = parseList(args.levels || "100,500,1000,2000").map(Number).filter((n) => Number.isInteger(n) && n > 0);
const routes = parseList(args.routes || "/,/app,/api/estate").map((r) => (r.startsWith("/") ? r : `/${r}`));
const timeoutMs = Number(args.timeout || 30000);

if (levels.length === 0 || routes.length === 0) {
  console.error("load: no levels or routes given");
  process.exit(2);
}

function parseArgs(argv) {
  const out = {};
  for (const arg of argv) {
    if (!arg.startsWith("--")) continue;
    const eq = arg.indexOf("=");
    if (eq === -1) out[arg.slice(2)] = true;
    else out[arg.slice(2, eq)] = arg.slice(eq + 1);
  }
  return out;
}

function parseList(value) {
  return String(value)
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const rank = Math.max(1, Math.ceil((p / 100) * sorted.length));
  return sorted[Math.min(sorted.length - 1, rank - 1)];
}

function round(n) {
  return Math.round(n * 100) / 100;
}

async function one(url, timeout) {
  const started = performance.now();
  try {
    const res = await fetch(url, {
      method: "GET",
      headers: { "user-agent": "physi-load/1.0" },
      signal: AbortSignal.timeout(timeout),
    });
    await res.arrayBuffer();
    const ms = performance.now() - started;
    return { ms, status: res.status, ok: res.status >= 200 && res.status < 400 };
  } catch (err) {
    const ms = performance.now() - started;
    return {
      ms,
      status: 0,
      ok: false,
      error: err?.name === "TimeoutError" ? "timeout" : String(err?.code || err?.message || err),
    };
  }
}

async function runLevel(url, users, timeout) {
  const results = await Promise.all(Array.from({ length: users }, () => one(url, timeout)));
  const durations = results.map((r) => r.ms).sort((a, b) => a - b);
  const errors = results.filter((r) => !r.ok);
  const statuses = {};
  for (const r of results) {
    const key = r.status ? String(r.status) : r.error || "network";
    statuses[key] = (statuses[key] || 0) + 1;
  }
  return {
    users,
    requests: results.length,
    p50_ms: round(percentile(durations, 50)),
    p95_ms: round(percentile(durations, 95)),
    max_ms: round(durations[durations.length - 1] || 0),
    errors: errors.length,
    error_rate_pct: round((errors.length / results.length) * 100),
    statuses,
  };
}

async function warmup(url, timeout) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(timeout) });
    await res.arrayBuffer();
  } catch {
    // Warmup failures surface in the measured rows.
  }
}

const report = {
  generated_at: new Date().toISOString(),
  base,
  levels,
  routes,
  timeout_ms: timeoutMs,
  results: {},
};

for (const route of routes) {
  await warmup(`${base}${route}`, timeoutMs);
  report.results[route] = [];
  for (const users of levels) {
    const row = await runLevel(`${base}${route}`, users, timeoutMs);
    report.results[route].push(row);
    if (!args.json) {
      console.log(
        `${route.padEnd(16)} users=${String(users).padStart(4)}  p50=${String(row.p50_ms).padStart(8)}ms  p95=${String(row.p95_ms).padStart(8)}ms  errors=${String(row.errors).padStart(4)} (${row.error_rate_pct}%)  statuses=${JSON.stringify(row.statuses)}`
      );
    }
  }
}

if (args.json) {
  console.log(JSON.stringify(report, null, 2));
} else {
  console.log("\nPHYSI load harness — TOM-30");
  console.log(`Base: ${base}`);
  console.log("Route               Users   p50 ms    p95 ms   Max ms   Errors   Error %");
  for (const route of routes) {
    for (const row of report.results[route]) {
      console.log(
        `${route.padEnd(18)} ${String(row.users).padStart(5)} ${String(row.p50_ms).padStart(8)} ${String(row.p95_ms).padStart(9)} ${String(row.max_ms).padStart(8)} ${String(row.errors).padStart(8)} ${String(row.error_rate_pct).padStart(8)}`
      );
    }
  }
}

if (args.out) {
  const { writeFileSync } = await import("node:fs");
  writeFileSync(args.out, `${JSON.stringify(report, null, 2)}\n`);
  if (!args.json) console.log(`\nJSON written to ${args.out}`);
}
