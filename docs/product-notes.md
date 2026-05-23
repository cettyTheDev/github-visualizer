# Product Notes

## Current Direction

Use Git City and Gitbank as market references, but avoid copying the city format.

- Git City reference: GitHub activity becomes a city/building users can claim, customize, and share.
- Gitbank reference: GitHub identity can map to Web3/builder identity.
- Our direction: GitHub activity becomes a generative Builder Mech avatar.

## MVP

- Input GitHub username.
- Generate a builder mech card and pilot passport.
- Store render events for leaderboard momentum.
- Export PNG for X/TG sharing.

## Deployment Workflow

- GitHub is the source of truth for frontend and backend code.
- Vercel builds the frontend from the `web/` directory.
- The API remains a separately hosted service and is configured through `VITE_API_BASE`.

## Differentiation Slots

These are intentionally not baked into the first implementation:

- Mech classes by language or ecosystem.
- Builder raids or mech battles.
- Claimable armor skins.
- Daily builder pulse.
- Sol/Pump holder visual modifier.
- Public launch scorecard after token launch.

The first version keeps the data model stable so these can be layered later.
