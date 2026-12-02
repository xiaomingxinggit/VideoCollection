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

Each panel calls `videoCollectionWorkbook.syncSource(source)` through
`syncFiles`. Sync sends the current source's completed snapshot with final rows,
hashed source/shop identities, verified names, collection time and reporting dates.
The server validates each snapshot, strips unrelated fields, requires a connection
token, and checks Host/Origin without granting commerce pages browser CORS access.
Never include captured request headers, cookies, signatures, or URLs.

Sync records are atomically persisted in the ignored `web/.sync-data/`
directory. Platform, source identity and reporting period define a record.
Retries are idempotent and newer captures update it. `VIDEO_COLLECTION_DATA_DIR` overrides
the directory for isolated synthetic verification. The calculator's Sync Files
dialog lets users choose records for one period; receiving a record does not
automatically add it to the current calculation. Ordinary local uploads stay
in browser memory.

Downloaded sync workbooks retain the original detail sheet for each source and include
`Custprops.VideoCollectionSync` with source identities and reporting dates.
Preserve this metadata when changing downloads or imports so a downloaded
file and its sync record do not double-count the same source. Filename times
are generation times and must not substitute for reporting dates.

## Automatic Account Collection

`videoCollectionAutomation` runs a separate exact-name allowlist for each platform.
`videoCollectionSiteNavigation` uses the observed account/shop menus and returns to
the collection page after a full navigation. On other matched pages it only resumes
an already active, owned queue; it does not install collection hooks there.

Each run freezes the reporting dates. Session ownership and a document lease prevent
duplicate tabs from advancing the same queue. Verify identity before and after each
collection, archive the complete canonical snapshot, and only then advance. A failed
or stopped collection must not advance, including a response that arrives after Stop.
The `video-collection:automation:<source>:v1` state stores progress and final snapshots,
never raw account IDs, captured requests or credentials.

When Compass misses its initial identity request, the queue may replay one current-page
GET observed in Performance entries for the exact same-origin `unify_track` or
`get_account_info` endpoint. Keep that URL only in memory. Reuse sequence and shop-ID
validation, reject a changed page header, clear the old list template, and recapture
the list after identity succeeds. Missing entries or a failed check pause the queue.

Automatic collection does not require the local service. The user can sync all archived
results later using `syncSnapshot(source, snapshot)`, which freezes each payload rather
than reading the latest single-page storage slot. Batch Excel downloads preserve the
same source/period identity metadata used by the calculator's duplicate detection.

The automatic-collection card can clear the current platform's cached queue, frozen
period and archived results after confirmation. Stop collection and wait for pending
collection/sync/export operations before clearing. Keep the session owner identity,
the other platform's queue, ordinary snapshots and already synced files. Clearing
must not stop manual collection, report success on storage failure, or let a stale
async result restore the deleted queue. Batch sync/export checks the queue job ID
between items so another tab's reset stops the remaining batch.

## Request Safety

Preserve captured request fields unless the feature explicitly requires
changing them; never log cookies, signatures, tokens, or full signed URLs.

Use the request-replay, scan-boundary, and export checks in
[Validation](validation.md) when changing these paths.
