import { useContext } from 'react'
import { WriteContext } from './writeContext.js'

export function useWrite() {
  const ctx = useContext(WriteContext)
  if (!ctx) throw new Error('useWrite must be used inside WriteProvider')
  return ctx
}
