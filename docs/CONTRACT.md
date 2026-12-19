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
- optional `mystery` and `cliffhanger`, copied from the lesson's entry in `docs/STORY.md`. `mystery` is the opening question (at most 30 words, ending in "?"): it replaces the summary on the lesson page, as one line in the header (tinted on step 1, plain after) that opens in full on hover or focus. `cliffhanger` is the question the next lesson answers (at most 25 words, ending in "?"): it shows on the recap in a small "Next chapter" card naming the next lesson, under the step card whose Next button reads "Next chapter: …". The summary stays for search and the home page.
- Every lesson page shows where the learner's recording is on its way from air to text (Air, Numbers, Picture, Model, Text). The stage comes from the module, set in one place, `site/src/engine/journey.ts`, so a lesson never sets it.
- The recording itself ("your hello") is made in lesson 1 and kept in IndexedDB (`sfs-hello`, at most 4 s of 16 kHz mono), never uploaded. Lessons read it with `useHello()` from `site/src/engine/hello.ts` and get a built-in sample hello until the learner records one; only lesson 1 saves it.
- `youWillLearn`: 3–5 short bullets, shown in the "You'll learn" tab of the card at the foot of the step column; they tick off as the learner moves through the steps.
- `steps`: 6–12 steps (fields below), or up to 14 when the lesson has `check` or `myth` steps, since those are short
- `Stage`: a React component that receives `{ step, stepIndex, playing }` and draws the interactive figure for that step. All motion derives from the step index plus local state; no timers that drift out of sync with the text.
- optional `readouts`: live numbers as chips floating over the top left edge of the stage card, beside Replay and Pause (like "Sample rate 16 000 Hz"): the label over the value, with a bar in the readout's `tone`. `tone` is optional and defaults by position in the list: blue, amber, green, violet. A readout is hidden while its value is `'—'` or empty, and one whose value differs from the previous step shows its value in the tone's ink, so keep to the 3–4 numbers that change in this lesson (five fit one row at 1280 px).
- optional `legend: { label, tone, shape? }[]`: keys for the figure's colours, floating over the bottom-left edge of the stage card. `tone` is one of the DESIGN.md tones; `shape` is `'dot'` (default), `'square'` or `'ring'`, so the legend never relies on colour alone. A step's own `legend` replaces the lesson's on that step (an empty list hides it). The legend hides with the figure on a check step.
- `notebook`: the path of the matching notebook. The "Build it" card, which links it on GitHub and in Colab and asks for a star, shows only on the recap step.

Each step has:
- `title`: an action or finding ("Slide the window and stack the bars"), not a topic noun ("Stacking").
- `short`: 1–3 words for the step rail ("Stack"). Falls back to `title`.
- `kind`, the step's role in the story:
  - `problem`: a concrete question, or what goes wrong without the idea. Step 1 is always `problem`.
  - `idea`: one new idea, introduced by pointing at the figure.
  - `predict`: asks the learner to guess; the next step reveals the answer. Next reads "Reveal the answer".
  - `try`: the learner drags, toggles or types and the stage reacts.
  - `case`: a real system or dataset.
  - `myth`: states a believable wrong idea a beginner holds, in the believer's voice ("A common belief: …"). The next step (`idea`, `predict`, `try` or `case`) refutes it with the figure. Next reads "See if it holds".
  - `check`: a question the learner answers from memory (fields below). The figure is covered until they answer.
  - `recap`: the last step, always.
- `body`: the prose (React nodes allowed). Limits below. Optional on `check` steps only.
- optional `aside: { label, body }`, one quiet note under the body. `label` is `'Needs'` (a precondition), `'So'` (a consequence), `'Good to know'` (a real-world number, from `docs/research/`) or `'Watch out'` (a common mistake). It must add something the body does not say; leave it out when there is nothing to add.
- optional `changed: { op, text }[]`, the "What changed" list at the bottom of the step card: what this step did to the figure. `op` is `'+'` added, `'~'` changed (write before → after: "Window 25 ms → 32 ms") or `'-'` removed.
- optional `choices: string[]`, only on a `predict` step: answers the learner taps to commit to a guess before revealing. No scoring. The question itself goes in `body`. The next step shows "You guessed: …".
- optional `code`: pseudocode or Python shown in the "Python" (or "Pseudocode", or `code.title`) tab of the card at the foot of the step column; on a code step the card opens on it. The card keeps one height for the whole lesson (the longest snippet or the checklist, whichever is taller), so nothing in the column moves between steps; on a short window it shrinks and scrolls inside itself.
- optional `legend`: the stage legend for this step, replacing the lesson's (see `legend` above).
- `check: { id, question, choices, answer, explain, figure? }`, only on a `check` step. `id` is a stable kebab-case name, unique in the lesson: answer history is stored under it, so keep it when the step moves. `question` is at most 30 words and must make sense on its own, because Quick review asks it again in later lessons. `choices` has 2–4 short answers; `answer` is the 0-based index of the right one; `explain` is one line on why, shown once the learner gets it. The figure and the readouts are hidden until the learner answers; set `figure: true` only when the question is about the figure.

Checks, misconceptions and review (why: retrieval practice and spacing have the strongest evidence in learning research; refutation of a named misconception has moderate evidence; points, badges and streaks lower intrinsic motivation, so there are none):
- A check gives immediate feedback: a wrong answer turns amber with "Not quite" and stays disabled, the learner retries or taps "Show the answer", and a right answer shows `explain`. Number keys 1–4 pick, Enter confirms, Enter again moves on. The same keys pick `predict` choices.
- The first answer of each visit is stored per check in localStorage (`sfs-checks-v1`, next to progress, merged across tabs like progress). Nothing leaves the browser.
- The recap shows "You answered N of M checks on the first try" with links to the missed and unanswered ones.
- The recap step card is as tall as its own text (other steps keep the tallest step's height so Back and Next stay put), and the recap shows the Next chapter card, the checks and "Build it" in place of the tabs card, so they fit the step column at 1280×800 without scrolling. Keep recap bullets short: five bullets of about 12 words fit (the course face is a wide monospace).
- Other steps share the column with the tabs card, which gives way down to its tab bar, so the tallest step card fits at 1280×800 too. Keep the longest step (body, aside and "What changed" together) near the 70-word limit, not over it.
- Quick review: when there is something to review, a small "Quick review 2" button sits at the end of the lesson's title line, with an × to dismiss it for this visit. It opens 1–2 checks from lessons the learner completed in a popover over the stage, so the lesson never moves: misses first (after an hour), then never-answered checks, then right answers older than a day, oldest first. Recently answered checks are left alone.
- Place one check after every 3–4 steps, never as step 1 or the recap. Ask for something taught a few steps back rather than the sentence just read, and only facts the lesson or `docs/research/` states. Wrong choices are the mistakes a beginner makes, not jokes.
- Use at most one `myth` per lesson, for a misconception the lesson's own figure disproves.

Writing rules for lesson text:
- Plain English for a curious beginner. One idea per step. Short sentences.
- Step bodies aim for 60 words, 70 at most, in at most 2 short paragraphs (a list counts as a paragraph). Move a third paragraph to the next step or cut it.
- At most one new term per step, in bold, introduced by pointing at the figure rather than by definition first. Define every term the first time it appears.
- Open the lesson on a concrete question in step 1's first sentences, with a number the reader can check in the figure.
- Put a `predict` step before a `try` step: ask what will happen, then let the learner do it and see.
- When the text points at part of the figure, name its colour or shape ("the blue window", "the tallest bar") so text and picture point at each other.
- The recap has 3–5 bullets, each pointing at a state of the figure the learner has seen ("At 4 ms the taps were sharp and the notes blurred").
- Numbers and facts about real models and datasets come from `docs/research/` with the source linked. If a fact isn't there, don't state it.
- At least one step per lesson must be interactive: the learner drags, toggles or types something and the stage reacts.

`site/src/engine/lessonLint.test.ts` checks these rules. They run on every lesson: valid kinds, `choices` only on predict steps, `check` only on check steps with a kebab-case unique `id`, 2–4 distinct choices, a valid `answer`, an `explain` and a question of at most 30 words, a body on every other step, code highlights inside the snippet, 6–12 steps (14 with checks or myths), a myth followed by an idea/predict/try/case step, step 1 `problem`, last step `recap`, at least one `predict`, ≤70 words, ≤2 paragraphs, ≤1 bold term, `short` present, ≤3 words and short enough to fit its rail column, and when present a `mystery` of ≤30 words and a `cliffhanger` of ≤25 words, each ending in "?". Check spacing (no more than 4 steps in a row without a check, once a lesson has one) is a soft rule for now: it prints a warning. `STRICT_CHECKS` in the lint file turns it into a failure, and requires checks in every lesson, after the content phase. After writing or rewriting a lesson, run `pnpm -C site exec vitest run src/engine/lessonLint.test.ts`; each failure names the lesson, the step and the rule. `site/src/lessons/sound/spectrograms/` is the worked example. Practice exercises and cheatsheets link to steps by number and exact title with `see(...)`: when a rewrite renames or moves a step, update those links too (`pnpm -C site test` lists the stale ones).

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

## Lesson page layout (desktop, at least 861 px wide and 640 px tall)

The stage column is exactly the window under the top bar and never scrolls; the figure gets what the rest leaves.

- **Header, two lines.** Line 1: crumb (`01 Sound · 4/5`), title, the three chips and Quick review. Line 2: the summary or `mystery` on one line (the full text opens over the stage on hover or focus) and the Journey dots (their note opens on hover or focus). Journey, Quick review and the chips stay.
- **Stage card.** Readout chips and Replay/Pause float over the card's top edge and the legend over its bottom-left, each on a soft paper fade. The figure slot (`.stage-figure`) spans the whole card. The overlays' heights are `--stage-inset-top` and `--stage-inset-bottom` on the card, and `useStageBox()` gives a figure `{ width, height, insetTop, insetBottom }`. A figure keeps its content between the insets: ordinary figures get them as padding from the engine; an `IsoStage` with `fit` that is alone in the slot fills it and frames its content into the clear band (docs/KIT.md).
- **Step rail card, one row.** "In this lesson · 3/13" over the current step's title (or the hovered or focused one), then one numbered dot per step. Step labels (`short`) show in the dots' tooltips and the caption; they no longer take a row.
- **Under 861 px wide or 640 px tall** the overlays return to normal flow (readouts and buttons above the figure, legend below), the insets are 0, and the header and rail wrap.
