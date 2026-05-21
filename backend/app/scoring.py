from __future__ import annotations

from .models import ContributionDay


def clamp(value: int, low: int, high: int) -> int:
    return max(low, min(high, value))


def contribution_level(count: int) -> int:
    if count <= 0:
        return 0
    if count <= 2:
        return 1
    if count <= 5:
        return 2
    if count <= 10:
        return 3
    return 4


def streaks(calendar: list[ContributionDay]) -> tuple[int, int]:
    longest = 0
    current = 0
    run = 0
    for day in calendar:
        if day.count > 0:
            run += 1
            longest = max(longest, run)
        else:
            run = 0
    for day in reversed(calendar):
        if day.count > 0:
            current += 1
        else:
            break
    return current, longest


def rank_for_score(score: int) -> str:
    if score >= 900:
        return "S"
    if score >= 780:
        return "A+"
    if score >= 660:
        return "A"
    if score >= 520:
        return "B"
    if score >= 360:
        return "C"
    return "D"


def builder_score(
    *,
    total_contributions: int,
    active_days: int,
    longest_streak: int,
    public_repos: int,
    total_stars: int,
    followers: int,
) -> int:
    contribution_score = min(total_contributions, 2400) / 2400 * 430
    consistency_score = min(active_days, 280) / 280 * 220
    streak_score = min(longest_streak, 120) / 120 * 150
    repo_score = min(public_repos, 80) / 80 * 90
    social_score = min(total_stars + followers, 1200) / 1200 * 110
    return clamp(round(contribution_score + consistency_score + streak_score + repo_score + social_score), 1, 1000)

