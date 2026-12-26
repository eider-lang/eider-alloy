// What the helpers of all frameworks share: one command of the app, as state that a page can show.
export interface CommandState<T> {
  /** The last answer. It stays while the next one is on its way. */
  data?: T
  /** Why the last call failed; gone when the next one starts. */
  error?: Error
  pending: boolean
}

/**
 * Wraps `call` so that it reports through `set` and never rejects. When calls overlap, only the latest
 * counts: an earlier one that ends later changes nothing.
 */
export function runner<A extends unknown[], T>(
  call: (...args: A) => Promise<T>,
  set: (change: Partial<CommandState<T>>) => void,
) {
  let latest = 0
  return async (...args: A): Promise<void> => {
    const id = ++latest
    set({ pending: true, error: undefined })
    try {
      const data = await call(...args)
      if (id === latest) set({ data, pending: false })
    } catch (error) {
      if (id === latest) set({ error: error instanceof Error ? error : new Error(String(error)), pending: false })
    }
  }
}
