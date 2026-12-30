"use client"

import { useCallback, useEffect, useState } from "react"
import { Calendar, Loader2, Plug, Unplug } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { useApiClient } from "@/lib/api"

type IntegrationStatus = {
  googleCalendar: {
    connected: boolean
    expiresAt: string | null
    updatedAt: string | null
  }
}

type McpTool = {
  name: string
  description?: string
}

export default function IntegrationsPage() {
  const { apiFetch } = useApiClient()
  const [status, setStatus] = useState<IntegrationStatus | null>(null)
  const [tools, setTools] = useState<McpTool[]>([])
  const [testResult, setTestResult] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [connecting, setConnecting] = useState(false)
  const [testing, setTesting] = useState(false)
  const [disconnecting, setDisconnecting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const connected = Boolean(status?.googleCalendar.connected)

  const readError = async (res: Response) => {
    const text = await res.text()
    try {
      const parsed = JSON.parse(text)
      return parsed.message || text
    } catch {
      return text || `Request failed (${res.status})`
    }
  }

  const load = useCallback(async (initialError: string | null = null) => {
    setError(initialError)
    try {
      const statusRes = await apiFetch("/integrations")
      if (!statusRes.ok) {
        throw new Error(await readError(statusRes))
      }
      const nextStatus = (await statusRes.json()) as IntegrationStatus
      setStatus(nextStatus)

      if (nextStatus.googleCalendar.connected) {
        const toolsRes = await apiFetch("/integrations/google-calendar/tools")
        if (!toolsRes.ok) {
          throw new Error(await readError(toolsRes))
        }
        const payload = (await toolsRes.json()) as { tools: McpTool[] }
        setTools(payload.tools ?? [])
      } else {
        setTools([])
        setTestResult(null)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load integrations")
    } finally {
      setLoading(false)
    }
  }, [apiFetch])

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const oauthError = params.get("error")
    load(oauthError ? `Google Calendar connect failed: ${oauthError}` : null)
  }, [load])

  const handleConnect = async () => {
    setConnecting(true)
    setError(null)
    try {
      const res = await apiFetch("/integrations/google-calendar/connect")
      if (!res.ok) {
        throw new Error(await readError(res))
      }
      const payload = (await res.json()) as { url: string }
      window.location.href = payload.url
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start Google connect")
      setConnecting(false)
    }
  }

  const handleTest = async () => {
    setTesting(true)
    setError(null)
    try {
      const res = await apiFetch("/integrations/google-calendar/test", {
        method: "POST",
      })
      if (!res.ok) {
        throw new Error(await readError(res))
      }
      setTestResult(JSON.stringify(await res.json(), null, 2))
    } catch (err) {
      setError(err instanceof Error ? err.message : "Calendar MCP test failed")
    } finally {
      setTesting(false)
    }
  }

  const handleDisconnect = async () => {
    setDisconnecting(true)
    setError(null)
    try {
      const res = await apiFetch("/integrations/google-calendar", {
        method: "DELETE",
      })
      if (!res.ok) {
        throw new Error(await readError(res))
      }
      setTestResult(null)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to disconnect")
    } finally {
      setDisconnecting(false)
    }
  }

  return (
    <div className="flex flex-col gap-6 p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">Integrations</h2>
          <p className="text-muted-foreground">
            Connect Google Calendar over MCP, then test tools from this page.
          </p>
        </div>
        <Plug className="size-8 text-muted-foreground" />
      </div>

      {error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </div>
      )}

      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-4">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Calendar className="size-4" />
                Google Calendar
              </CardTitle>
              <CardDescription>
                {connected
                  ? "Connected. Tools are loaded from Calendar MCP."
                  : "Sign in with Google to let the agent use Calendar tools later."}
              </CardDescription>
            </div>
            {connected ? (
              <Button
                variant="outline"
                onClick={handleDisconnect}
                disabled={disconnecting}
              >
                {disconnecting ? <Loader2 className="animate-spin" /> : <Unplug />}
                Disconnect
              </Button>
            ) : (
              <Button onClick={handleConnect} disabled={connecting || loading}>
                {connecting && <Loader2 className="animate-spin" />}
                Connect
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading…</p>
          ) : connected ? (
            <>
              <div>
                <p className="mb-2 text-sm font-medium">Available tools</p>
                {tools.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No tools returned.</p>
                ) : (
                  <ul className="space-y-2">
                    {tools.map((tool) => (
                      <li key={tool.name} className="rounded-lg border p-3">
                        <p className="font-medium">{tool.name}</p>
                        {tool.description && (
                          <p className="mt-1 text-sm text-muted-foreground">
                            {tool.description}
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <Button onClick={handleTest} disabled={testing}>
                {testing && <Loader2 className="animate-spin" />}
                Test list_calendars
              </Button>
              {testResult && (
                <pre className="max-w-full whitespace-pre-wrap wrap-anywhere rounded-lg border bg-muted/40 p-3 text-xs">
                  {testResult}
                </pre>
              )}
            </>
          ) : (
            <p className="text-sm text-muted-foreground">
              Not connected yet.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
