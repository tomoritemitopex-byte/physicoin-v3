// Response helpers for the SvelteKit API routes. Same JSON envelope and
// status behaviour as the old physicoin-v3 routes.
export function json(data: unknown, init?: ResponseInit): Response {
  const headers = new Headers(init?.headers);
  if (!headers.has("content-type")) headers.set("content-type", "application/json; charset=utf-8");
  return new Response(JSON.stringify(data), { ...init, headers });
}
