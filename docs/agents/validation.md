# Validation

Read before choosing checks or verifying script behavior, UI, or exports.
Start with the repository's [AGENTS.md](../../AGENTS.md).

## Local Checks

Run these commands from the repository root:

- `node --check qianchuan-material-collector.user.js` checks JavaScript syntax.
- `node --test tests/userscript.test.cjs` verifies replay parameters, response
  parsing, boundaries, dates, draggable UI geometry, and CSV/XLSX output.
- `git diff --check` detects whitespace errors before staging.
- `git status --short --branch` confirms the branch and intended changes.

## Browser Verification

For browser verification, install the script and reload each target page. On
Qianchuan, capture both promotion types and verify both filters. On Compass,
query Video Details once and confirm replay changes only dates, page number,
and descending `watch_cnt` sorting. A value at or below 20,000 ends a valid
descending scan; its CSV contains only `标题` and `观看次数`.

Check both `SUN` and `Dark` themes at desktop and narrow widths. Theme changes,
panel dragging, and date controls must not alter request-capture behavior.

Verify the combined Excel button stays disabled until both page snapshots use
the same dates, while each page's CSV remains independently downloadable.

Report which checks ran and their results. State when browser verification
was not performed; do not present automated tests as browser evidence.
