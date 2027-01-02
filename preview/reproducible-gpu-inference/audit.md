# Audit: reproducible-gpu-inference

Claim-by-claim verification of `index.html` against archived `wagner-austin/API` code and private measurement notes.
Audited 2027-01-02 UTC.

## Result and facts

| claim | source | verdict |
|---|---|---|
| Exact same GPT-2 scores on 5 GPUs (V100, A30, A100, L40S, RTX 3090 Ti) across Linux and Windows for all 2,627 questions by fixing addition order | Private measurement notes (2026-09-01) | supported |
| Built with Python, PyTorch, CUDA, cuBLASLt, GPT-2; archived with monorepo | `clients/OrderedKernels` and `services/Model-Trainer` at `d89684561d6b4bf14cb91a4ada6b537ef292f686` | supported |

## Why settings alone fell short

| claim | source | verdict |
|---|---|---|
| Small GPT-2 probe had same rounded loss on V100, A30, A100 while 42 of 52 tensors differed between V100 and Ampere | Private measurement notes (2026-08-27) | supported |
| With split-K off and math attention pinned, only 156 to 1,650 of 2,627 scores matched exactly per pair across 4 cluster cards | Private measurement notes (2026-09-01) | supported |

## Fixing the addition order and what it cost

| claim | source | verdict |
|---|---|---|
| On GTX 1630, 3 of the first 150 scores differed; probe isolated one attention multiplication; fixing the order of all three sums in attention made GTX 1630 match RTX 3090 Ti on all 2,627 questions | Private measurement notes (2026-09-01, sm_75 probe and closure) | supported |
| On RTX 3090 Ti, scoring 20 questions took 214.94 s with the reference implementation and 1.23 s with the standard library | Private measurement notes (timing record) | supported |

## Links

| link | status |
|---|---|
| `https://github.com/wagner-austin/API/tree/d89684561d6b4bf14cb91a4ada6b537ef292f686/clients/OrderedKernels` | HTTP 200 on 2027-01-02 |
| `https://github.com/wagner-austin/API/blob/d89684561d6b4bf14cb91a4ada6b537ef292f686/clients/OrderedKernels/src/ordered_kernels/kernels.py#L1-L35` | HTTP 200 on 2027-01-02 |
| `https://github.com/wagner-austin/API/blob/d89684561d6b4bf14cb91a4ada6b537ef292f686/services/Model-Trainer/src/model_trainer/cli/gemm_benchmark.py` | HTTP 200 on 2027-01-02 |
| `https://github.com/wagner-austin/API/blob/d89684561d6b4bf14cb91a4ada6b537ef292f686/services/Model-Trainer/src/model_trainer/cli/probe_trace.py` | HTTP 200 on 2027-01-02 |
| `https://github.com/wagner-austin/API/blob/d89684561d6b4bf14cb91a4ada6b537ef292f686/services/Model-Trainer/src/model_trainer/core/services/model/deterministic_gemm.py` | HTTP 200 on 2027-01-02 |
