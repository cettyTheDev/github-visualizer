from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field


class ContributionDay(BaseModel):
    date: str
    count: int = Field(ge=0)
    level: int = Field(ge=0, le=4)


class LanguageShare(BaseModel):
    name: str
    color: str
    share: float = Field(ge=0, le=1)


class BuilderProfile(BaseModel):
    username: str
    display_name: str
    avatar_url: str
    html_url: str
    total_contributions: int
    current_streak: int
    longest_streak: int
    active_days: int
    public_repos: int
    total_stars: int
    followers: int
    calendar: list[ContributionDay]
    languages: list[LanguageShare]
    score: int
    rank: str
    city_seed: str
    source: Literal["mock", "github"]
    fetched_at: str


class LeaderboardEntry(BaseModel):
    username: str
    display_name: str
    avatar_url: str
    score: int
    rank: str
    total_contributions: int
    longest_streak: int
    renders: int
    last_rendered_at: str


class RenderEventIn(BaseModel):
    username: str
    variant: str = "city-card"


class RenderEventOut(BaseModel):
    ok: bool
    entry: LeaderboardEntry | None = None

