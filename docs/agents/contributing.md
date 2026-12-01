# Coding and Delivery Conventions

Read before editing repository files or preparing a commit, pull request,
or release. Start with the repository's [AGENTS.md](../../AGENTS.md).

## Coding Style and UI Copy

Use two-space indentation, single-quoted JavaScript strings, semicolons, and
descriptive camelCase names. Keep userscript metadata at the top.

Separate adjacent short UI labels, values, and statuses with one ordinary
space. When editing an existing page, replace middle dots (U+00B7) used as
separators with one ordinary space. Follow the project's existing conventions
for fonts, sizes, colors, buttons, and layout. Keep only copy and markers that
help users understand information, navigate, or take action.

## Commits and Pull Requests

Use a short imperative subject, such as `Add self-video collection`. Pull
requests should explain the behavior change, list checks run, link relevant
issues, and include screenshots for visible panel changes. Never commit HARs,
exports, account data, or credentials. Increase userscript `@version` for every
published behavior change.
