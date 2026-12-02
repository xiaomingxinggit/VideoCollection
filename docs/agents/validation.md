# Validation

Read before choosing checks or verifying script behavior, UI, or exports.
Start with the repository's [AGENTS.md](../../AGENTS.md).

## Local Checks

Run these commands from the repository root:

- `node --check qianchuan-material-collector.user.js` checks JavaScript syntax.
- `node --test tests/userscript.test.cjs` verifies replay parameters, response
  parsing, boundaries, dates, draggable UI geometry, and CSV/XLSX output.
- `node --test tests/automation.test.cjs` verifies exact account matching,
  navigation recovery, frozen dates, archival, stopping, ownership and offline sync.
- `node --test tests/userscript-ui-dates.test.cjs` verifies restored queue dates
  select the correct period preset without changing the reporting dates.
- `node --test tests/userscript-ui-clear.test.cjs` verifies automatic cache clearing,
  confirmation, cancellation and busy/error UI states.
- `git diff --check` detects whitespace errors before staging.
- `git status --short --branch` confirms the branch and intended changes.

For calculator or sync-service changes, run `npm test` and `npm run build`
from `web/`. Server tests exercise real HTTP requests and temporary storage;
they do not exercise Tampermonkey permissions or the real commerce pages.

## Browser Verification

For automatic collection, update the installed userscript and reload both pages.
Start each platform's queue for one chosen period. Verify all four Qianchuan accounts
and three Compass shops, return navigation, both Qianchuan promotion types, and one
archived result per target. Stop mid-run and reload: completed results and the chosen
dates must remain. Resume and verify the batch's sync/export includes every archived
account, including the separate Qianchuan account with the `-6` suffix. Missing targets,
expired login and failed requests must pause visibly without advancing.

In each platform's automatic-collection card, verify Clear Automation Cache for
paused zero-result and completed queues. Cancel must preserve the queue; confirm
must reset progress and remove the archived results across reloads. Check that a new
run starts at the first target, the other platform and ordinary snapshots remain,
active operations disable clearing, storage failures stay visible, and keyboard
Escape cancels confirmation and restores focus. Use synthetic queues for deletion
checks so real archived results are not removed during verification.

For browser verification, install the script and reload each target page. On
Qianchuan, capture both promotion types and verify both filters. On Compass,
query Video Details once and confirm replay changes only dates, page number,
and descending `watch_cnt` sorting. A value at or below 20,000 ends a valid
descending scan; its CSV contains only `标题` and `观看次数`.

Check both `SUN` and `Dark` themes at desktop and narrow widths. Theme changes,
panel dragging, and date controls must not alter request-capture behavior.

Verify each Sync button becomes enabled after its own snapshot is complete.
The shared `syncFiles` callback calls `syncSource(source)` to send the current
page's snapshot. Verify that the other page's status, shop, dates and collection
time do not affect this action, and that a new collection only clears its own
snapshot. Single-page Excel remains independently downloadable.

Report which checks ran and their results. State when browser verification
was not performed; do not present automated tests as browser evidence.

For shop identification, verify Qianchuan account-info responses through both
fetch and XHR, and Compass's `unify_track` XHR response. Confirm the panel uses
the verified shop name, late responses cannot overwrite a new account, and
Compass resolves names only by the matching shop ID. Local single-page and
combined Excel filenames use `店铺名称-来源-YYYY-MM-DD_HH-mm-ss.xlsx`, with source `千川`,
`抖店`, or `抖店+千川`. Use the collection's shop name (`店铺未识别` when unknown)
and the current download time in `Asia/Shanghai`, not the collection period;
known different shops cannot be combined. Check long names at narrow widths in
both themes. Excel exports retain only the original detail sheets.
Synced downloads reuse their stored filename, whose time is the server's
received time in `Asia/Shanghai`; that time is also not the reporting period.

## Sync Verification

Start `npm run dev` in `web/`, install the current userscript, and reload both
target pages. Check manager permission for `GM_xmlhttpRequest` to
`127.0.0.1`, then send a completed snapshot from each page independently using Sync. Confirm in-progress,
success, disconnected-service, timeout, and retry feedback without changing
the collection state. Do not record the connection token or request secrets.

In the calculator, open Sync Files from the header. Verify the shop, actual
reporting period, source rows, and received time; selecting files from the
same period adds them to the existing result table. Different periods must
not mix. Repeated sync of the same capture must not increase totals; a newer
capture updates that source, and shared source snapshots count once across
selected records. Refresh/restart must retain the backend records without
silently restoring or adding them to the current calculation.

Download a synced XLSX and upload it through the manual dialog. Check
`Custprops.VideoCollectionSync` survives the download and the source is not
counted twice alongside its sync record. Keep plain local Excel uploads
working; files without reporting-period metadata require user confirmation
when mixed with a known sync period. Check keyboard selection, visible focus,
Escape, focus restoration, empty/error states, and the existing glass
accessibility fallbacks at desktop and narrow widths.

Use `VIDEO_COLLECTION_DATA_DIR` for isolated synthetic end-to-end checks.
Distinguish these checks from live Tampermonkey verification in reports;
neither synthetic browser tests nor unit tests establish real-site success.
