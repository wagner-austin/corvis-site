# Audit: citations-that-check-themselves

Claim-by-claim verification of `index.html` against primary sources.
Audited 2027-01-02 UTC. Private repository details are kept out of this public
file and verified directly against commit history and archived notes.

## Result and facts

| claim | source | verdict |
|---|---|---|
| Errors in 14 of 20 source pages; all 14 had a high confidence rating | Private notes audit table (2026-09-11 to 2026-09-14), 14 distinct pages with errors plus 6 without = 20 | supported |
| Built with TypeScript, PostgreSQL, Git, MCP tools | Private repository checker package and database write path | supported |
| Retired in December 2026 | Site figure-check removal and private repository retirement commit on 2026-12-29 | supported |

## What the checks caught and missed

| claim | source | verdict |
|---|---|---|
| One page said a tool had eight commands, listed seven, and the tool actually had 15 | Private notes audit table and public archived `API/tools/hpc3/pyproject.toml` lines 29 to 44 at `d89684561d6b4bf14cb91a4ada6b537ef292f686` | supported |
| By September 14, 2026, checks covered 18 wikis (saved PDFs/web pages, document searches, Git file changes) | Private repository checker in use by 2026-09-09 and wiki registry holding 18 entries after the 18th joined on 2026-09-12 | supported |
| After I moved a page between two wikis, a check that was already queued caught four outdated counts | Private repository CI run record queued before the move and executed after it, plus companion count-check record | supported |
| Still had to read each source to confirm it supported what was written | Direct consequence of the 14-of-20 audit | supported |

## Why I retired the checker

| claim | source | verdict |
|---|---|---|
| Tracked whole-file versions; changing an unrelated line required updating the reference | Private repository pin-check rule and whole-file blob pins | supported |
| In a 30-day review of one wiki through 2026-12-18, 216 of 1,213 commits changed only dates or recorded file versions | Private notes review measurement (2026-12-18); 1,213 total reproduced from commit history | supported |
| In December 2026, removed this site's automated check for figures and retired the citation checker (in that order on 2026-12-29) | Site check removal merged before private citation-checker retirement on 2026-12-29 | supported |
| Now check each figure against its source when writing or updating an article | Current editorial workflow | supported |

## Links

| link | status |
|---|---|
| `https://github.com/wagner-austin/API/blob/c447b0c407b34f457af4984bd0ca05a5e3981a68/wiki/pages/model-trainer-composition-ceiling.md#L8-L17` | HTTP 200 on 2027-01-02 |
| `https://github.com/wagner-austin/API/blob/d89684561d6b4bf14cb91a4ada6b537ef292f686/tools/hpc3/pyproject.toml#L29-L44` | HTTP 200 on 2027-01-02 |
| `https://github.com/wagner-austin/corvis-site/blob/main/preview/citations-that-check-themselves/provenance.json` | Existing path on `main` |
