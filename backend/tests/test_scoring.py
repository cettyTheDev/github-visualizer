from __future__ import annotations

import asyncio
import tempfile
import unittest
from pathlib import Path

from app.github_adapter import CachedProvider, ProfileProvider, normalize_username
from app.models import BuilderProfile, ContributionDay
from app.scoring import builder_score, contribution_level, rank_for_score, streaks
from app.storage import Store


class ScoringTest(unittest.TestCase):
    def test_contribution_levels(self) -> None:
        self.assertEqual(contribution_level(0), 0)
        self.assertEqual(contribution_level(1), 1)
        self.assertEqual(contribution_level(4), 2)
        self.assertEqual(contribution_level(8), 3)
        self.assertEqual(contribution_level(20), 4)

    def test_streaks(self) -> None:
        calendar = [
            ContributionDay(date="2026-01-01", count=1, level=1),
            ContributionDay(date="2026-01-02", count=2, level=1),
            ContributionDay(date="2026-01-03", count=0, level=0),
            ContributionDay(date="2026-01-04", count=3, level=2),
        ]
        self.assertEqual(streaks(calendar), (1, 2))

    def test_score_and_rank_are_bounded(self) -> None:
        score = builder_score(
            total_contributions=10_000,
            active_days=365,
            longest_streak=300,
            public_repos=200,
            total_stars=10_000,
            followers=10_000,
        )
        self.assertEqual(score, 1000)
        self.assertEqual(rank_for_score(score), "S")

    def test_username_normalization(self) -> None:
        self.assertEqual(normalize_username("@octocat"), "octocat")
        with self.assertRaises(ValueError):
            normalize_username("bad/user")
        with self.assertRaises(ValueError):
            normalize_username("-bad")
        with self.assertRaises(ValueError):
            normalize_username("bad-")
        with self.assertRaises(ValueError):
            normalize_username("bad--name")

    def test_cache_ignores_profiles_from_other_source(self) -> None:
        with tempfile.TemporaryDirectory() as temp_dir:
            store = Store(Path(temp_dir) / "app.db")
            store.save_profile(make_profile("octocat", "mock"))
            provider = CachedProvider(store, StaticGitHubProvider())

            profile = asyncio.run(provider.get_profile("octocat"))

        self.assertEqual(profile.source, "github")

class StaticGitHubProvider(ProfileProvider):
    source = "github"

    async def get_profile(self, username: str, refresh: bool = False) -> BuilderProfile:
        return make_profile(username, "github")


def make_profile(username: str, source: str) -> BuilderProfile:
    return BuilderProfile(
        username=username,
        display_name=username,
        avatar_url=f"https://example.com/{username}.png",
        html_url=f"https://github.com/{username}",
        total_contributions=1,
        current_streak=1,
        longest_streak=1,
        active_days=1,
        public_repos=1,
        total_stars=0,
        followers=0,
        calendar=[ContributionDay(date="2026-01-01", count=1, level=1)],
        languages=[],
        score=1,
        rank="D",
        city_seed="seed",
        source=source,
        fetched_at="2026-01-01T00:00:00+00:00",
    )


if __name__ == "__main__":
    unittest.main()
