import { validateSession } from "./auth";

export class DomainError extends Error {
  code: string;
  status: number;
  constructor(code: string, message: string, status = 400) {
    super(message);
    this.name = "DomainError";
    this.code = code;
    this.status = status;
  }
}

export function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

export function errorResponse(e: unknown): Response {
  if (e instanceof DomainError) {
    return json({ ok: false, code: e.code, message: e.message }, e.status);
  }
  const msg = String((e as Error)?.message || e);
  if (msg === "DB_NOT_CONFIGURED") {
    return json({ ok: false, code: "DB_NOT_CONFIGURED", message: "DATABASE_URL is not set." }, 503);
  }
  console.error("[api]", msg.slice(0, 300));
  return json({ ok: false, code: "INTERNAL", message: "Something went wrong." }, 500);
}

export async function handle(fn: () => Promise<Response> | Response): Promise<Response> {
  try {
    return await fn();
  } catch (e) {
    return errorResponse(e);
  }
}

export async function readJson(req: Request): Promise<any> {
  try {
    return await req.json();
  } catch {
    return {};
  }
}

export function cap(s: unknown, max: number): string {
  return String(s ?? "").slice(0, max);
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(v: unknown): boolean {
  return UUID_RE.test(String(v ?? "").trim());
}

export function requireUuid(value: unknown, field: string): string {
  const v = String(value ?? "").trim();
  if (!isUuid(v)) throw new DomainError("BAD_INPUT", `${field} must be a UUID.`, 400);
  return v;
}

export function tokenOf(req: Request, body?: any): string {
  if (body?.token) return String(body.token);
  const h = req.headers.get("authorization") || "";
  return h.startsWith("Bearer ") ? h.slice(7) : "";
}

/** Session must belong to the wallet being acted as. */
export async function actor(req: Request, body: any, field: string): Promise<string> {
  const token = tokenOf(req, body);
  if (!token) throw new DomainError("NO_TOKEN", "Wallet session required.", 401);
  const { user_id } = await validateSession(token);
  const claimed = body?.[field];
  if (claimed && claimed !== user_id) {
    throw new DomainError("NOT_YOURS", "This session cannot act as that wallet.", 403);
  }
  return user_id;
}
