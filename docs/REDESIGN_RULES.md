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
