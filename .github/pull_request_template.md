## What this changes

<!-- One or two sentences. Link the issue it closes, if any. -->

## Checklist

- [ ] The PR changes only what the description says.
- [ ] `pnpm -C site build` and `pnpm -C site test` pass (site changes).
- [ ] `uv run pytest` passes (Python changes).
- [ ] New or changed facts are in `docs/research/` with a source and a date, and the lesson cites the file.
- [ ] Lessons: every step works with the keyboard, in light and dark themes, at phone width (390 px) and with reduced motion on.
- [ ] Notebooks: run top to bottom on a laptop CPU, outputs cleared, path matches the lesson.
- [ ] No new dependencies, or the issue that agreed to them is linked.
- [ ] No secrets, datasets or model weights committed.

See [CONTRIBUTING.md](../CONTRIBUTING.md) for details.
