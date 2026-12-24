import { useCallback, useEffect, useState } from 'react'

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message)
  }
}

export async function api<T = void>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const form = body instanceof FormData
  let res: Response
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: body === undefined || form ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : form ? body : JSON.stringify(body),
    })
  } catch {
    throw new ApiError("Can't reach the server. Check your connection and try again.", 0)
  }
  if (res.status === 204) return undefined as T
  const data = await res.json().catch(() => null)
  if (!res.ok) throw new ApiError(data?.error ?? 'Something went wrong on the server', res.status)
  return data as T
}

export const message = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong')

/** Loads a GET endpoint. A null path loads nothing. */
export function useApi<T>(path: string | null) {
  const [state, setState] = useState<{ path: string | null; data?: T; error?: ApiError }>({ path })
  const [turn, setTurn] = useState(0)
  useEffect(() => {
    if (path === null) return
    let current = true
    api<T>(path).then(
      (data) => current && setState({ path, data }),
      (error: ApiError) => current && setState({ path, error }),
    )
    return () => { current = false }
  }, [path, turn])
  const reload = useCallback(() => setTurn((n) => n + 1), [])
  // Ignore the previous path's result while the next one loads.
  return state.path === path ? { ...state, reload } : { path, data: undefined, error: undefined, reload }
}

export function useTitle(title: string | undefined) {
  useEffect(() => { if (title) document.title = title }, [title])
}
