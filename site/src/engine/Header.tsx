import { toggleTheme, useTheme } from './theme'

interface HeaderProps {
  onSearch: () => void
  /** Shown on narrow screens, where the course tree is a drawer. */
  onOpenTree?: () => void
}

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)

export function Header({ onSearch, onOpenTree }: HeaderProps) {
  const theme = useTheme()
  return (
    <header className="site-header">
      {onOpenTree && (
        <button type="button" className="icon-btn tree-toggle" onClick={onOpenTree} aria-label="Open the course outline">
          <span aria-hidden="true">☰</span>
        </button>
      )}
      <a href="#/" className="logo" aria-label="Speech From Scratch, home">
        <svg viewBox="0 0 32 32" width="26" height="26" aria-hidden="true">
          <rect width="32" height="32" rx="6" className="logo-bg" />
          <path d="M4 16h3l2-7 3 14 3-18 3 20 3-14 2 5h5" className="logo-wave" />
        </svg>
        <span>
          Speech <span className="logo-accent">From Scratch</span>
        </span>
      </a>
      <div className="header-spacer" />
      <button type="button" className="search-btn" onClick={onSearch} aria-label="Search the course" aria-keyshortcuts={isMac ? 'Meta+K' : 'Control+K'}>
        <span aria-hidden="true">⌕</span>
        <span className="search-btn-text">Search lessons</span>
        <kbd>{isMac ? '⌘K' : 'Ctrl K'}</kbd>
      </button>
      <button type="button" className="icon-btn" onClick={toggleTheme} aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}>
        <span aria-hidden="true">{theme === 'dark' ? '☀' : '☾'}</span>
      </button>
    </header>
  )
}
