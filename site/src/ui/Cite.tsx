import { Fragment } from 'react'
import { SOURCES, type SourceKey } from './sources'

/** Links to the original sources of a fact, quietly, inline: "(nvidia/parakeet-tdt-0.6b-v3 ↗)". */
export function Cite({ to, bare = false }: { to: SourceKey[]; bare?: boolean }) {
  const links = to.map((key, i) => {
    const [label, url] = SOURCES[key]
    return (
      <Fragment key={key}>
        {i > 0 && ', '}
        <a href={url} target="_blank" rel="noreferrer">{label}<span aria-hidden="true"> ↗</span></a>
      </Fragment>
    )
  })
  return <span className="kit-cite">{bare ? links : <>({links})</>}</span>
}
