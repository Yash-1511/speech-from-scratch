import { Fragment } from 'react'

/** Render curriculum text, turning `backtick` spans into <code>. */
export function Inline({ text }: { text: string }) {
  return (
    <>
      {text.split(/(`[^`]+`)/).map((part, i) => (part.startsWith('`') && part.endsWith('`') ? <code key={i}>{part.slice(1, -1)}</code> : <Fragment key={i}>{part}</Fragment>))}
    </>
  )
}

/** Curriculum text with the backticks removed, for plain-text places such as search results. */
export const plain = (text: string) => text.replace(/`/g, '')
