# Translation log — phases 12-13 (es)
# Format: <phase> <lesson> <status> <metric> <utc>
# OK lines: metric = es.md bytes. FAILED lines: metric = reason.
phase13 35-evidence-confidence-and-unknowns OK 43888 2026-12-03T05:40:46Z
phase13 36-rebuild-and-prove-equal OK 39287 2026-12-03T05:50:49Z
phase13 37-the-reverse-engineering-landscape FAILED timeout-600-x2 2026-12-03T06:25:00Z
phase13 38-calling-conventions-and-stack-frames OK 53537 2026-12-03T06:30:57Z
phase13 39-compiler-idioms-and-optimization FAILED timeout-600-x2 2026-12-03T06:50:00Z
phase13 40-linking-loading-and-stripped-binaries FAILED timeout-600-x2 2026-12-03T07:10:00Z
phase13 41-recovering-data-and-types FAILED timeout-600-x2 2026-12-03T07:30:00Z
phase13 42-dynamic-analysis-of-your-own-program FAILED timeout-600-x2 2026-12-03T07:43:28Z
phase13 43-bytecode-and-managed-formats FAILED timeout-600-x2 2026-12-03T08:13:00Z
phase13 44-binary-diffing-and-symbolic-execution FAILED timeout-600-x2 2026-12-03T08:43:00Z
phase13 45-ai-assisted-reverse-engineering FAILED timeout-600-x2 2026-12-03T08:56:00Z
# Post-run validation: pg_validate_es.py (extracted from changeset/i18n-es-phase-00,
# ROOT patched, run from C:\Users\chris\AppData\Local\Temp\i18n-pgvalidate\): total problems: 0 -> phase 13 0 FAIL.
# Note: single _openai call on ~20.5K protected chars exceeded 570s with zero output; small (2-word)
# calls returned in 6-8s. Likely upstream proxy throughput, possibly compounded by concurrent
# phase-05 workers sharing the same qdiv0 key. Lessons 37,39-45 need re-dispatch (longer guard or
# fewer concurrent workers).
