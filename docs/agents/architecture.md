# Architecture and Data Boundaries

Read before changing the userscript, dependencies, request capture/replay,
storage, or exports. Start with the repository's [AGENTS.md](../../AGENTS.md).

## Project Structure

`qianchuan-material-collector.user.js` is the standalone Tampermonkey entry
point for Qianchuan material analysis and DouDian Compass self-video. Keep each
site integration in its own IIFE so hooks and state remain isolated. Tests
live in `tests/`. Root-level HAR captures and exports must stay out of Git.

The panels use pinned Vue 3, Element Plus, and SheetJS CDN resources declared
in the userscript metadata. Inject framework CSS only into each Shadow DOM;
never style the host commerce pages globally. Cross-page export snapshots use
Tampermonkey storage keys; store final rows and minimal shop metadata (a hashed
shop key and its verified name), never request credentials. Qianchuan's account
info response supplies the shop name; Compass resolves it only after its own
shop ID matches. Bind shop metadata to each collection so switching shops does
not rename previously collected data.

The independent calculator lives in `web/` and uses React, TypeScript, and
Vite. Its Node HTTP service (`web/server/sync-server.mjs`) listens only on
`127.0.0.1:4177`; `npm run dev` starts it alongside Vite on port 5173. The
production entry is `npm run build` followed by `npm run server` in `web/`.
Keep the userscript's existing Vue/Element Plus panels separate from this app.

The panel's combined action calls `videoCollectionWorkbook.syncCombined()`
through `syncFiles`; single-page Excel export remains local. Sync sends only
canonical completed snapshots: final rows, hashed source/shop identities,
verified names, collection times, and the actual reporting dates. The server
validates the pair, strips unrelated fields, requires a connection token, and
checks Host/Origin without granting commerce pages browser CORS access.
Never include captured request headers, cookies, signatures, or URLs.

Sync records are atomically persisted in the ignored `web/.sync-data/`
directory. The source pair and reporting period define a record; retries are
idempotent and newer captures update it. `VIDEO_COLLECTION_DATA_DIR` overrides
the directory for isolated synthetic verification. The calculator's Sync Files
dialog lets users choose records for one period; receiving a record does not
automatically add it to the current calculation. Ordinary local uploads stay
in browser memory.

Downloaded sync workbooks retain the two original detail sheets and include
`Custprops.VideoCollectionSync` with source identities and reporting dates.
Preserve this metadata when changing downloads or imports so a downloaded
file and its sync record do not double-count the same source. Filename times
are generation times and must not substitute for reporting dates.

## Request Safety

Preserve captured request fields unless the feature explicitly requires
changing them; never log cookies, signatures, tokens, or full signed URLs.

Use the request-replay, scan-boundary, and export checks in
[Validation](validation.md) when changing these paths.
