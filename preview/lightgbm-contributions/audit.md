# Audit: lightgbm-contributions

Claim-by-claim verification of `index.html` against live GitHub API responses and PR diffs.
Audited 2027-01-02 UTC.

## Result and facts

| claim | source | verdict |
|---|---|---|
| Fixed a bug leaving LightGBM waiting without the user's timeout; 9 merged out of 12 PRs (Jan to Mar 2026), 2 open, 1 closed without merging | `gh api --paginate 'search/issues?q=is:pr+author:wagner-austin+repo:lightgbm-org/LightGBM'` on 2027-01-02: 12 items, 9 merged (`2026-01-05` to `2026-03-01`), 2 open (`#7138`, `#7178`), 1 closed unmerged (`#7139`) | supported |
| Built with C++ networking, Python, NumPy, pytest, mypy | PR diffs in `lightgbm-org/LightGBM` | supported |

## The timeout fix

| claim | source | verdict |
|---|---|---|
| Reproduced on Linux; passed timeout as single integer and ignored Linux error; converted ms to seconds/microseconds for Linux/macOS; listening code passed minutes where ms expected | `https://github.com/lightgbm-org/LightGBM/pull/7137` description and `/files` (`src/network/socket_wrapper.hpp` and `src/network/linkers_socket.cpp`, merged in `80ab6d3` on 2026-01-23) | supported |

## Other changes and open work

| claim | source | verdict |
|---|---|---|
| Fixed a test that skipped a case where zeros are treated as missing values because it expected zeros and missing values to follow different branches | `https://github.com/lightgbm-org/LightGBM/pull/7131/files` (merged 2026-03-01) | supported |
| Other merged changes covered Python type annotations, test coverage, and small Python fixes; as of 2027-01-02, #7138 and #7178 open, #7139 closed unmerged | Verified against GitHub API PR list on 2027-01-02 | supported |

## Links

| link | status |
|---|---|
| `https://github.com/lightgbm-org/LightGBM/pulls?q=is%3Apr+author%3Awagner-austin` | HTTP 200 on 2027-01-02 |
| `https://github.com/lightgbm-org/LightGBM/pulls?q=is%3Apr+author%3Awagner-austin+is%3Amerged` | HTTP 200 on 2027-01-02 |
| `https://github.com/lightgbm-org/LightGBM/pull/7137` | HTTP 200 on 2027-01-02 |
| `https://github.com/lightgbm-org/LightGBM/pull/7137/files` | HTTP 200 on 2027-01-02 |
| `https://github.com/lightgbm-org/LightGBM/pull/7131/files` | HTTP 200 on 2027-01-02 |
| `https://github.com/lightgbm-org/LightGBM/pull/7138` | HTTP 200 on 2027-01-02 |
| `https://github.com/lightgbm-org/LightGBM/pull/7139` | HTTP 200 on 2027-01-02 |
| `https://github.com/lightgbm-org/LightGBM/pull/7178` | HTTP 200 on 2027-01-02 |
