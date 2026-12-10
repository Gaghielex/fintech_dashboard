import { createContext, useContext } from 'react'

/** @type {React.Context<{ openGuidedUpdate: () => void, canGuidedUpdate: boolean }>} */
export const GuidedUpdateContext = createContext({ openGuidedUpdate: () => {}, canGuidedUpdate: false })

export function useGuidedUpdate() {
  return useContext(GuidedUpdateContext)
}
