import { toast } from "sonner"

export { toast }

export async function readApiError(res: Response): Promise<string> {
  const fallback = `Request failed (${res.status})`
  const text = await res.text().catch(() => "")
  try {
    const { message } = JSON.parse(text)
    if (Array.isArray(message)) return message.join(", ")
    return typeof message === "string" && message ? message : fallback
  } catch {
    return text && text.length < 200 && !text.startsWith("<") ? text : fallback
  }
}

export async function ensureOk(res: Response): Promise<Response> {
  if (!res.ok) throw new Error(await readApiError(res))
  return res
}

export function notifyError(title: string, err?: unknown, id?: string) {
  const description = err instanceof Error && err.message ? err.message : undefined
  toast.error(title, { description, id: id ?? title })
}
