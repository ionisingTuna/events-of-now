# Events Of Now

A Berlin event board. It reads public event feeds directly in your browser and folds them into one list you can filter by date, category, source and price. No account, no server, no analytics, no API key.

**Live app:** https://ionisingtuna.github.io/events-of-now/

## What it does

- **Three public sources in one board:** Come Alone / Meet & Mint (JSON), Mobilize Berlin (iCalendar) and German Data Events (JSON). Each listing keeps a link back to the provider's own event page.
- **Date ranges:** upcoming, today, this weekend and the next seven days, all in Berlin time.
- **Filters:** free-text search across title, venue, address and category, plus category, source and a free-only toggle.
- **Saved events:** bookmark anything and it stays in the Saved view on this device.
- **Feed status:** a panel shows when each source last refreshed, and a failed feed is labelled while the last good results stay on screen.
- **Caching:** feeds are cached on the device for up to 12 hours, with a manual refresh button.

## Sources and limits

- [Come Alone / Meet & Mint](https://comealone.app/open-events-data/): public Berlin JSON feed. The board shows listing facts and links out; it does not republish summaries or images.
- [Mobilize Berlin](https://mobilize.berlin/about/instance): public iCalendar feed. Only entries whose location mentions Berlin are kept, and recurring entries are not expanded.
- [German Data Events](https://germandataevents.com/en/data/): public JSON feed, filtered to in-person Berlin listings.

Provider data, prices and schedules change. Check the listing before you go out. Duplicate links for the same start, or the same title, venue and start, are folded; different spellings can still leave a duplicate. Saved events are snapshots stored on this device and are not synced.

## Run locally

Use Node.js 22.12+.

```sh
npm ci
npm run dev      # local dev server
npm test         # parser tests
npm run build    # type-check and production build into dist/
npm run preview  # serve the production build
```

## Deploy

`.github/workflows/pages.yml` builds the app and publishes `dist/` to GitHub Pages on every push to `main`. The Vite config uses a relative base, so the build also works on any other static host.

## Hosted error monitoring

Sentry is off by default. To test on a staging deployment, set `VITE_EVENTS_OF_NOW_SENTRY_ENABLED=true`, `VITE_EVENTS_OF_NOW_SENTRY_DSN` to the staging DSN and `VITE_EVENTS_OF_NOW_SENTRY_ENVIRONMENT` to the environment name before the production-mode build. Do not enable production until the site's disclosure and any required consent are in place. Never put an auth token in a `VITE_` variable.

Only standard browser error types and sanitized stack locations in the app bundle are sent. Raw error text, page URLs, user data, logs, replay and traces are excluded.

## Licence

MIT. See [LICENSE](LICENSE).
