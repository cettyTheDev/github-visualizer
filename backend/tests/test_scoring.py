from __future__ import annotations

import unittest

from app.github_adapter import normalize_username
from app.models import ContributionDay
from app.scoring import builder_score, contribution_level, rank_for_score, streaks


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


if __name__ == "__main__":
    unittest.main()
