# Spoolcore dependencies (v3.5, screw test, joiner plan)

These folders are the pieces that **Spool Core v3.6 / v3.8** import, and they also hold the **ridge fit test** (v3.5 `render_explainer.py` and `build.py`).

- `v3.5/` — official v3.5 geometry (`build.py`), bed-label glyphs, `render_core.py`, and the ridge-test instruction builder (`render_explainer.py`). The 0.50 mm ridge bite used on later cores comes from this test.
- `screw-test/` — the screw fit test v2 thread (`build_screw.py`). The logged snug pair is 0.10 × 0.10 mm (lid female +0.10, male top −0.10).
- `joiner-plan/` — 70° cone stop-ring connector plan (`joiner.py`).

Earlier Spool Core versions (v1 through v3.4, and the standalone v3.6-bottom folder) are not copied here; they were superseded.
