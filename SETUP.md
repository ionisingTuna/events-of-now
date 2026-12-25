# Events Of Now

Events Of Now is a Berlin event board. It reads public feeds directly in the visitor's browser and combines them into one list. There is no AI, account system, analytics, server, proxy, or API key.

## Run it

Use Node.js 22.12+ and run `npm ci`, then `npm run dev`. Use `npm test` for parser tests and `npm run build` for a production build. `npm run preview` serves the build locally.

## Publish it

Connect the repository to a static Vite host. Use `npm run build` and publish the `dist` directory. No environment variables or backend are needed. For an existing visual-builder workflow, connect this repository only if the builder supports importing existing GitHub repos; otherwise the static-host path works independently. No hosting or domain is configured in this repo.

## Sources and limits

- [Come Alone / Meet & Mint](https://comealone.app/open-events-data/): public Berlin JSON feed. The board shows listing facts and links to the original events; it does not republish summaries or images.
- [Mobilize Berlin](https://mobilize.berlin/about/instance): public iCalendar feed. Only entries whose listed location contains Berlin appear, so entries with no location or without Berlin in the venue text are omitted. The board lists separately published calendar instances and does not expand RRULE recurrence.
- [German Data Events](https://germandataevents.com/en/data/): public JSON feed, filtered to in-person Berlin listings. Event links go to the provider's event page.

Provider data, prices and schedules can change. Check the listing before leaving. All dates are shown in Berlin time. The Free filter only includes events explicitly marked free. Exact duplicate links for the same start, or matching title, venue and start, are folded; different spellings can still leave duplicates. Sources are cached on the visitor's device for up to 12 hours before rechecking, with a manual refresh button. If a feed fails, the board labels it and keeps its last successful results if available. Saved events are snapshots stored on the current device and are not synced.
