# Audit: gradient-boosting-twice

Claim-by-claim verification of `index.html` against archived `wagner-austin/API` commits and files.
Audited 2027-01-02 UTC.

## Result and facts

| claim | source | verdict |
|---|---|---|
| Moved ClearGBM's training and prediction code to Rust and deleted 6,910 lines of Python source and 7,677 lines of tests | `wagner-austin/API` commit `f7c61172c6c9f95ee796489c7c2a1ab9ad7a21bd` (2026-07-21): gross deletions under `libs/cleargbm/src/` = 6,910; under `libs/cleargbm/tests/` = 7,677 | supported |
| Before removing Python version, gave both versions the same decision tree and inputs and checked predictions agreed within a small numerical tolerance | `libs/cleargbm/tests/test_rust_adapters.py#L209-L220` at `06ed32c9620249c653e77bc1076955a04a229566` | supported |
| Built with Rust, PyO3, Python, NumPy, mypy; archived with monorepo | `libs/cleargbm_rs/Cargo.toml#L21` at `d89684561d6b4bf14cb91a4ada6b537ef292f686`; `wagner-austin/API` is archived | supported |

## How I ported and removed the Python version

| claim | source | verdict |
|---|---|---|
| Kept Python interface; missing Rust extension fails import immediately; entry point validates inputs and calls directly into Rust | `libs/cleargbm/src/cleargbm/_rust.py#L398-L403` and `libs/cleargbm/src/cleargbm/ensemble.py#L189-L200` at `d89684561d6b4bf14cb91a4ada6b537ef292f686` | supported |

## Links

| link | status |
|---|---|
| `https://github.com/wagner-austin/API/commit/f7c61172c6c9f95ee796489c7c2a1ab9ad7a21bd` | HTTP 200 on 2027-01-02 |
| `https://github.com/wagner-austin/API/blob/06ed32c9620249c653e77bc1076955a04a229566/libs/cleargbm/tests/test_rust_adapters.py#L209-L220` | HTTP 200 on 2027-01-02 |
| `https://github.com/wagner-austin/API/tree/d89684561d6b4bf14cb91a4ada6b537ef292f686/libs/cleargbm` | HTTP 200 on 2027-01-02 |
| `https://github.com/wagner-austin/API/tree/d89684561d6b4bf14cb91a4ada6b537ef292f686/libs/cleargbm_rs` | HTTP 200 on 2027-01-02 |
| `https://github.com/wagner-austin/API/blob/d89684561d6b4bf14cb91a4ada6b537ef292f686/libs/cleargbm_rs/Cargo.toml#L21` | HTTP 200 on 2027-01-02 |
| `https://github.com/wagner-austin/API/blob/d89684561d6b4bf14cb91a4ada6b537ef292f686/libs/cleargbm/src/cleargbm/_rust.py#L398-L403` | HTTP 200 on 2027-01-02 |
| `https://github.com/wagner-austin/API/blob/d89684561d6b4bf14cb91a4ada6b537ef292f686/libs/cleargbm/src/cleargbm/ensemble.py#L189-L200` | HTTP 200 on 2027-01-02 |
