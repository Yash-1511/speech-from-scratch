# Contributing

Thank you for helping. Fixes, new lessons, practice exercises, notebooks and fact checks are all welcome. By contributing you agree that your code is released under MIT and your lesson content under CC BY 4.0 (see the licence section of the [README](README.md)), and you agree to follow the [Code of Conduct](CODE_OF_CONDUCT.md).

Two documents hold the rules. This page summarises them, but they win if the two ever disagree:

- [docs/CONTRACT.md](docs/CONTRACT.md): the repo layout and the rules for every part of it.
- [docs/LESSON_AUTHORING.md](docs/LESSON_AUTHORING.md): how to write a lesson for the site, with the full figure kit.

For anything bigger than a fix, open an issue first (there is a "New lesson idea" template), so nobody builds the same thing twice.

## Dev commands

```bash
# Site (Vite + React + TypeScript)
pnpm -C site install
pnpm -C site dev          # http://localhost:5173/
pnpm -C site build        # type check + production build
pnpm -C site test         # vitest

# Python package, tests and notebooks (Python 3.11, uv)
uv sync                                   # sfs + dev tools
uv sync --extra notebooks --extra serve   # add Jupyter and the module 10 extras
uv run pytest
uv run jupyter lab notebooks/
```

On a laptop, `OMP_NUM_THREADS=2 MKL_NUM_THREADS=2 uv run pytest` keeps the machine usable while the tests run.

## Add a lesson

A lesson has two halves: an interactive page on the site and a notebook. It is listed in [CURRICULUM.md](CURRICULUM.md), which gives its id (`m01-l04`), module slug and lesson slug.

1. Create `site/src/lessons/<module-slug>/<lesson-slug>/index.tsx`. It default-exports a `Lesson` (type in `site/src/engine/types.ts`): `id`, `title`, a one-sentence `summary`, `minutes`, `level`, 3 to 5 `youWillLearn` bullets, 6 to 12 `steps`, a `Stage` component and the `notebook` path.
2. Put the figure in `Stage.tsx` next to it, with one scene per step. Derive all motion from the step index and from state the learner controls. No free-running timers.
3. At least one step is `kind: 'try'`: the learner drags, toggles, records or types and the stage reacts.
4. Build figures from the kit in `site/src/ui/` first. If the kit lacks something, build it in your lesson folder and say so in the PR. Do not edit `site/src/ui/` or `site/src/engine/` from a lesson PR.
5. The engine finds lessons by folder, so **adding a lesson never edits a shared file.** A brand-new lesson that is not in `CURRICULUM.md` also needs an entry in `site/src/engine/course.ts`. Propose that in an issue first.

The reference lesson is `site/src/lessons/sound/spectrograms/` (m01-l04). Copy its shape.

### Writing rules

- Plain English for a curious beginner. One idea per step. Short sentences, at most 25 words.
- Define every term the first time it appears, and mark it with `<b>`.
- No em dashes, en dashes or semicolons in lesson prose. No contractions.
- Avoid the words on the list in `.claude/skills/course-style/references/plain-english.md`.
- Describe colour so it reads in both themes: "stronger colour", not "darker".

## Add a practice exercise

Practice exercises are short problems: "Pick a fix", "Spot the weak point" or "Make the call".

1. Add a line to `site/src/practice/catalog.ts` with an `id`, `title`, `module` slug, `minutes`, `kind` (`fix`, `spot` or `pick`) and a one-line `teaser`. Its place in the list is its place on the page.
2. Create `site/src/practice/exercises/<id>.tsx`. It default-exports an `Exercise` (type in `site/src/practice/types.ts`): a `situation`, one-line `ask`, `options` each with a `verdict` (`right`, `partly` or `wrong`) and a `why`, a `Figure` that reacts to the learner's choice, a `takeaway`, and `see` links to the lesson steps it practises.
3. `pnpm -C site test` checks that every catalog entry has an exercise file, that each takes 2 to 4 minutes, and that each has a right answer, unique options and lesson links.

The writing and sourcing rules for lessons apply here too.

## Add or change a notebook

- One notebook per lesson: `notebooks/<id>-<lesson-slug>.ipynb`. The path must match `notebook` in the lesson.
- It runs top to bottom on a laptop CPU in under 5 minutes. If it needs a GPU, its first cell says so and shows the RunPod path ([runpod/README.md](runpod/README.md)). Cells that need a GPU check for one and skip themselves without it.
- If the whole notebook cannot run without a GPU, tag its first cell `gpu-only` (cell metadata tags), or put `<!-- gpu-only -->` in it. The scheduled notebook check skips those notebooks. No notebook is marked this way today.
- It opens in Google Colab: put the "Open in Colab" badge under the title and, if the notebook uses `sfs` or files from the repo, the Colab setup cell after it. Copy both from a notebook in the same module.
- Import from `sfs`. Do not paste package code into a notebook. If you need a new function, add it to `sfs/` with a test.
- No downloads unless the notebook says so up front and keeps them small.
- Anything that starts child processes (servers, multiprocessing, DDP demos) must join or terminate them before the cell ends.
- **Commit notebooks with outputs cleared.** For example: `uv run jupyter nbconvert --clear-output --inplace notebooks/<file>.ipynb`.

## Change the `sfs` package

- Pure PyTorch for everything the course builds by hand, so learners can read every line. NeMo is used only in `recipes/parakeet-indic` and `recipes/multilingual`.
- It must run on CPU and Apple MPS for the small lessons.
- Every public function has a test in `tests/`. Tests use tiny synthetic audio and never download anything.
- List new public names in [sfs/README.md](sfs/README.md).
- Do not add dependencies to `pyproject.toml` or `site/package.json` without asking in an issue first.

## Facts must be sourced

Any number or claim about a real model, dataset, licence or price lives in [`docs/research/`](docs/research/README.md) first, with a link to its source and the date it was checked. Lessons, notebooks and model cards cite the file. They never state a number from memory.

- If the fact you need is not in `docs/research/`, add it there in the same PR, with the source link and the date you read it.
- If sources disagree, or a fact is not public, write that down. Do not pick one quietly.
- Each research file ends with a **Could not verify** list. Read it before you cite a number.
- Estimates are labelled as estimates, with the arithmetic shown.

Found a wrong number? Open a "Factual error" issue with a link to the correct source.

## Pull request checklist

- [ ] The PR changes only what its description says.
- [ ] `pnpm -C site build` and `pnpm -C site test` pass (site changes).
- [ ] `uv run pytest` passes (Python changes).
- [ ] New or changed facts are in `docs/research/` with a source and a date, and the lesson cites the file.
- [ ] Lessons: every step works with the keyboard, in light and dark themes, at phone width (390 px) and with reduced motion on.
- [ ] Notebooks: runs top to bottom on a laptop CPU, outputs cleared, path matches the lesson.
- [ ] No new dependencies, or the issue that agreed to them is linked.
- [ ] No secrets, datasets or model weights committed.
