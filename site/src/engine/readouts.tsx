import { createContext, useContext } from 'react'

type SetReadouts = (values: Record<string, string | number>) => void

export const ReadoutsContext = createContext<SetReadouts>(() => {})

/**
 * Inside a Stage: returns a function that updates the readouts above the
 * stage by id. Ids must match the lesson's `readouts` list.
 *
 *   const setReadouts = useReadouts()
 *   useEffect(() => setReadouts({ window: winMs }), [winMs])
 */
export function useReadouts() {
  return useContext(ReadoutsContext)
}
