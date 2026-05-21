from __future__ import annotations

import json
import sqlite3
from datetime import datetime, timezone
from pathlib import Path

from .models import BuilderProfile, LeaderboardEntry


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


class Store:
    def __init__(self, db_path: Path):
        self.db_path = db_path
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._init_db()

    def connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self.db_path)
        conn.row_factory = sqlite3.Row
        return conn

    def _init_db(self) -> None:
        with self.connect() as conn:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS profile_cache (
                    username TEXT PRIMARY KEY,
                    payload_json TEXT NOT NULL,
                    fetched_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS leaderboard (
                    username TEXT PRIMARY KEY,
                    display_name TEXT NOT NULL,
                    avatar_url TEXT NOT NULL,
                    score INTEGER NOT NULL,
                    rank TEXT NOT NULL,
                    total_contributions INTEGER NOT NULL,
                    longest_streak INTEGER NOT NULL,
                    renders INTEGER NOT NULL DEFAULT 0,
                    last_rendered_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS render_events (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    username TEXT NOT NULL,
                    variant TEXT NOT NULL,
                    created_at TEXT NOT NULL
                );
                """
            )

    def get_cached_profile(self, username: str) -> BuilderProfile | None:
        with self.connect() as conn:
            row = conn.execute(
                "SELECT payload_json FROM profile_cache WHERE username = ?",
                (username.lower(),),
            ).fetchone()
        if not row:
            return None
        return BuilderProfile.model_validate_json(row["payload_json"])

    def save_profile(self, profile: BuilderProfile) -> None:
        with self.connect() as conn:
            conn.execute(
                """
                INSERT INTO profile_cache (username, payload_json, fetched_at)
                VALUES (?, ?, ?)
                ON CONFLICT(username) DO UPDATE SET
                    payload_json = excluded.payload_json,
                    fetched_at = excluded.fetched_at
                """,
                (
                    profile.username.lower(),
                    profile.model_dump_json(),
                    profile.fetched_at,
                ),
            )

    def record_render(self, profile: BuilderProfile, variant: str) -> LeaderboardEntry:
        now = utc_now()
        with self.connect() as conn:
            conn.execute(
                "INSERT INTO render_events (username, variant, created_at) VALUES (?, ?, ?)",
                (profile.username.lower(), variant, now),
            )
            conn.execute(
                """
                INSERT INTO leaderboard (
                    username, display_name, avatar_url, score, rank,
                    total_contributions, longest_streak, renders, last_rendered_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)
                ON CONFLICT(username) DO UPDATE SET
                    display_name = excluded.display_name,
                    avatar_url = excluded.avatar_url,
                    score = excluded.score,
                    rank = excluded.rank,
                    total_contributions = excluded.total_contributions,
                    longest_streak = excluded.longest_streak,
                    renders = leaderboard.renders + 1,
                    last_rendered_at = excluded.last_rendered_at
                """,
                (
                    profile.username.lower(),
                    profile.display_name,
                    profile.avatar_url,
                    profile.score,
                    profile.rank,
                    profile.total_contributions,
                    profile.longest_streak,
                    now,
                ),
            )
            row = conn.execute(
                "SELECT * FROM leaderboard WHERE username = ?",
                (profile.username.lower(),),
            ).fetchone()
        return self._entry_from_row(row)

    def leaderboard(self, limit: int = 20) -> list[LeaderboardEntry]:
        limit = max(1, min(100, limit))
        with self.connect() as conn:
            rows = conn.execute(
                """
                SELECT * FROM leaderboard
                ORDER BY score DESC, total_contributions DESC, renders DESC
                LIMIT ?
                """,
                (limit,),
            ).fetchall()
        return [self._entry_from_row(row) for row in rows]

    @staticmethod
    def _entry_from_row(row: sqlite3.Row) -> LeaderboardEntry:
        return LeaderboardEntry(
            username=row["username"],
            display_name=row["display_name"],
            avatar_url=row["avatar_url"],
            score=int(row["score"]),
            rank=row["rank"],
            total_contributions=int(row["total_contributions"]),
            longest_streak=int(row["longest_streak"]),
            renders=int(row["renders"]),
            last_rendered_at=row["last_rendered_at"],
        )

