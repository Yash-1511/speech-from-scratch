# Build contract

The shared rules that let several people (and agents) build this repo at once without stepping on each other. If you need to break one, ask the maintainer first.

## Layout

```
site/              Interactive course (Vite + React + TypeScript, pnpm)
  src/engine/      Lesson engine: layout, stepper, side panel, progress, routing
  src/ui/          Shared components and the figure kit (waveforms, spectrogram canvas, iso blocks...)
  src/lessons/<module-slug>/<lesson-slug>/   One folder per lesson (see below)
  src/practice/    Practice exercises
  src/cheatsheets/ One file per module
sfs/               Python package: audio, text, models, losses, data, training, eval
notebooks/         One notebook per lesson: notebooks/<id>-<lesson-slug>.ipynb
recipes/           Runnable training recipes (tiny CTC, Parakeet fine-tune, flagship plan)
runpod/            RunPod templates and setup scripts
data/              Download and preparation scripts (never the data itself)
docs/research/     Verified facts with sources; lessons cite these, never memory
models/            Model cards for each release
```

## Lessons on the site

A lesson is a folder `site/src/lessons/<module-slug>/<lesson-slug>/` holding at least `index.tsx`, which default-exports a `Lesson` (type in `site/src/engine/types.ts`). The engine finds lessons with `import.meta.glob`, so **adding a lesson never edits a shared file**. Module order, titles and lesson order come from `site/src/engine/course.ts`, which mirrors `CURRICULUM.md` and is owned by the engine.

A `Lesson` has:
- `id` (`m01-l04`), `title`, `summary` (one sentence), `minutes`, `level`
- `youWillLearn`: 3–5 short bullets
- `steps`: 6–12 steps, each with `title`, `kind` (`concept` | `problem` | `try` | `case` | `recap`), `body` (short prose, React nodes allowed), optional `keyIdea`, optional `code` (pseudocode or Python shown in a panel)
- `Stage`: a React component that receives `{ step, stepIndex, playing }` and draws the interactive figure for that step. All motion derives from the step index plus local state; no timers that drift out of sync with the text.
- optional `readouts`: live numbers above the stage (like "Sample rate: 16 000 Hz")
- `notebook`: the path of the matching notebook

Writing rules for lesson text:
- Plain English for a curious beginner. One idea per step. Short sentences.
- Define every term the first time it appears.
- Numbers and facts about real models and datasets come from `docs/research/` with the source linked. If a fact isn't there, don't state it.
- At least one step per lesson must be interactive: the learner drags, toggles or types something and the stage reacts.

## Python package `sfs`

- Python 3.11, managed with `uv` (`uv sync`, `uv run pytest`).
- Pure PyTorch for everything the course builds by hand (features, CTC model, Conformer, decoding, WER), so learners can read every line. NeMo is used only in `recipes/parakeet-*` for production-scale runs.
- Must run on CPU and Apple MPS for the small lessons; CUDA for real training.
- Every public function has a test in `tests/`. Tests use tiny synthetic audio, never downloads.

## Notebooks

- `notebooks/<id>-<lesson-slug>.ipynb`, runnable top to bottom on a laptop CPU in under 5 minutes unless the lesson is about GPU training (then it says so in the first cell and shows the RunPod path).
- Import from `sfs`; don't paste package code into notebooks.
- Commit notebooks with outputs cleared.

## Working in parallel

- Edit only the paths your task names. A file outside them that needs changing goes back to the coordinator as a request.
- Don't add dependencies to `site/package.json` or `pyproject.toml` without asking the coordinator.
- Don't commit; the coordinator commits after reviewing each task.
- Before reporting done: `pnpm -C site build` passes for site work, `uv run pytest` passes for Python work.
