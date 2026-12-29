import { writable } from "svelte/store";

export type Profile = {
  id: string;
  nickname: string;
  programme?: string;
  level?: string;
  mining_balance?: string | number;
  [key: string]: any;
};

const PROFILE_KEY = "physi_profile";
const SESSION_KEY = "physi_session";

function loadProfile(): Profile | null {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    return raw ? (JSON.parse(raw) as Profile) : null;
  } catch {
    return null;
  }
}

function loadToken(): string {
  try {
    return localStorage.getItem(SESSION_KEY) || "";
  } catch {
    return "";
  }
}

export const profile = writable<Profile | null>(typeof localStorage !== "undefined" ? loadProfile() : null);
export const token = writable<string>(typeof localStorage !== "undefined" ? loadToken() : "");

export function readProfile(): Profile | null {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    return raw ? (JSON.parse(raw) as Profile) : null;
  } catch {
    return null;
  }
}

export function readToken(): string {
  try {
    return localStorage.getItem(SESSION_KEY) || "";
  } catch {
    return "";
  }
}

export function saveProfile(p: Profile | null) {
  try {
    if (p) localStorage.setItem(PROFILE_KEY, JSON.stringify(p));
    else localStorage.removeItem(PROFILE_KEY);
  } catch {}
  profile.set(p);
}

export function saveToken(t: string) {
  try {
    if (t) localStorage.setItem(SESSION_KEY, t);
    else localStorage.removeItem(SESSION_KEY);
  } catch {}
  token.set(t);
}

export function signOutLocal() {
  saveProfile(null);
  saveToken("");
}

export function initSessionSync() {
  window.addEventListener("storage", () => {
    profile.set(readProfile());
    token.set(readToken());
  });
}
