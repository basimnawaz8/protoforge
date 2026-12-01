import type { ReactElement } from 'react'

/** Lazily imported: maps each Phosphor icon to a loader for its path definitions. */
export const loaders = import.meta.glob<{ default: Map<string, ReactElement> }>(
  '../../../node_modules/@phosphor-icons/react/dist/defs/*.es.js',
)
