from __future__ import annotations

import hashlib

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from .config import settings
from .github_adapter import CachedProvider, GitHubGraphQLProvider, MockGitHubProvider, normalize_username
from .models import BuilderProfile, LeaderboardEntry, RenderEventIn, RenderEventOut
from .scoring import rank_for_score
from .storage import Store


store = Store(settings.database_path)
raw_provider = GitHubGraphQLProvider() if settings.data_source == "github" else MockGitHubProvider()
provider = CachedProvider(store, raw_provider)

MOCK_LEADERBOARD_USERS = [
    "neon-compiler",
    "orbit-systems",
    "bytepilot",
    "stack-forger",
    "kernel-rider",
    "reactor-labs",
    "commit-sentinel",
    "vector-smith",
    "api-runner",
    "cloud-mender",
    "syntax-warden",
]

MOCK_SHOWCASE_SCORES = {
    "neon-compiler": 948,
    "orbit-systems": 884,
    "syntax-warden": 812,
    "bytepilot": 736,
    "stack-forger": 682,
    "kernel-rider": 616,
    "reactor-labs": 548,
    "commit-sentinel": 474,
    "vector-smith": 418,
    "api-runner": 332,
    "cloud-mender": 286,
}

app = FastAPI(title="GitHub Visualizer API", version="0.1.1")

app.add_middleware(
    CORSMiddleware,
    allow_origins=list(settings.cors_origins),
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)


@app.get("/api/health")
async def health():
    return {
        "ok": True,
        "env": settings.app_env,
        "data_source": settings.data_source,
    }


@app.get("/api/profile/{username}")
async def profile(username: str, refresh: bool = Query(False)):
    try:
        user_profile = await provider.get_profile(username, refresh=refresh)
        if settings.data_source == "mock":
            return mock_showcase_profile(user_profile)
        return user_profile
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc


@app.post("/api/render-event", response_model=RenderEventOut)
async def render_event(event: RenderEventIn):
    try:
        username = normalize_username(event.username)
        user_profile = await provider.get_profile(username)
        if settings.data_source == "mock":
            user_profile = mock_showcase_profile(user_profile)
        entry = store.record_render(user_profile, event.variant)
        return RenderEventOut(ok=True, entry=entry)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc


@app.get("/api/leaderboard")
async def leaderboard(limit: int = Query(20, ge=1, le=100)):
    entries = store.leaderboard(limit=limit)
    if settings.data_source == "mock":
        entries = await with_mock_leaderboard_entries(entries, limit)
    return {"entries": entries}


async def with_mock_leaderboard_entries(existing: list[LeaderboardEntry], limit: int) -> list[LeaderboardEntry]:
    showcase_names = {username.lower() for username in MOCK_LEADERBOARD_USERS}
    normalized_existing: list[LeaderboardEntry] = []
    for entry in existing:
        if entry.username.lower() in showcase_names:
            showcase_score = mock_showcase_score(entry.username, entry.score)
            normalized_existing.append(
                entry.model_copy(update={"score": showcase_score, "rank": rank_for_score(showcase_score)})
            )
        else:
            normalized_existing.append(entry)

    existing_names = {entry.username.lower() for entry in normalized_existing}
    sample_entries: list[LeaderboardEntry] = []
    for username in MOCK_LEADERBOARD_USERS:
        if len(normalized_existing) + len(sample_entries) >= limit:
            break
        normalized = username.lower()
        if normalized in existing_names:
            continue
        profile = await provider.get_profile(normalized)
        render_seed = int(hashlib.sha256(normalized.encode()).hexdigest()[:4], 16)
        showcase_score = mock_showcase_score(normalized, profile.score)
        sample_entries.append(
            LeaderboardEntry(
                username=profile.username,
                display_name=profile.display_name,
                avatar_url=profile.avatar_url,
                score=showcase_score,
                rank=rank_for_score(showcase_score),
                total_contributions=profile.total_contributions,
                longest_streak=profile.longest_streak,
                renders=8 + render_seed % 48,
                last_rendered_at=profile.fetched_at,
            )
        )

    ranked = sorted(
        [*normalized_existing, *sample_entries],
        key=lambda entry: (entry.score, entry.total_contributions, entry.renders),
        reverse=True,
    )
    return ranked[:limit]


def mock_showcase_score(username: str, base_score: int) -> int:
    explicit_score = MOCK_SHOWCASE_SCORES.get(username.lower())
    if explicit_score is not None:
        return explicit_score
    render_seed = int(hashlib.sha256(username.lower().encode()).hexdigest()[:4], 16)
    return min(980, max(base_score, 480 + (render_seed * 7) % 430))


def mock_showcase_profile(profile: BuilderProfile) -> BuilderProfile:
    if profile.username.lower() not in MOCK_SHOWCASE_SCORES:
        return profile
    showcase_score = mock_showcase_score(profile.username, profile.score)
    return profile.model_copy(update={"score": showcase_score, "rank": rank_for_score(showcase_score)})
