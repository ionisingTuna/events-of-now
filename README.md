# events-of-now
Berlin events from public feeds, filtered in your browser.

## Hosted error monitoring

Sentry is off by default. To test on a staging deployment, set `VITE_EVENTS_OF_NOW_SENTRY_ENABLED=true`, `VITE_EVENTS_OF_NOW_SENTRY_DSN` to the staging DSN, and `VITE_EVENTS_OF_NOW_SENTRY_ENVIRONMENT=staging` before the production-mode build. Do not enable production until the site's disclosure and any required consent are in place. Never put an auth token in a `VITE_` variable.

Only standard browser error types and sanitized stack locations in the app bundle are sent. Raw error text, page URLs, user data, logs, replay, and traces are excluded.
