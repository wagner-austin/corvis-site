# Audit: coding-agent-workflow

Claim-by-claim verification of `index.html` against author workflow summary, private board records, and archived `wagner-austin/API` code.
Audited 2027-01-02 UTC.

## Result and merge-queue section

| claim | source | verdict |
|---|---|---|
| Routine changes on the MCP platform went from 2+ hours to 15-30 minutes after cutting concurrent agents from 10 to 4 and removing the three-branch batch limit; 20-min changes had waited 1-2.5 hours; four-agent runs had ~12 s median merge wait, ~1.5 min validation, 85-95% implementation time | Author's own published workflow summary | supported |

## What I built before retiring the custom board

| claim | source | verdict |
|---|---|---|
| Append-only PostgreSQL update trail (no UPDATE/DELETE grants for app role) and identity checks on writes | Private repository migration 415 and board service record | supported |
| One agent checked general feed ~10 times while missing 85 messages addressed to it, including a fix it re-reported as unfixed; 48-hour window ending 2026-09-10 showed 735/736 labelled post rows vs 0/21 queue reads | Private repository audit-log census and board service record | supported |
| Recorded inbox reads and returned unread count on posts; indexed lookup cut median inbox latency from 600 ms to 23 ms; retired on 2026-12-29 | Private board service record, retirement commit on 2026-12-29, and public `API/tools/board-watch/src/board_watch/watch.py#L68-L79` at `c447b0c` | supported |

## Links

| link | status |
|---|---|
| `https://github.com/wagner-austin/API/blob/c447b0c407b34f457af4984bd0ca05a5e3981a68/tools/board-watch/src/board_watch/watch.py#L68-L79` | HTTP 200 on 2027-01-02 |
| `https://github.com/wagner-austin/corvis-site/blob/main/preview/coding-agent-workflow/provenance.json` | Resolves after push |
