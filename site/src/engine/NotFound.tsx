import { ArrowRight } from 'lucide-react'
import { useEffect } from 'react'
import { Icon } from '../ui/Icon'

export function NotFound({ path }: { path: string }) {
  useEffect(() => {
    document.title = 'Not found · Speech From Scratch'
  }, [])
  return (
    <main id="main" tabIndex={-1} className="not-found">
      <div className="card">
        <p className="not-found-code">404 · no such page</p>
        <h1>Nothing at this address</h1>
        <p>
          There is no lesson at <code>#/{path}</code>. It can be a typo, or a lesson that moved.
        </p>
        <a className="btn btn-primary" href="#/">
          Go to the course home <Icon icon={ArrowRight} />
        </a>
      </div>
    </main>
  )
}
