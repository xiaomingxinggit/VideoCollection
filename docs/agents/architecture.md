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

## Request Safety

Preserve captured request fields unless the feature explicitly requires
changing them; never log cookies, signatures, tokens, or full signed URLs.

Use the request-replay, scan-boundary, and export checks in
[Validation](validation.md) when changing these paths.
