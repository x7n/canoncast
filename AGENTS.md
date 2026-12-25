# Canon Cast check-ins

Follow [Contributing](CONTRIBUTING.md) for every PR. Before publishing, review
the committed branch with `node scripts/review.mjs`, fix confirmed issues, update docs,
and run the full checks. Repeat after every change, including CI repairs.
Record findings, dispositions and evidence in the PR. Never self-certify or
skip failed or unavailable review. From trusted code, run
`node scripts/review.mjs NUMBER` immediately before merge and verify the
printed SHA. Stop on failure or open findings. Merge only with owner authorization.
