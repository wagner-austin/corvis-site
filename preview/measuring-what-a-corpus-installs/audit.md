# Audit: measuring-what-a-corpus-installs

Claim-by-claim verification of `index.html` against archived `wagner-austin/API` commits/files and private evaluation notes.
Audited 2027-01-02 UTC.

## Result and facts

| claim | source | verdict |
|---|---|---|
| Withdrew topic-label claim (+0.36 percentage points, indistinguishable from chance) | Private evaluation notes and per-item outcome files (2026-08-17, recomputed 2026-09-14) | supported |
| Built with Python, PyTorch, GPT-2, Slurm; archived with monorepo | `services/Model-Trainer` at `d89684561d6b4bf14cb91a4ada6b537ef292f686` | supported |

## What changed accuracy and what did not

| claim | source | verdict |
|---|---|---|
| 2,627 four-choice numeric questions; plain GPT-2 scored 52.3% vs 25.0% random baseline | Private evaluation notes (1,374 / 2,627 = 52.303%) | supported |
| Trained GPT-2 three times with topic labels and three times without them, and tested all six runs on the same 2,627 questions; question-by-question comparison within each pair could not distinguish +0.36 points from chance | Private evaluation notes and per-item outcome files | supported |
| Adding 7:1 web text lowered accuracy by 6.14 points vs notes alone; training on sentence-shuffled copies raised accuracy by 2.94 points vs the topic-labeled diluted version | Private evaluation notes and per-item outcome files | supported |

## How the same file ended up in all three sets

| claim | source | verdict |
|---|---|---|
| Single-file splitter returned same file as train/val/test affecting 91 test fixtures; fixed in `3ce75c2f0` (2026-08-20) with disjoint-partition test | `wagner-austin/API` commit `3ce75c2f07a2525250eda7d29e997faaf6fdd147`, `dataset_builder.py#L139-L160`, `test_corpus_and_dataset_edges.py#L107-L125` | supported |

## Links

| link | status |
|---|---|
| `https://github.com/wagner-austin/API/blob/d89684561d6b4bf14cb91a4ada6b537ef292f686/services/Model-Trainer/src/model_trainer/core/services/training/dataset_builder.py#L139-L160` | HTTP 200 on 2027-01-02 |
| `https://github.com/wagner-austin/API/blob/d89684561d6b4bf14cb91a4ada6b537ef292f686/services/Model-Trainer/tests/test_corpus_and_dataset_edges.py#L107-L125` | HTTP 200 on 2027-01-02 |
| `https://github.com/wagner-austin/API/commit/3ce75c2f07a2525250eda7d29e997faaf6fdd147` | HTTP 200 on 2027-01-02 |
| `https://arxiv.org/abs/2501.01956` | HTTP 200 on 2027-01-02 |
| `https://arxiv.org/abs/2309.14316` | HTTP 200 on 2027-01-02 |
