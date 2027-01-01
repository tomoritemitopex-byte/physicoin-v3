import { json } from "$lib/server/http";
import type { RequestEvent } from "@sveltejs/kit";
import { anySession } from "$lib/server/guard";


// Outgoing notifications. Delivers to Telegram only when the server is
// configured for it; otherwise says so honestly instead of pretending.
// Requires a live session (any wallet) so strangers can't spam the channel.
export async function POST({ request: req }: RequestEvent) {
  try {
    await anySession(req);
    const body = await req.json().catch(() => ({} as any));
    const event = body.event;
    if (!event?.title) {
      return json({ ok: false, code: "MISSING_FIELDS", message: "event.title is required." }, { status: 400 });
    }
    const token = process.env.TELEGRAM_BOT_TOKEN;
    const chat = process.env.TELEGRAM_CHAT_ID;
    if (!token || !chat) {
      return json({ ok: true, delivered: false, reason: "NO_CHANNEL" });
    }
    const text = `✅ ${event.title} @ ${event.venue} (${event.event_date} ${event.event_time})`;
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 8000);
    try {
      const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ chat_id: chat, text }),
        signal: ctl.signal,
      });
      return json({ ok: r.ok, delivered: r.ok });
    } finally {
      clearTimeout(t);
    }
  } catch {
    return json({ ok: false, code: "INTERNAL", message: "Something went wrong." }, { status: 500 });
  }
}
