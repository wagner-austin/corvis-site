# Audit: composite-model-compartments

Claim-by-claim verification of `index.html` against archived `wagner-austin/API` experiment write-ups and sweep code.
Audited 2027-01-02 UTC.

## Result and facts

| claim | source | verdict |
|---|---|---|
| Naive 4-add-on combination performed worse than no add-ons (-45.4% retention); companion training raised 4-add-on retention to +55.5% on GPT-2 small | `model-trainer-composition-ceiling.md` and `model-trainer-companioned-training-recipe.md` at `aeb9ff46cec5f9b9a78bb485ef7fcfa9b5112c30` | supported |
| Built with Python, PyTorch, GPT-2 (12, 24, 48 layers), Pythia-6.9B, RTX 3090 Ti, cluster V100s | Same archived pages and `docs/RESEARCH.md` | supported |

## How I measured retention and caught overlap

| claim | source | verdict |
|---|---|---|
| 64 key-value slots per add-on; retention is share of solo held-out loss reduction remaining while combined | `replicated_measurement.py#L351-L383` and `model-trainer-composition-ceiling.md` | supported |
| First 8-add-on test read +27% due to overlapping technical corpora (+0.18 and +0.41 cross-gain); clean rerun put naive 8-add-on retention at -7.0% | `model-trainer-composition-ceiling.md` and `cartridge_composition_sweep.py#L24-L30` | supported |

## What improved retention

| claim | source | verdict |
|---|---|---|
| GPT-2 small table: trained alone (-45.4%, -7.0%), one trained companion p=0.5 (+44.6%, +26.5%), three held-out companions (+55.5%, +28.0%) | `model-trainer-companioned-training-recipe.md` at `aeb9ff46cec5f9b9a78bb485ef7fcfa9b5112c30` | supported |
| Separate GPT-2 XL base-adaptation experiment kept 54.8% with either four or eight add-ons | `model-trainer-companioned-training-recipe.md#L244-L258` at `aeb9ff46cec5f9b9a78bb485ef7fcfa9b5112c30` | supported |

## Where the method stopped working

| claim | source | verdict |
|---|---|---|
| On Pythia-6.9B, a single add-on helped much less than on GPT-2 XL; with four attached, the model performed worse than alone | `model-trainer-companioned-training-recipe.md#L298-L337` at `aeb9ff46cec5f9b9a78bb485ef7fcfa9b5112c30` | supported |

## Links

| link | status |
|---|---|
| `https://github.com/wagner-austin/API/blob/aeb9ff46cec5f9b9a78bb485ef7fcfa9b5112c30/wiki/pages/model-trainer-composition-ceiling.md` | HTTP 200 on 2027-01-02 |
| `https://github.com/wagner-austin/API/blob/aeb9ff46cec5f9b9a78bb485ef7fcfa9b5112c30/wiki/pages/model-trainer-companioned-training-recipe.md#L244-L337` | HTTP 200 on 2027-01-02 |
| `https://github.com/wagner-austin/API/blob/d89684561d6b4bf14cb91a4ada6b537ef292f686/services/Model-Trainer/src/model_trainer/core/contracts/replicated_measurement.py#L351-L383` | HTTP 200 on 2027-01-02 |
| `https://github.com/wagner-austin/API/blob/d89684561d6b4bf14cb91a4ada6b537ef292f686/services/Model-Trainer/src/model_trainer/cli/cartridge_composition_sweep.py#L24-L30` | HTTP 200 on 2027-01-02 |
| `https://github.com/wagner-austin/API/blob/d89684561d6b4bf14cb91a4ada6b537ef292f686/services/Model-Trainer/src/model_trainer/cli/cartridge_companion_sweep.py` | HTTP 200 on 2027-01-02 |
| `https://github.com/wagner-austin/API/blob/d89684561d6b4bf14cb91a4ada6b537ef292f686/services/Model-Trainer/src/model_trainer/cli/cartridge_diverse_companion_sweep.py` | HTTP 200 on 2027-01-02 |
| `https://github.com/wagner-austin/API/blob/aeb9ff46cec5f9b9a78bb485ef7fcfa9b5112c30/docs/RESEARCH.md` | HTTP 200 on 2027-01-02 |
