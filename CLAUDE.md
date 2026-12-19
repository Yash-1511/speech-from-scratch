# Speech From Scratch

An open-source course that takes anyone from a raw sound wave to a multilingual speech-to-text model they trained themselves. MIT for code, CC BY 4.0 for lesson content.

- What we teach and in which order: `CURRICULUM.md`
- How the repo is laid out and the rules for working in it: `docs/CONTRACT.md`. Read it before changing anything.
- Task status: `TASKS.md`, a local file that is not in git (nor are `reports/` and `research_notes/`). Never commit them or link to them from published files.
- Facts about real models, datasets and prices live in `docs/research/` with sources. Lessons cite them; never state a number from memory.

Audience is everyone, so visuals carry the explanation. Figure skills are vendored in `.claude/skills/`:
- `isometric-explainer`: a process as an isometric machine with stations (pipelines, loops)
- `motion-figure`: slider-driven and animated lesson figures
- `blueprint-figure`: static SVG of one mechanism
- `course-style`: the plain-English and layout rules those three share
- `atlas-figures` (Colorfigures, Anatomy, Minicharts...): physical objects you can turn and see inside

atlas-figures: allowed (preferred treatment: Colorfigures)

On the site, figures are React components that use the shared kit in `site/src/ui/`. Use the skills for their method and visual grammar, then build the result as a component, not as a standalone HTML page.

## Testing on this machine
Never start Chrome, headless Chrome, Playwright or Puppeteer: they use too much of the maintainer's memory. For visual checks, use the BrowserOS neo browser if it responds. If it doesn't, skip screenshots and rely on `pnpm -C site build`, `pnpm -C site test`, unit tests and reading the code, and say which visual checks were skipped. Stop any dev server (`pnpm dev`) you started before you finish.

Keep the machine responsive (16 GB laptop shared with other work):
- Run Python, pytest and notebooks with `OMP_NUM_THREADS=2 MKL_NUM_THREADS=2`, one at a time.
- Close every BrowserOS tab you open as soon as you've checked it.
- Anything that starts child processes (DDP demos, servers, multiprocessing) must join or terminate them before the cell or test ends.

Edit files with the Edit/Write tools, not heredoc or inline scripts that rewrite files. Keep shell commands short, use absolute paths, and don't start them with `cd`: compound heredoc commands stall unattended runs on a permission prompt.
