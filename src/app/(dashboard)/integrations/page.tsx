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
import { notifyError, readApiError as readError, toast } from "@/lib/notify"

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

  const connected = Boolean(status?.googleCalendar.connected)

  const load = useCallback(async () => {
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
      notifyError("Failed to load integrations", err)
    } finally {
      setLoading(false)
    }
  }, [apiFetch])

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const oauthError = params.get("error")
    const oauthConnected = params.get("connected")
    if (oauthError) {
      toast.error("Google Calendar connection failed", {
        id: "oauth",
        description:
          oauthError === "access_denied"
            ? "Access was denied on the Google consent screen."
            : "Please try connecting again.",
      })
    } else if (oauthConnected === "google_calendar") {
      toast.success("Google Calendar connected", { id: "oauth" })
    }
    if (oauthError || oauthConnected) {
      window.history.replaceState(null, "", window.location.pathname)
    }
    load()
  }, [load])

  const handleConnect = async () => {
    setConnecting(true)
    try {
      const res = await apiFetch("/integrations/google-calendar/connect")
      if (!res.ok) {
        throw new Error(await readError(res))
      }
      const payload = (await res.json()) as { url: string }
      toast.info("Redirecting to Google…", { id: "oauth" })
      window.location.href = payload.url
    } catch (err) {
      notifyError("Failed to start Google connect", err)
      setConnecting(false)
    }
  }

  const handleTest = async () => {
    setTesting(true)
    try {
      const res = await apiFetch("/integrations/google-calendar/test", {
        method: "POST",
      })
      if (!res.ok) {
        throw new Error(await readError(res))
      }
      setTestResult(JSON.stringify(await res.json(), null, 2))
      toast.success("Calendar test succeeded")
    } catch (err) {
      notifyError("Calendar MCP test failed", err)
    } finally {
      setTesting(false)
    }
  }

  const handleDisconnect = async () => {
    setDisconnecting(true)
    try {
      const res = await apiFetch("/integrations/google-calendar", {
        method: "DELETE",
      })
      if (!res.ok) {
        throw new Error(await readError(res))
      }
      setTestResult(null)
      toast.success("Google Calendar disconnected")
      await load()
    } catch (err) {
      notifyError("Failed to disconnect", err)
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
