from __future__ import annotations

import hashlib
import random
from datetime import date, datetime, timedelta, timezone

import httpx

from .config import settings
from .models import BuilderProfile, ContributionDay, LanguageShare
from .scoring import builder_score, contribution_level, rank_for_score, streaks
from .storage import Store, utc_now


LANGUAGES = [
    ("TypeScript", "#3178c6"),
    ("Python", "#3776ab"),
    ("Rust", "#dea584"),
    ("Go", "#00add8"),
    ("Solidity", "#627eea"),
    ("CSS", "#663399"),
]


class ProfileProvider:
    source: str | None = None

    async def get_profile(self, username: str, refresh: bool = False) -> BuilderProfile:
        raise NotImplementedError


class CachedProvider(ProfileProvider):
    def __init__(self, store: Store, provider: ProfileProvider):
        self.store = store
        self.provider = provider

    async def get_profile(self, username: str, refresh: bool = False) -> BuilderProfile:
        normalized = normalize_username(username)
        if not refresh:
            cached = self.store.get_cached_profile(normalized)
            expected_source = getattr(self.provider, "source", None)
            if cached and (expected_source is None or cached.source == expected_source):
                return cached
        profile = await self.provider.get_profile(normalized, refresh=refresh)
        self.store.save_profile(profile)
        return profile


class MockGitHubProvider(ProfileProvider):
    source = "mock"

    async def get_profile(self, username: str, refresh: bool = False) -> BuilderProfile:
        normalized = normalize_username(username)
        seed = stable_seed(normalized)
        rng = random.Random(seed)
        today = date.today()
        calendar: list[ContributionDay] = []
        baseline = rng.randint(1, 6)
        burstiness = rng.random() * 0.55 + 0.2

        for offset in range(364, -1, -1):
            day = today - timedelta(days=offset)
            weekday_bias = 0.25 if day.weekday() >= 5 else 1.0
            seasonal = 0.55 + 0.45 * ((offset % 41) / 40)
            active = rng.random() < min(0.88, burstiness * weekday_bias + 0.2)
            count = 0
            if active:
                count = max(1, round(rng.expovariate(1 / baseline) * seasonal))
            calendar.append(
                ContributionDay(
                    date=day.isoformat(),
                    count=count,
                    level=contribution_level(count),
                )
            )

        total = sum(day.count for day in calendar)
        active_days = sum(1 for day in calendar if day.count > 0)
        current, longest = streaks(calendar)
        public_repos = rng.randint(4, 72)
        total_stars = rng.randint(0, 700)
        followers = rng.randint(8, 1800)
        score = builder_score(
            total_contributions=total,
            active_days=active_days,
            longest_streak=longest,
            public_repos=public_repos,
            total_stars=total_stars,
            followers=followers,
        )

        languages = language_mix(rng)
        display_name = normalized.replace("-", " ").replace("_", " ").title()
        return BuilderProfile(
            username=normalized,
            display_name=display_name,
            avatar_url=f"https://api.dicebear.com/9.x/shapes/svg?seed={normalized}",
            html_url=f"https://github.com/{normalized}",
            total_contributions=total,
            current_streak=current,
            longest_streak=longest,
            active_days=active_days,
            public_repos=public_repos,
            total_stars=total_stars,
            followers=followers,
            calendar=calendar,
            languages=languages,
            score=score,
            rank=rank_for_score(score),
            city_seed=hashlib.sha256(normalized.encode()).hexdigest()[:16],
            source="mock",
            fetched_at=utc_now(),
        )


class GitHubGraphQLProvider(ProfileProvider):
    source = "github"
    endpoint = "https://api.github.com/graphql"

    async def get_profile(self, username: str, refresh: bool = False) -> BuilderProfile:
        if not settings.github_token:
            raise RuntimeError("GITHUB_TOKEN is required when DATA_SOURCE=github")
        normalized = normalize_username(username)
        query = """
        query BuilderProfile($login: String!) {
          user(login: $login) {
            login
            name
            avatarUrl
            url
            followers { totalCount }
            repositories(first: 100, ownerAffiliations: OWNER, isFork: false) {
              totalCount
              nodes {
                stargazerCount
                primaryLanguage { name color }
              }
            }
            contributionsCollection {
              contributionCalendar {
                totalContributions
                weeks {
                  contributionDays {
                    date
                    contributionCount
                    contributionLevel
                  }
                }
              }
            }
          }
        }
        """
        headers = {"Authorization": f"Bearer {settings.github_token}"}
        try:
            async with httpx.AsyncClient(timeout=15) as client:
                resp = await client.post(
                    self.endpoint,
                    json={"query": query, "variables": {"login": normalized}},
                    headers=headers,
                )
                resp.raise_for_status()
                payload = resp.json()
        except httpx.HTTPStatusError as exc:
            status = exc.response.status_code
            raise RuntimeError(f"GitHub API returned HTTP {status}") from exc
        except httpx.HTTPError as exc:
            raise RuntimeError("GitHub API request failed") from exc
        except ValueError as exc:
            raise RuntimeError("GitHub API returned invalid JSON") from exc
        if payload.get("errors"):
            raise RuntimeError(payload["errors"][0].get("message", "GitHub GraphQL error"))
        user = payload["data"]["user"]
        if not user:
            raise RuntimeError("GitHub user not found")

        days = [
            day
            for week in user["contributionsCollection"]["contributionCalendar"]["weeks"]
            for day in week["contributionDays"]
        ]
        calendar = [
            ContributionDay(
                date=day["date"],
                count=int(day["contributionCount"]),
                level=github_level(day["contributionLevel"]),
            )
            for day in days[-365:]
        ]
        current, longest = streaks(calendar)
        active_days = sum(1 for day in calendar if day.count > 0)
        repos = user["repositories"]
        repo_nodes = repos["nodes"] or []
        total_stars = sum(int(repo["stargazerCount"] or 0) for repo in repo_nodes)
        languages = languages_from_repos(repo_nodes)
        total = int(user["contributionsCollection"]["contributionCalendar"]["totalContributions"])
        followers = int(user["followers"]["totalCount"])
        public_repos = int(repos["totalCount"])
        score = builder_score(
            total_contributions=total,
            active_days=active_days,
            longest_streak=longest,
            public_repos=public_repos,
            total_stars=total_stars,
            followers=followers,
        )
        return BuilderProfile(
            username=user["login"],
            display_name=user.get("name") or user["login"],
            avatar_url=user["avatarUrl"],
            html_url=user["url"],
            total_contributions=total,
            current_streak=current,
            longest_streak=longest,
            active_days=active_days,
            public_repos=public_repos,
            total_stars=total_stars,
            followers=followers,
            calendar=calendar,
            languages=languages,
            score=score,
            rank=rank_for_score(score),
            city_seed=hashlib.sha256(user["login"].lower().encode()).hexdigest()[:16],
            source="github",
            fetched_at=datetime.now(timezone.utc).isoformat(),
        )


def normalize_username(username: str) -> str:
    value = username.strip().lstrip("@")
    if not value or len(value) > 39:
        raise ValueError("Invalid GitHub username")
    allowed = set("abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-")
    if any(ch not in allowed for ch in value):
        raise ValueError("Invalid GitHub username")
    if value.startswith("-") or value.endswith("-") or "--" in value:
        raise ValueError("Invalid GitHub username")
    return value


def stable_seed(value: str) -> int:
    return int(hashlib.sha256(value.lower().encode()).hexdigest()[:12], 16)


def language_mix(rng: random.Random) -> list[LanguageShare]:
    choices = rng.sample(LANGUAGES, k=3)
    weights = [rng.random() + 0.2 for _ in choices]
    total = sum(weights)
    return [
        LanguageShare(name=name, color=color, share=round(weight / total, 3))
        for (name, color), weight in zip(choices, weights)
    ]


def github_level(level: str) -> int:
    return {
        "NONE": 0,
        "FIRST_QUARTILE": 1,
        "SECOND_QUARTILE": 2,
        "THIRD_QUARTILE": 3,
        "FOURTH_QUARTILE": 4,
    }.get(level, 0)


def languages_from_repos(repos: list[dict]) -> list[LanguageShare]:
    counts: dict[tuple[str, str], int] = {}
    for repo in repos:
        lang = repo.get("primaryLanguage")
        if not lang:
            continue
        key = (lang.get("name") or "Other", lang.get("color") or "#8b949e")
        counts[key] = counts.get(key, 0) + 1
    if not counts:
        return [LanguageShare(name="Code", color="#8b949e", share=1)]
    total = sum(counts.values())
    ranked = sorted(counts.items(), key=lambda item: item[1], reverse=True)[:4]
    return [
        LanguageShare(name=name, color=color, share=round(count / total, 3))
        for (name, color), count in ranked
    ]
