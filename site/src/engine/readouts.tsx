import { createContext, useContext } from 'react'

type SetReadouts = (values: Record<string, string | number>) => void

export const ReadoutsContext = createContext<SetReadouts>(() => {})

/**
 * Inside a Stage: returns a function that updates the readouts above the
 * stage by id. Ids must match the lesson's `readouts` list. Readouts go back
 * to the lesson defaults on every step, and the function changes with the
 * step, so list it in the effect's dependencies to set values again.
 *
 *   const setReadouts = useReadouts()
 *   useEffect(() => setReadouts({ window: winMs }), [winMs, setReadouts])
 */
export function useReadouts() {
  return useContext(ReadoutsContext)
}
