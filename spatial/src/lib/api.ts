export class ApiError extends Error {
  code: string;
  status: number;
  data: any;
  constructor(message: string, code = "", status = 0, data: any = null) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
    this.data = data;
  }
}

export async function api<T = any>(path: string, init: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = { ...(init.headers as Record<string, string> | undefined) };
  if (init.body && !headers["content-type"]) headers["content-type"] = "application/json";
  let res: Response;
  try {
    res = await fetch(path, { cache: "no-store", ...init, headers });
  } catch {
    throw new ApiError("Network hiccup — try again.", "NETWORK", 0);
  }
  const j = await res.json().catch(() => ({}));
  if (!res.ok || j?.ok === false) {
    throw new ApiError(String(j?.message || "Request failed."), String(j?.code || ""), res.status, j);
  }
  return j as T;
}

export type EventRow = {
  id: string;
  title: string;
  venue: string;
  event_date: string;
  event_time: string;
  status: string;
  severity?: string | null;
  scope_type?: string;
  scope_value?: string | null;
  block_round?: number | null;
  created_at?: string;
  required_points?: string | number;
  [key: string]: any;
};

export type Tally = { yes: number; no: number; required: number; status?: string; [key: string]: any };

export const getStats = () => api<any>("/api/stats");
export const getEvents = async (opts: { status?: string; limit?: number } = {}): Promise<EventRow[]> => {
  const q = new URLSearchParams();
  if (opts.status) q.set("status", opts.status);
  q.set("limit", String(opts.limit ?? 60));
  const j = await api<any>(`/api/timetable?${q.toString()}`);
  return (j.events || []) as EventRow[];
};
export const postTimetable = (payload: Record<string, any>, token: string) =>
  api<any>("/api/timetable", {
    method: "POST",
    headers: token ? { authorization: `Bearer ${token}` } : {},
    body: JSON.stringify(payload),
  });

export const getTally = (event_id: string) => api<Tally>(`/api/verify?event_id=${encodeURIComponent(event_id)}`);
export const castVote = (body: { event_id: string; verifier_id: string; vote: "YES" | "NO" }, token: string) =>
  api<any>("/api/verify", {
    method: "POST",
    headers: token ? { authorization: `Bearer ${token}` } : {},
    body: JSON.stringify(body),
  });

export const getCurrentRound = () => api<any>("/api/mining?round=current");
export const getMiningDashboard = (user_id: string, token: string) =>
  api<any>(`/api/mining?user_id=${encodeURIComponent(user_id)}`, {
    headers: token ? { authorization: `Bearer ${token}` } : {},
  });
export const mine = (user_id: string, token: string) =>
  api<any>("/api/mining", {
    method: "POST",
    headers: { authorization: `Bearer ${token}` },
    body: JSON.stringify({ user_id }),
  });

export const getRounds = async (limit = 30): Promise<any[]> => {
  const j = await api<any>(`/api/rounds?limit=${limit}`);
  return (j.rounds || []) as any[];
};
export const getRound = (n: number) => api<any>(`/api/rounds?round=${n}`);
export const getLeaders = async (limit = 5): Promise<any[]> => {
  const j = await api<any>(`/api/rounds?view=leaders&limit=${limit}`);
  return (j.leaders || []) as any[];
};
export const getRecentWins = async (limit = 12): Promise<any[]> => {
  const j = await api<any>(`/api/rounds?view=wins&limit=${limit}`);
  return (j.wins || []) as any[];
};
export const verifyChain = (limit = 200) => api<any>(`/api/rounds?view=chain&limit=${limit}`);
export const getSchedule = () => api<any>("/api/schedule");

export const getProfileById = (id: string) => api<any>(`/api/profile?id=${encodeURIComponent(id)}`);
export const getProfileByNickname = (nickname: string) =>
  api<any>(`/api/profile?nickname=${encodeURIComponent(nickname.trim().toLowerCase())}`);
export const createProfile = (body: Record<string, any>) =>
  api<any>("/api/profile", { method: "POST", body: JSON.stringify(body) });
export const createSession = (body: Record<string, any>) =>
  api<any>("/api/auth/session", { method: "POST", body: JSON.stringify(body) });

export const getFaucet = (user_id: string) => api<any>(`/api/faucet?user_id=${encodeURIComponent(user_id)}`);
export const getWalletHistory = (user_id: string, token: string) =>
  api<any>(`/api/wallet/send?user_id=${encodeURIComponent(user_id)}`, {
    headers: token ? { authorization: `Bearer ${token}` } : {},
  });
export const sendCoins = (body: { from_user_id: string; to_user_id: string; amount: number }, token: string) =>
  api<any>("/api/wallet/send", {
    method: "POST",
    headers: { authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });

export const getMessages = (user_id: string, peer: string, token: string) =>
  api<any>(`/api/dm?user_id=${encodeURIComponent(user_id)}&with=${encodeURIComponent(peer)}`, {
    headers: { authorization: `Bearer ${token}` },
  });
export const postMessage = (body: { from_user_id: string; to: string; body: string }, token: string) =>
  api<any>("/api/dm", {
    method: "POST",
    headers: { authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });

export const getAliases = async (): Promise<any[]> => {
  const j = await api<any>("/api/halls/alias?status=pending");
  return (j.proposals || []) as any[];
};
export const voteAlias = (body: Record<string, any>, token: string) =>
  api<any>("/api/halls/alias", {
    method: "POST",
    headers: { authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
export const getHeat = () => api<any>("/api/halls/heat");

export const getEstate = () => api<any>("/api/estate");
