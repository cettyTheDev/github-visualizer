import type { BuilderProfile, LeaderboardEntry } from "./types";

const API_BASE = (import.meta.env.VITE_API_BASE || "").replace(/\/$/, "");

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers || {}),
    },
    ...init,
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.detail || `Request failed: ${response.status}`);
  }
  return response.json() as Promise<T>;
}

export function getProfile(username: string): Promise<BuilderProfile> {
  return request<BuilderProfile>(`/api/profile/${encodeURIComponent(username)}`);
}

export async function recordRender(username: string, variant = "builder-mech"): Promise<void> {
  await request("/api/render-event", {
    method: "POST",
    body: JSON.stringify({ username, variant }),
  });
}

export async function getLeaderboard(): Promise<LeaderboardEntry[]> {
  const data = await request<{ entries: LeaderboardEntry[] }>("/api/leaderboard?limit=12");
  return data.entries;
}
