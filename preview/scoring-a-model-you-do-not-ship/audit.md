# Audit: scoring-a-model-you-do-not-ship

Claim-by-claim verification of `index.html` against archived `wagner-austin/API` code and private run notes.
Audited 2027-01-02 UTC.

## Result and facts

| claim | source | verdict |
|---|---|---|
| Training code saved the model at epoch 17 (best validation), continued 3 more epochs to epoch 20, and scored the version still in memory | Private run notes (2026-08-25) | supported |
| Built with Python, PyTorch, GPT-2, Slurm, pinned container images; archived with monorepo | `services/Model-Trainer` at `d89684561d6b4bf14cb91a4ada6b537ef292f686` | supported |

## The fix and the test

| claim | source | verdict |
|---|---|---|
| Reloads saved model before scoring; test trains on 12 lines for 30 epochs and fails if the last epoch is the best or if weights in memory differ from saved weights | `base_trainer.py#L144-L154`, `base_trainer_checkpoints.py#L89-L99`, `reload.py`, and `test_base_trainer_best_checkpoint.py#L275-L312` at `d89684561d6b4bf14cb91a4ada6b537ef292f686` | supported |

## Checking the fix on the cluster

| claim | source | verdict |
|---|---|---|
| On August 26, 2026 holdout rerun, `best_checkpoint_restored` logged 3 seconds before test loss 0.8623 (vs 0.8634 before); no-holdout run skipped restore cleanly; 0.0011 difference not credited to the fix because runtime environment also changed | Private run notes (2026-08-25 and 2026-08-26) | supported |

## Links

| link | status |
|---|---|
| `https://github.com/wagner-austin/API/blob/d89684561d6b4bf14cb91a4ada6b537ef292f686/services/Model-Trainer/src/model_trainer/core/services/training/base_trainer.py#L144-L154` | HTTP 200 on 2027-01-02 |
| `https://github.com/wagner-austin/API/blob/d89684561d6b4bf14cb91a4ada6b537ef292f686/services/Model-Trainer/src/model_trainer/core/services/training/base_trainer_checkpoints.py#L89-L99` | HTTP 200 on 2027-01-02 |
| `https://github.com/wagner-austin/API/blob/d89684561d6b4bf14cb91a4ada6b537ef292f686/services/Model-Trainer/src/model_trainer/core/services/training/reload.py` | HTTP 200 on 2027-01-02 |
| `https://github.com/wagner-austin/API/blob/d89684561d6b4bf14cb91a4ada6b537ef292f686/services/Model-Trainer/tests/test_base_trainer_best_checkpoint.py#L275-L312` | HTTP 200 on 2027-01-02 |
| `https://github.com/wagner-austin/API/blob/d89684561d6b4bf14cb91a4ada6b537ef292f686/services/Model-Trainer/tests/test_reload_shipped_weights.py` | HTTP 200 on 2027-01-02 |
