import { json } from "$lib/server/http";
import type { RequestEvent } from "@sveltejs/kit";
import { createUser, getInviteStats, getUser, getUserByNickname, walletRank } from "$lib/server/domains/users";
import { toErrorResponse } from "$lib/server/errors";
import { requireUuid } from "$lib/server/guard";


export async function GET({ request: req }: RequestEvent) {
  try {
    const u = new URL(req.url);
    const id = u.searchParams.get("id") ?? "";
    const userId = id ? requireUuid(id, "id") : null;
    const nickname = u.searchParams.get("nickname");
    const user = userId ? await getUser(userId) : nickname ? await getUserByNickname(nickname) : null;
    if (!user) return json({ ok: false, code: "NOT_FOUND", message: "Profile not found." }, { status: 404 });
    const rank = await walletRank(user.id);
    let invites = null;
    try {
      invites = await getInviteStats(user.id);
    } catch {
      invites = { invite_count: 0, rewarded_count: 0, earned: "0.00", invites: [] };
    }
    return json({ ok: true, user, rank: rank.rank, wallets: rank.total, invites });
  } catch (e) {
    return toErrorResponse(e);
  }
}

export async function POST({ request: req }: RequestEvent) {
  try {
    const body = await req.json();
    const user = await createUser(body);
    return json({ ok: true, user }, { status: 201 });
  } catch (e) {
    return toErrorResponse(e);
  }
}
