# Audit: adding-a-domain-without-a-fork

Claim-by-claim verification of `index.html` against archived `wagner-austin/API` commits and files.
Audited 2027-01-02 UTC.

## Result and facts

| claim | source | verdict |
|---|---|---|
| Added two plug-ins (weather and esports) to a loan-covenant prediction service without touching the shared training or explanation libraries | `71da28c30a9c17c36e1d13ab4ba104d31efbc3e4` and `c3d9ad8e55224928d72f4086c6da1170365c5b01` (both 2026-07-26 UTC; zero files changed under `libs/`) | supported |
| Built with Python, PyTorch, XGBoost, LightGBM, Optuna, Kafka; archived with monorepo | `services/covenant-radar-api/pyproject.toml` and `libs/covenant_ml/pyproject.toml` at `d89684561d6b4bf14cb91a4ada6b537ef292f686`; `wagner-austin/API` is archived | supported |

## What changed for weather and esports

| claim | source | verdict |
|---|---|---|
| Loan-covenant flow stayed directly inside the service; weather and esports were the two plug-ins under `domains/` | `services/covenant-radar-api/src/covenant_radar_api/domains/` at `d89684561d6b4bf14cb91a4ada6b537ef292f686` | supported |
| Weather combined reading an observation and turning it into model inputs in one step; esports changed startup to load only the selected plug-in and tested esports without weather configuration | `71da28c30` (`domains/protocols.py`), `c3d9ad8e5` (`domains/registry.py`, `tests/test_generic_worker_entry.py#L310-L329`) | supported |

## Keeping rules separate from risk scores

| claim | source | verdict |
|---|---|---|
| Formula evaluation and breach rules lived in `covenant_domain` separately from learned risk scoring | `libs/covenant_domain/src/covenant_domain/` (`formula_parser.py`, `rules.py`) at `d89684561d6b4bf14cb91a4ada6b537ef292f686` | supported |

## Links

| link | status |
|---|---|
| `https://github.com/wagner-austin/API/commit/71da28c30a9c17c36e1d13ab4ba104d31efbc3e4` | HTTP 200 on 2027-01-02 |
| `https://github.com/wagner-austin/API/commit/c3d9ad8e55224928d72f4086c6da1170365c5b01` | HTTP 200 on 2027-01-02 |
| `https://github.com/wagner-austin/API/blob/c3d9ad8e55224928d72f4086c6da1170365c5b01/services/covenant-radar-api/tests/test_generic_worker_entry.py#L310-L329` | HTTP 200 on 2027-01-02 |
| `https://github.com/wagner-austin/API/tree/d89684561d6b4bf14cb91a4ada6b537ef292f686/services/covenant-radar-api/src/covenant_radar_api/domains` | HTTP 200 on 2027-01-02 |
| `https://github.com/wagner-austin/API/tree/d89684561d6b4bf14cb91a4ada6b537ef292f686/libs/covenant_domain/src/covenant_domain` | HTTP 200 on 2027-01-02 |
