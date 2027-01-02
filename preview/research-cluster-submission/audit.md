# Audit: research-cluster-submission

Claim-by-claim verification of `index.html` against archived `wagner-austin/API` code and wiki pages at `d89684561d6b4bf14cb91a4ada6b537ef292f686`.
Audited 2027-01-02 UTC.

## Result and facts

| claim | source | verdict |
|---|---|---|
| One snapshot of a shared cluster showed 261 of 621 pending GPU jobs waiting on `DependencyNeverSatisfied`; built a tool to check jobs against scheduler records | `tools/hpc3/wiki/pages/triage-conditions.md` at `d89684561` | supported |
| Built with Python, Slurm, digest-pinned container images; retired and archived with monorepo | `tools/hpc3/` at `d89684561`; `wagner-austin/API` is archived | supported |

## What I checked before and during runs

| claim | source | verdict |
|---|---|---|
| Ran `sbatch --test-only` on the exact rendered script with no skip flag and submitted that same file | `tools/hpc3/src/hpc3/contracts/preflight.py` | supported |
| Two-way ledger vs Slurm check: after 21 image builds went unrecorded, the first check caught the 22nd while it was running | `tools/hpc3/wiki/pages/image-ledger-lessons.md`, `triage-conditions.md`, and `src/hpc3/core/triage.py` | supported |
| Checked log ages against cluster clock; flagged oversized wall-time requests (720 min vs 27 min); enforced per-project GPU-hour budgets | `tools/hpc3/src/hpc3/core/logs.py`, `triage-conditions.md`, and `budget-model.md` | supported |

## Looking up jobs and retiring the wrapper

| claim | source | verdict |
|---|---|---|
| Could look up a job by its ID to see its container image and declared results path; wrapper later retired with archived repo | `tools/hpc3/src/hpc3/contracts/ledger.py#L61-L115` and `experiment.py#L145-L158` at `d89684561` | supported |

## Links

| link | status |
|---|---|
| `https://github.com/wagner-austin/API/tree/d89684561d6b4bf14cb91a4ada6b537ef292f686/tools/hpc3` | HTTP 200 on 2027-01-02 |
| `https://github.com/wagner-austin/API/blob/d89684561d6b4bf14cb91a4ada6b537ef292f686/tools/hpc3/pyproject.toml#L29-L44` | HTTP 200 on 2027-01-02 |
| `https://github.com/wagner-austin/API/blob/d89684561d6b4bf14cb91a4ada6b537ef292f686/tools/hpc3/wiki/pages/triage-conditions.md` | HTTP 200 on 2027-01-02 |
| `https://github.com/wagner-austin/API/blob/d89684561d6b4bf14cb91a4ada6b537ef292f686/tools/hpc3/wiki/pages/image-ledger-lessons.md` | HTTP 200 on 2027-01-02 |
| `https://github.com/wagner-austin/API/blob/d89684561d6b4bf14cb91a4ada6b537ef292f686/tools/hpc3/wiki/pages/budget-model.md` | HTTP 200 on 2027-01-02 |
| `https://github.com/wagner-austin/API/blob/d89684561d6b4bf14cb91a4ada6b537ef292f686/tools/hpc3/src/hpc3/contracts/preflight.py` | HTTP 200 on 2027-01-02 |
| `https://github.com/wagner-austin/API/blob/d89684561d6b4bf14cb91a4ada6b537ef292f686/tools/hpc3/src/hpc3/core/triage.py` | HTTP 200 on 2027-01-02 |
| `https://github.com/wagner-austin/API/blob/d89684561d6b4bf14cb91a4ada6b537ef292f686/tools/hpc3/src/hpc3/core/logs.py` | HTTP 200 on 2027-01-02 |
| `https://github.com/wagner-austin/API/blob/d89684561d6b4bf14cb91a4ada6b537ef292f686/tools/hpc3/src/hpc3/contracts/ledger.py#L61-L115` | HTTP 200 on 2027-01-02 |
| `https://github.com/wagner-austin/API/blob/d89684561d6b4bf14cb91a4ada6b537ef292f686/tools/hpc3/src/hpc3/contracts/experiment.py#L145-L158` | HTTP 200 on 2027-01-02 |
