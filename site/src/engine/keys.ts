import { useEffect, useRef } from 'react'

/** True when a key press belongs to a form control or a widget that uses arrow keys itself. */
export function isTypingTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable) return true
  const tag = target.tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true
  const role = target.getAttribute('role')
  return role === 'slider' || role === 'radio' || role === 'textbox' || role === 'listbox'
}

/** Listen for keys on the window. The handler sees the latest props without re-subscribing. */
export function useWindowKeys(handler: (e: KeyboardEvent) => void) {
  const ref = useRef(handler)
  ref.current = handler
  useEffect(() => {
    const on = (e: KeyboardEvent) => ref.current(e)
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [])
}
