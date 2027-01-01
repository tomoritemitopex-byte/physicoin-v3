// Truth-invariant tests for the SvelteKit rebuild.
// These read the ported source and assert the product constants that must
// never drift: 1 $PHY round reward, 0.5 inviter reward, 10,000 cap,
// 2% burn (min 0.01), 25 entries, 64 tickets, 120s rounds, one event per block.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve, join } from "node:path";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(resolve(root, p), "utf8");

function walk(dir, out = []) {
  for (const e of readdirSync(dir)) {
    const p = join(dir, e);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

const rounds = read("src/lib/server/domains/rounds.ts");
const transfers = read("src/lib/server/domains/transfers.ts");
const schema = read("database/schema.sql");

test("truth: round constants are 120s, 1 $PHY reward, 25 entries, 64 browser tickets", () => {
  assert.match(rounds, /export const ROUND_SECS = 120;/);
  assert.match(rounds, /export const ROUND_REWARD = 1;/);
  assert.match(rounds, /export const MAX_ROUND_SUBMITS = 25;/);
  assert.match(rounds, /export const WEBSITE_GRIND_NONCES = 64;/);
});

test("truth: $PHY wallet cap is 10,000", () => {
  assert.match(schema, /10000/);
  const walletFiles = walk(resolve(root, "src/lib/server")).filter((f) => f.endsWith(".ts"));
  const mentions = walletFiles.filter((f) => /10000|10_000/.test(readFileSync(f, "utf8")));
  assert.ok(mentions.length > 0, "a server module must enforce the 10,000 cap");
});

test("truth: transfers burn 2% with a 0.01 minimum and cap the recipient at 10,000", () => {
  assert.match(transfers, /0\.02/);
  assert.match(transfers, /0\.01/);
  assert.match(transfers, /LEAST\(10000/);
  // No cash-out endpoint exists: no route may name a withdraw/cashout action.
  const routes = walk(resolve(root, "src/routes/api")).map((f) => f);
  assert.equal(routes.some((f) => /(withdraw|cashout|cash-out)/i.test(f)), false);
});

test("truth: inviter first-win reward is 0.5 $PHY", () => {
  const all = walk(resolve(root, "src/lib/server/domains"))
    .map((f) => readFileSync(f, "utf8"))
    .join("\n");
  assert.match(all, /0\.5/);
});

test("truth: block ledger and the 011/017 truth migrations exist", () => {
  assert.match(schema, /physi_users/);
  const mig = walk(resolve(root, "database/migrations")).map((f) => f.split("/").pop());
  assert.ok(mig.includes("011_block_txs.sql"), "block tx ledger migration must be present");
  assert.ok(mig.includes("017_block_event_truth.sql"), "one-event-per-block migration must be present");
  const m017 = read("database/migrations/017_block_event_truth.sql");
  assert.match(m017, /physi_block_txs/);
  assert.match(m017, /UNIQUE/i);
});

test("truth: no mock data markers in the app source", () => {
  const files = walk(resolve(root, "src")).filter((f) => /\.(svelte|ts)$/.test(f));
  for (const f of files) {
    const src = readFileSync(f, "utf8");
    assert.equal(/\bMOCK_[A-Z]/.test(src), false, `${f} must not contain MOCK_ markers`);
  }
});

test("boundary: the new app never imports Next.js", () => {
  const files = walk(resolve(root, "src")).filter((f) => /\.(svelte|ts)$/.test(f));
  for (const f of files) {
    const src = readFileSync(f, "utf8");
    assert.equal(/from\s+["']next(\/|["'])/.test(src), false, `${f} imports Next.js`);
    assert.equal(/next\/(font|link|navigation|server|headers)/.test(src), false, `${f} uses a Next.js API`);
  }
  const pkg = JSON.parse(read("package.json"));
  const deps = { ...pkg.dependencies, ...pkg.devDependencies };
  assert.equal(Object.keys(deps).some((d) => d === "next" || d.startsWith("next-")), false);
});
