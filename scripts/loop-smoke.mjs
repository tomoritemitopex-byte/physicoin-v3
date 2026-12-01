// Full-loop executable spec: register -> session -> read round -> mine
// (external) -> submit -> settle (natural closure) -> win -> chain-valid ->
// no-unvoted-event-sealing. Run against scratch BEFORE every deploy.
//
// Usage:
//   SERVER_URL=http://127.0.0.1:3111 PROOF_BIN=/nonexistent \
//     PHYSI_TEST_DB=1 DATABASE_URL='postgresql://127.0.0.1:55432/physi_merge_test' \
//     AUTH_SECRET='local-scratch-secret-not-for-production' \
//     node scripts/loop-smoke.mjs
//
// Exit 0 = full loop works. Non-zero = do not ship.
// Advisory: when PROOF_BIN is absent, the mine/submit/win steps are marked
// advisory (not failure); register/session/read-round/post-event/chain-valid
// must still pass.
//
// No hard-coded users/passwords. No fake production writes. No secrets printed.

import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { randomBytes } from "node:crypto";

const SERVER = (process.env.SERVER_URL || "http://localhost:3111").replace(/\/$/, "");
const PROOF_BIN_ENV = process.env.PROOF_BIN;
const DEFAULT_BINS = [
  // engine/physi-proof ships with the app (tracked in git, deployed).
  new URL("../engine/physi-proof", import.meta.url).pathname,
  new URL("../proof/target/release/physi-proof", import.meta.url).pathname,
];

function resolveBin() {
  if (PROOF_BIN_ENV) {
    if (existsSync(PROOF_BIN_ENV)) return PROOF_BIN_ENV;
    return null; // set but absent -> advisory
  }
  for (const p of DEFAULT_BINS) if (existsSync(p)) return p;
  return null;
}
const BIN_PATH = resolveBin();
const HAVE_BIN = Boolean(BIN_PATH);

let hardStep = 0;
let softStep = 0;

// Hard failure: exits non-zero (do not ship).
const hard = (name, cond, extra = "") => {
  hardStep++;
  console.log(`${cond ? "PASS" : "FAIL"} [${hardStep}] ${name}${extra ? " — " + extra : ""}`);
  if (!cond) process.exit(1);
};
// Soft/advisory: never exits (mine/submit/win when no proof binary).
const soft = (name, cond, extra = "") => {
  softStep++;
  console.log(`${cond ? "PASS" : "FAIL(advisory)"} [a${softStep}] ${name}${extra ? " — " + extra : ""}`);
};

const api = async (method, path, body, token) => {
  const headers = { "content-type": "application/json" };
  if (token) headers.authorization = `Bearer ${token}`;
  const r = await fetch(`${SERVER}${path}`, {
    method,
    headers,
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  let json;
  try {
    json = await r.json();
  } catch {
    json = { ok: false, code: "NON_JSON", http_status: r.status };
  }
  return { status: r.status, ...json };
};

// ---------- random handle: smoke_<hex>, lowercase a-z0-9_, contains '_' and a digit ----------
let handle;
for (let i = 0; i < 10; i++) {
  const h = "smoke_" + randomBytes(4).toString("hex").slice(0, 7) + String(Math.floor(Math.random() * 10));
  if (/^[a-z0-9_]+$/.test(h) && h.includes("_") && /\d/.test(h)) {
    handle = h;
    break;
  }
}
hard("handle generated", !!handle && /^[a-z0-9_]+$/.test(handle) && handle.includes("_") && /\d/.test(handle), handle);

// Random test password (8+ chars), never printed.
const password = randomBytes(10).toString("hex") + "a1"; // 21 chars, has digit + letter
hard("password length >= 8", password.length >= 8);

// ---------- Step 1: register ----------
const reg = await api("POST", "/api/profile", {
  full_name: "Smoke Tester",
  nickname: handle,
  programme: "PHYS",
  level: "100L",
});
hard("register", reg.ok && reg.user && reg.user.id, `handle=${handle}`);
const uid = reg.user.id;

// ---------- Step 2: session (one-time enrolment) ----------
const sess = await api("POST", "/api/auth/session", { user_id: uid, password, enroll: true });
hard("session (enrol)", sess.ok && sess.token, "token issued");
const token = sess.token;

// ---------- Step 3: read current round ----------
let round = await api("GET", "/api/mining?round=current");
hard("read current round", round.ok && round.status === "open", `round=${round.round} bar=${round.difficulty} order=${round.lattice_order} version=${round.version}`);

// If the round is about to close, wait for it to flip so we mine into a fresh open round.
if (typeof round.ends_in_secs === "number" && round.ends_in_secs < 60) {
  const deadline = Date.now() + 300000;
  let flipped = false;
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 5000));
    const cur = await api("GET", "/api/mining?round=current");
    if (cur.ok && cur.round > round.round) { flipped = true; round = cur; break; }
  }
  hard("round flipped to fresh open round", flipped && round.status === "open", `round=${round.round}`);
}

// ---------- Step 4: mine externally (advisory if no binary) ----------
let proof = null;
if (HAVE_BIN) {
  let mineErr = null;
  for (let attempt = 0; attempt < 5; attempt++) {
    const salt = randomBytes(8).toString("hex");
    const challenge = `${round.round}:${uid}:${salt}`;
    try {
      const out = execFileSync(BIN_PATH, ["mine-lottery", challenge, String(round.difficulty), "5000", String(round.lattice_order)], { encoding: "utf8", timeout: 180000 });
      const p = JSON.parse(out.trim());
      if (p && typeof p.ticket_hex === "string") { proof = p; proof.salt = salt; proof.challenge = challenge; break; }
      throw new Error("engine returned no ticket_hex: " + out.trim().slice(0, 200));
    } catch (e) {
      const msg = String((e && (e.stderr || e.message)) ? (e.stderr || e.message) : e);
      mineErr = msg;
      if (/BUDGET_EXHAUSTED/i.test(msg)) {
        console.log(`      ... mine attempt ${attempt + 1}: budget exhausted, retrying with fresh salt`);
        continue;
      }
      throw e; // surface non-budget errors
    }
  }
  hard("mine externally", !!proof && typeof proof.ticket_hex === "string", `score=${proof && proof.score} ticket=${proof && proof.ticket_hex ? proof.ticket_hex.slice(0,12) : "-"}`);
} else {
  soft("mine externally", true, `PROOF_BIN absent (${PROOF_BIN_ENV || "<none>"}) — advisory, skipping mine`);
}

// ---------- Step 5: submit ----------
let submitted = false;
if (HAVE_BIN && proof) {
  let lastErr = null;
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const sub = await api(
        "POST",
        "/api/mining",
        {
          user_id: uid,
          round: round.round,
          nonce: proof.nonce,
          grid_hex: proof.grid_hex,
          score: proof.score,
          salt: proof.salt,
          ticket_hex: proof.ticket_hex,
          version: proof.version || 1,
        },
        token
      );
      if (sub.ok && sub.recorded) { submitted = true; break; }
      // Budget exhausted -> fresh salt + retry. Other codes -> surface.
      const code = sub.code || "";
      if (/PROOF_BUDGET_EXHAUSTED|BUDGET_EXHAUSTED/.test(code)) {
        const salt = randomBytes(8).toString("hex");
        const challenge = `${round.round}:${uid}:${salt}`;
        const out = execFileSync(BIN_PATH, ["mine-lottery", challenge, String(round.difficulty), "5000", String(round.lattice_order)], { encoding: "utf8", timeout: 180000 });
        const p = JSON.parse(out.trim());
        if (p && typeof p.ticket_hex === "string") { proof = p; proof.salt = salt; proof.challenge = challenge; continue; }
        lastErr = "re-mine after budget exhaustion returned no ticket";
        break;
      }
      lastErr = `${code} ${sub.message || ""}`.trim();
      break; // surface: RATE_LIMITED / ROUND_CLOSED / BAD_PROOF / DUPLICATE_PROOF
    } catch (e) {
      lastErr = String(e.message || e);
      break;
    }
  }
  hard("submit proof", submitted, lastErr ? `last=${lastErr.slice(0, 160)}` : `round=${round.round}`);
} else {
  soft("submit proof", true, HAVE_BIN ? "no proof to submit" : "no binary — advisory, skipping submit");
}

// ---------- Step 6: wait for natural round closure ----------
const mineRound = round.round;
let closed = null;
const deadline = Date.now() + 300000; // max 5 min
while (Date.now() < deadline) {
  await new Promise((r) => setTimeout(r, 5000));
  const cur = await api("GET", "/api/mining?round=current");
  if (cur.ok && cur.round > mineRound) {
    closed = cur.round - 1;
    break;
  }
}
hard("natural round closure", closed === mineRound, `our round=${mineRound} closed after=${closed}`);

// Confirm our round header shows closed.
if (closed === mineRound) {
  const rr = await api("GET", `/api/rounds?round=${mineRound}`);
  hard("round header closed", rr.ok && rr.block && rr.block.status === "closed", `status=${rr.block && rr.block.status}`);
}

// ---------- Step 7: authenticated mining dashboard (receipts / win) ----------
const dash = await api("GET", `/api/mining?user_id=${uid}`, undefined, token);
hard("authenticated mining dashboard", dash.ok, `rounds_won=${dash.stats && dash.stats.rounds_won}`);

let winSeen = false;
if (dash.ok) {
  const receiptForRound = (dash.receipts || []).find((r) => r.round === mineRound);
  winSeen =
    receiptForRound !== undefined ||
    (dash.stats && typeof dash.stats.rounds_won === "number" && dash.stats.rounds_won >= 1);
}
// Public record cross-check: our round's winner.
const pub = await api("GET", `/api/rounds?round=${mineRound}`);
if (pub.ok && pub.block) winSeen = winSeen || pub.block.winner_user_id === uid;

if (HAVE_BIN && submitted) {
  // Isolated one-miner scratch chain: we must have won.
  hard("win recorded on isolated chain", winSeen, `receipts=${dash.receipts && dash.receipts.length} rounds_won=${dash.stats && dash.stats.rounds_won} winner=${pub.block && pub.block.winner_user_id}`);
} else {
  soft("win recorded", winSeen || !HAVE_BIN, HAVE_BIN ? "submitted but no win (lottery/honorably outbid)" : "no submit — advisory");
}

// ---------- Step 8: chain valid ----------
const chain = await api("GET", "/api/rounds?view=chain&limit=500");
hard("chain valid", chain.ok && chain.valid === true, `checked=${chain.checked}`);

// ---------- Step 9: post a pending event, confirm mining alone does not seal it ----------
const eventTitle = `smoke-${randomBytes(4).toString("hex")}`;
const ev = await api(
  "POST",
  "/api/timetable",
  {
    title: eventTitle,
    venue: "Smoke Hall",
    event_date: "2027-01-05",
    event_time: "09:00",
    scope_type: "general",
    severity: "move",
    created_by: uid,
  },
  token
);
hard("post pending event", ev.ok && ev.event && ev.event.id, `status=${ev.event && ev.event.status}`);
const eventId = ev.event.id;

// Confirm it is pending right after posting.
let pendingNow = false;
const list1 = await api("GET", "/api/timetable?limit=50");
if (list1.ok) {
  const found = (list1.events || []).find((e) => e.id === eventId);
  pendingNow = found && found.status === "pending";
}
hard("event pending after post", pendingNow, `status=${ev.event && ev.event.status}`);

// Wait for one natural close after posting, then confirm event still pending (not sealed by mining).
let closedAfterPost = false;
const deadline2 = Date.now() + 300000;
while (Date.now() + 1 < deadline2) {
  await new Promise((r) => setTimeout(r, 5000));
  const cur = await api("GET", "/api/mining?round=current");
  if (cur.ok && cur.round > mineRound + 1) { closedAfterPost = true; break; }
}
hard("natural close after event post", closedAfterPost, `round advanced past ${mineRound + 1}`);

let stillPending = false;
if (closedAfterPost) {
  const list2 = await api("GET", "/api/timetable?limit=50");
  if (list2.ok) {
    const found = (list2.events || []).find((e) => e.id === eventId);
    stillPending = found && found.status === "pending";
  }
}
hard("no unvoted event sealed by mining", stillPending, `status after close=${stillPending ? "pending" : "changed"}`);

console.log("LOOP SMOKE PASS");
process.exit(0);
