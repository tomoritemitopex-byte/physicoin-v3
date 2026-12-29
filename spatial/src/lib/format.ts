export function shortHex(h: string | null | undefined, head = 6, tail = 4): string {
  if (!h) return "—";
  if (h === "GENESIS") return "genesis";
  const s = String(h).toLowerCase();
  if (s.length <= head + tail + 1) return s;
  return `${s.slice(0, head)}…${s.slice(-tail)}`;
}

export function clock(t: string | null | undefined): string {
  const s = String(t || "").slice(0, 5);
  if (!/^\d\d:\d\d$/.test(s)) return "";
  const h = Number(s.slice(0, 2));
  const m = s.slice(3);
  return `${h % 12 === 0 ? 12 : h % 12}:${m}${h < 12 ? "am" : "pm"}`;
}

export function prettyDay(raw: string | null | undefined): string {
  if (!raw) return "";
  const d = new Date(`${String(raw).slice(0, 10)}T12:00:00`);
  if (Number.isNaN(d.getTime())) return String(raw).slice(0, 10);
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" }).format(d);
}

export function lagosToday(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(new Date());
}

export function relTime(iso: string | Date | null | undefined): string {
  if (!iso) return "";
  const t = iso instanceof Date ? iso.getTime() : Date.parse(String(iso));
  if (Number.isNaN(t)) return "";
  const mins = Math.round((Date.now() - t) / 60000);
  if (mins < 1) return "now";
  if (mins < 60) return `${mins}m`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  return `${Math.round(hrs / 24)}d`;
}

export function timeLeft(s: number): string {
  const m = Math.floor(Math.max(0, s) / 60);
  const sec = String(Math.max(0, s) % 60).padStart(2, "0");
  return `${m}:${sec}`;
}

export function maxScoreForOrder(n: number): number {
  return 4 * n * (n - 1) + n * n - 1;
}
export function barCap(order: number): number {
  return Math.max(8, Math.floor(maxScoreForOrder(order) / 6));
}

export function handleProblem(h: string): string | null {
  if (!h) return "Pick a handle.";
  if (h.length < 3) return "At least 3 characters.";
  if (h.length > 24) return "Keep it under 24 characters.";
  if (!/^[a-z0-9_]+$/.test(h)) return "Lowercase letters, numbers and _ only.";
  if (!h.includes("_")) return "Include an underscore — e.g. sam_07.";
  if (!/[0-9]/.test(h)) return "Include a digit — e.g. sam_07.";
  return null;
}

export function explainCode(code: string, status: number, fallback: string): string {
  if (code === "NO_TOKEN" || status === 401) return "Unlock your wallet on Profile first.";
  if (code === "NOT_ENFORCED" || status === 403 || code === "FORBIDDEN" || code === "NOT_YOURS") return "This session can't act as that wallet.";
  if (code === "SELF_VOUCH") return "That's your own post — let a classmate confirm it.";
  if (code === "UNKNOWN_EVENT") return "That change just closed.";
  if (code === "RATE_LIMITED") return "25/25 used this round.";
  if (code === "ROUND_CLOSED") return "Round closed — tap again for the fresh one.";
  if (code === "PROOF_BUDGET_EXHAUSTED" || code === "BAD_PROOF" || code === "TOO_WEAK") return "No strong ticket — tap again.";
  if (code === "NOT_ENROLLED") return "Set a password below first.";
  return fallback;
}
