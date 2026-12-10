import { useEffect } from 'react'

export function NotFound({ path }: { path: string }) {
  useEffect(() => {
    document.title = 'Not found · Speech From Scratch'
  }, [])
  return (
    <main id="main" tabIndex={-1} className="not-found">
      <div className="card">
        <p className="label">404 · no such page</p>
        <h1>Nothing at this address</h1>
        <p>
          There is no lesson at <code>#/{path}</code>. It can be a typo, or a lesson that moved.
        </p>
        <a className="btn btn-primary" href="#/">
          Go to the course home <span aria-hidden="true">→</span>
        </a>
      </div>
    </main>
  )
}
