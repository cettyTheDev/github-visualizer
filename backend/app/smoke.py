from __future__ import annotations

import asyncio

from .config import settings
from .github_adapter import CachedProvider, MockGitHubProvider
from .storage import Store


async def main() -> None:
    provider = CachedProvider(Store(settings.database_path), MockGitHubProvider())
    profile = await provider.get_profile("octocat", refresh=True)
    print(profile.model_dump_json())


if __name__ == "__main__":
    asyncio.run(main())

