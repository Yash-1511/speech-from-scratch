# Rules for Wave 4 (Workbench paper redesign) workers

Read these first: `CLAUDE.md`, `docs/CONTRACT.md`, `docs/DESIGN.md` (the spec you build to), and `TASKS.md` (Wave 4).

- Branch `redesign/workbench-paper`, shared workspace. Other workers edit other paths at the same time. **Edit only the paths your task owns.** If a file outside them needs a change, `ask` the coordinator; don't edit it.
- No new dependencies in `site/package.json`. `lucide-react` is available for icons.
- Don't commit. The coordinator reviews and commits each task.
- Colours only through the variables in `site/src/styles/tokens.css` (names in `docs/DESIGN.md`). No hex values in components or lesson CSS.
- Keep behaviour: keyboard keys, checks, predict choices, readouts reset per step, reduced motion, the fit-to-window figure scaling, mobile layout under 860 px. Lesson text keeps passing `lessonLint`.
- When a lesson's text names a figure colour or shape ("the blue window", "the tallest bar"), the figure must still match it. If you change a colour, update that sentence (lesson text is yours only if your task owns the lesson).
- **A dev server is already running at http://localhost:5199** (Vite, hot reload). Don't start another one, and never stop it.
- Visual checks: use the BrowserOS neo MCP tools (`mcp__neo-mcp-fork__*`, prefer `run`) if they respond. Check light and dark (`localStorage.setItem('sfs-theme','dark')` then reload) at 1440×900 and 1280×800. Close every tab you open when you're done. **Never start Chrome, headless Chrome, Playwright or Puppeteer.** If neo doesn't respond, skip screenshots and say which checks you skipped.
- Machine: 16 GB, shared. Run one heavy command at a time; no watch modes.
- Before reporting done: `pnpm -C site build` and `pnpm -C site test` pass. Report: files changed, what you checked visually (pages, themes, sizes), anything left open, and requests for files you don't own.

## Known issues for lesson workers (from T1)
- The spectrogram heat ramp is now paper → amber → orange → rust → plum (light) and near-black → plum → rust → amber → cream (dark). Lesson text that names spectrogram colours ("bright yellow", "dark blue") must be checked against it.
- At 1280×800 some figures are taller than the stage even at the 0.6 minimum scale, and some side columns overflow. Every step in your lessons must fit 1280×800 with no page, stage or side-column scroll.
- Use the kit polish (pill labels, object anchors so wires meet objects, larger labels) once it lands: re-read docs/KIT.md when you start.
- Named by T1, per lesson: transducer recap side column +36 px and encoder-decoder step 2 +25 px (T5); conformer recap +56 px, fastconformer recap +80 px, transformer-encoder +2 px, fastconformer step 2 figure 210 px too tall, data/filtering figure 116 px too tall (T6); indic recap +10 px (T7); build/evaluate figure 108 px too tall (T8).

## Figure checks (from coordinator review)
1. Size: the machine fills the stage. Its bounding box covers at least ~70% of the stage width (or height, if the stage is tall), not a small cluster in the middle with empty canvas around it. Use IsoStage `fit` or IsoBounds.
2. Text: every SVG text in the figure renders at 11 px or more at 1440x900 (measure with getBoundingClientRect on text nodes). Pills and step numbers too.
3. No overlap: wires never cross through a pill or label (route them behind, or move the pill), captions never sit on top of figure parts, and pills don't collide.
Examples of failures: #/training/multi-gpu/3 (machine in the middle third; wires cross out 'the batch'; the caption overlaps the GPU 0-3 pills) and #/case-studies/whisper/3 (the 7-stage cleaning pipeline is tiny, labels ~8 px).
Check every step of every lesson you own, in light and dark, at 1440x900 and 1280x800.
