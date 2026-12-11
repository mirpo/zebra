import { queryClient } from "./client"

export function stubApi(replies: Record<string, unknown[]>, wait = false) {
  const original = window.fetch
  const calls: { path: string; body: unknown; release: () => void }[] = []
  window.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const path = String(input).replace("/api/", "")
    const body = init?.body ? JSON.parse(String(init.body)) : undefined
    const reply = replies[path]?.shift()
    await new Promise<void>((release) => {
      calls.push({ path, body, release })
      if (!wait) {
        release()
      }
    })
    if (reply instanceof Response) {
      return reply
    }
    return new Response(JSON.stringify(reply), { headers: { "Content-Type": "application/json" } })
  }) as typeof fetch
  queryClient.clear()
  return { calls, restore: () => (window.fetch = original) }
}
