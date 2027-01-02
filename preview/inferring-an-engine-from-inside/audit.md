# Audit: inferring-an-engine-from-inside

Claim-by-claim verification of `index.html` against archived `wagner-austin/API` files at `d89684561d6b4bf14cb91a4ada6b537ef292f686`.
Audited 2027-01-02 UTC.

## Result and facts

| claim | source | verdict |
|---|---|---|
| On difficulty 3 (Impossible), played 12 matches twice with same strategy and seed; survival time differed in all 12 pairs, including 4 pairs on the same machine; 7 pairs recorded two different loss labels ('wiped' and 'defeated') | `clients/RustedWarfareBot/wiki/pages/policy-determinism.md#L186-L200` at `d89684561` | supported |
| Built with Java agent and bytecode patching, Python planning and evaluation, PostgreSQL match queue; archived with monorepo | `clients/RustedWarfareBot/` at `d89684561` | supported |

## Working inside the game runtime

| claim | source | verdict |
|---|---|---|
| Java agent injected into headless JVM; `make agent-selftest` patches the real JAR and runs the JVM bytecode verifier at build time | `clients/RustedWarfareBot/Makefile#L49`, `#L190-L195` at `d89684561` | supported |

## Where replay determinism held and where it broke

| claim | source | verdict |
|---|---|---|
| `PINNED_DELTA_MS = 3`; per-sample world digest hashes visible entities' IDs and positions so any split names the first sample where runs differed | `campaign_match.py#L99` and `replication.py` at `d89684561` | supported |
| On August 31, 2026, 12/12 pairs of a 24-match panel matched over 250 samples in Docker and on cluster; across Docker vs cluster, credits differed from frame 300 | `policy-determinism.md#L175-L184` at `d89684561` | supported |
| On September 6, 2026 (`detpair24`), survival time differed in all 12 pairs, 7 recorded different loss labels, 4 same-machine pairs diverged between frames 300 and 1,800 with draw-count mismatches on one of three seeded streams | `policy-determinism.md#L186-L207` at `d89684561` | supported |

## Links

| link | status |
|---|---|
| `https://github.com/wagner-austin/API/tree/d89684561d6b4bf14cb91a4ada6b537ef292f686/clients/RustedWarfareBot` | HTTP 200 on 2027-01-02 |
| `https://github.com/wagner-austin/API/blob/d89684561d6b4bf14cb91a4ada6b537ef292f686/clients/RustedWarfareBot/wiki/pages/policy-determinism.md#L165-L215` | HTTP 200 on 2027-01-02 |
| `https://github.com/wagner-austin/API/blob/d89684561d6b4bf14cb91a4ada6b537ef292f686/clients/RustedWarfareBot/src/rw_bot/harness/campaign_match.py#L96-L100` | HTTP 200 on 2027-01-02 |
| `https://github.com/wagner-austin/API/blob/d89684561d6b4bf14cb91a4ada6b537ef292f686/clients/RustedWarfareBot/src/rw_bot/harness/replication.py` | HTTP 200 on 2027-01-02 |
| `https://github.com/wagner-austin/API/blob/d89684561d6b4bf14cb91a4ada6b537ef292f686/clients/RustedWarfareBot/Makefile#L190-L195` | HTTP 200 on 2027-01-02 |
