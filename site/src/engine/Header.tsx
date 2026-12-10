import { useRoute } from './router'
import { toggleTheme, useTheme } from './theme'
import './sections.css'

interface HeaderProps {
  onSearch: () => void
  /** Shown on narrow screens, where the course tree is a drawer. */
  onOpenTree?: () => void
}

const NAV = [
  { href: '#/', label: 'Learn', section: null },
  { href: '#/practice', label: 'Practice', section: 'practice' },
  { href: '#/cheatsheets', label: 'Cheatsheets', section: 'cheatsheets' },
  { href: '#/blueprints', label: 'Blueprints', section: 'blueprints' },
] as const

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)

export function Header({ onSearch, onOpenTree }: HeaderProps) {
  const theme = useTheme()
  const route = useRoute()
  const current = route.name === 'section' ? route.section : null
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
      <nav className="top-nav" aria-label="Sections">
        {NAV.map(n => (
          <a key={n.label} href={n.href} className="top-nav-link" aria-current={n.section === current ? 'page' : undefined}>
            {n.label}
          </a>
        ))}
      </nav>
      <div className="header-spacer" />
      <button type="button" className="search-btn" onClick={onSearch} aria-label="Search the course" aria-keyshortcuts={isMac ? 'Meta+K' : 'Control+K'}>
        <span aria-hidden="true">⌕</span>
        <span className="search-btn-text">Search the course</span>
        <kbd>{isMac ? '⌘K' : 'Ctrl K'}</kbd>
      </button>
      <button type="button" className="icon-btn" onClick={toggleTheme} aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}>
        <span aria-hidden="true">{theme === 'dark' ? '☀' : '☾'}</span>
      </button>
    </header>
  )
}
