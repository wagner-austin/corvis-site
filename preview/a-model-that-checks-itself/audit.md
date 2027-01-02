# Audit: a-model-that-checks-itself

Claim-by-claim verification of `index.html` against archived `wagner-austin/API` session logs at `d89684561d6b4bf14cb91a4ada6b537ef292f686`.
Audited 2027-01-02 UTC.

## Result and facts

| claim | source | verdict |
|---|---|---|
| 84 kills and zero deaths in a 149-minute session (`bot-20260825-212920`), quit claiming no targets left; 27 enemies still active; reply arrived 5.7 s after request and 3.7 s after exit | `clients/TankpitBot/wiki/log.md#L4736-L4753` at `d89684561` | supported |
| Built with Python, Playwright, Chrome DevTools Protocol, simulated game server; archived with monorepo | `clients/TankpitBot/` at `d89684561` | supported |

## How a late reply fooled the exit check

| claim | source | verdict |
|---|---|---|
| All 27 enemies rejected as `stale_map_data` including one 10 tiles away; final map open completed in 12 ms using leftover flag from one of 11 stalled opens; freshness measured from dispatch rather than ingestion | `clients/TankpitBot/wiki/log.md#L4740-L4749` at `d89684561` | supported |
| Full wire log showed map reply arrived 5.7 s after dispatch and 3.7 s after exit; connection alive; fixed by clearing stale flag at dispatch and stamping ingestion time | `clients/TankpitBot/wiki/log.md#L4749-L4751` at `d89684561` | supported |

## The same latency pattern in movement stalls

| claim | source | verdict |
|---|---|---|
| In the 34-minute empty-tank run (`bot-20260821-013519`), 102 replies exceeded 10 s, matching its 102 reported stalls; across both empty-tank runs, median wait was 3.8 s and max 15.75 s; raised timeout to 20 s only when tank is empty | `clients/TankpitBot/wiki/log.md#L4720-L4722` at `d89684561` | supported |

## Links

| link | status |
|---|---|
| `https://github.com/wagner-austin/API/tree/d89684561d6b4bf14cb91a4ada6b537ef292f686/clients/TankpitBot` | HTTP 200 on 2027-01-02 |
| `https://github.com/wagner-austin/API/blob/d89684561d6b4bf14cb91a4ada6b537ef292f686/clients/TankpitBot/wiki/log.md#L4720-L4753` | HTTP 200 on 2027-01-02 |
