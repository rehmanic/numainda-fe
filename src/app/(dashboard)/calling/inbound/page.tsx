"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import { ensureOk, notifyError, toast } from "@/lib/notify"
import {
  PhoneIncoming,
  PhoneMissed,
  Clock,
  TrendingUp,
  Settings,
  UserCheck,
  UserX,
  Volume2,
  FileText,
  X,
  PhoneForwarded,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { useApiClient } from "@/lib/api"
import { useSoftphone } from "@/src/components/calling/softphone-provider"

interface InboundConfig {
  id: string
  greeting: string
  systemPrompt: string
  voiceId: string
  llmModel: string
  fallbackPhoneNumber: string
  isAgentAvailable: boolean
}

interface InboundStats {
  callsToday: number
  missedCalls: number
  avgWaitTimeSeconds: number
  avgDurationSeconds: number
}

interface InboundCallLog {
  id: string
  callSid: string
  status: string
  durationSeconds: number
  startedAt: string
  endedAt?: string
  recordingUrl?: string
  transcript?: string
  transferredTo?: string
  metadata?: {
    from?: string
    to?: string
  }
}

const AURA_VOICES = [
  { id: "aura-asteria-en", name: "Asteria (Female - US)" },
  { id: "aura-luna-en", name: "Luna (Female - US)" },
  { id: "aura-stella-en", name: "Stella (Female - US)" },
  { id: "aura-athena-en", name: "Athena (Female - UK)" },
  { id: "aura-hera-en", name: "Hera (Female - US)" },
  { id: "aura-orion-en", name: "Orion (Male - US)" },
  { id: "aura-arcas-en", name: "Arcas (Male - US)" },
  { id: "aura-perseus-en", name: "Perseus (Male - US)" },
  { id: "aura-angus-en", name: "Angus (Male - Ireland)" },
]

export default function InboundPage() {
  const { apiFetch } = useApiClient()
  const { status: softphoneStatus, errorMessage } = useSoftphone()

  const [config, setConfig] = useState<InboundConfig | null>(null)
  const [stats, setStats] = useState<InboundStats | null>(null)
  const [calls, setCalls] = useState<InboundCallLog[]>([])
  const [loading, setLoading] = useState(true)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [savingSettings, setSavingSettings] = useState(false)
  const [selectedCall, setSelectedCall] = useState<InboundCallLog | null>(null)

  // Edit form state
  const [formGreeting, setFormGreeting] = useState("")
  const [formPrompt, setFormPrompt] = useState("")
  const [formVoice, setFormVoice] = useState("aura-asteria-en")
  const [formModel, setFormModel] = useState("gemini-3.5-flash")
  const [formFallback, setFormFallback] = useState("+923255886433")

  const loadFailed = useRef(false)

  const loadData = useCallback(async () => {
    try {
      const [cfgRes, stRes, clRes] = await Promise.all([
        apiFetch("/inbound/config"),
        apiFetch("/inbound/stats"),
        apiFetch("/inbound/calls"),
      ])

      if (cfgRes.ok) {
        const cfg: InboundConfig = await cfgRes.json()
        setConfig(cfg)
        setFormGreeting(cfg.greeting || "")
        setFormPrompt(cfg.systemPrompt || "")
        setFormVoice(cfg.voiceId || "aura-asteria-en")
        setFormModel(cfg.llmModel || "gemini-3.5-flash")
        setFormFallback(cfg.fallbackPhoneNumber || "")
      }

      if (stRes.ok) {
        setStats(await stRes.json())
      }

      if (clRes.ok) {
        setCalls(await clRes.json())
      }
      await Promise.all([cfgRes, stRes, clRes].map(ensureOk))
      loadFailed.current = false
    } catch (err) {
      console.error("Failed to load inbound data:", err)
      if (!loadFailed.current) {
        loadFailed.current = true
        notifyError("Failed to load inbound data", err)
      }
    } finally {
      setLoading(false)
    }
  }, [apiFetch])

  useEffect(() => {
    loadData()
    const interval = setInterval(loadData, 5000)
    return () => clearInterval(interval)
  }, [loadData])

  const toggleAvailability = async () => {
    if (!config) return
    const nextState = !config.isAgentAvailable
    setConfig({ ...config, isAgentAvailable: nextState })
    try {
      await ensureOk(
        await apiFetch("/inbound/config", {
          method: "PATCH",
          body: JSON.stringify({ isAgentAvailable: nextState }),
        })
      )
      toast.success(nextState ? "You're now available" : "You're now away", {
        description: nextState ? undefined : "Calls will be forwarded to your mobile.",
      })
    } catch (err) {
      console.error("Failed to update availability:", err)
      notifyError("Failed to update availability", err)
      loadData()
    }
  }

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault()
    setSavingSettings(true)
    try {
      const res = await apiFetch("/inbound/config", {
        method: "PATCH",
        body: JSON.stringify({
          greeting: formGreeting,
          systemPrompt: formPrompt,
          voiceId: formVoice,
          llmModel: formModel,
          fallbackPhoneNumber: formFallback,
        }),
      })
      await ensureOk(res)
      const updated: InboundConfig = await res.json()
      setConfig(updated)
      setSettingsOpen(false)
      toast.success("Inbound settings saved")
    } catch (err) {
      console.error("Failed to save settings:", err)
      notifyError("Failed to save settings", err)
    } finally {
      setSavingSettings(false)
    }
  }

  const softphoneColor =
    softphoneStatus === "ready"
      ? "bg-green-500"
      : softphoneStatus === "connecting"
      ? "bg-yellow-500"
      : softphoneStatus === "error"
      ? "bg-red-500"
      : "bg-gray-500"

  const softphoneLabel =
    softphoneStatus === "ready"
      ? "Softphone Ready"
      : softphoneStatus === "connecting"
      ? "Softphone Connecting..."
      : softphoneStatus === "error"
      ? errorMessage || "Softphone Error"
      : "Softphone Offline"

  return (
    <div className="flex flex-col h-full bg-background overflow-auto">
      {/* Top action bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-6 py-4 border-b border-sidebar-border bg-sidebar/30">
        <div className="flex items-center gap-3">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl font-heading font-bold">Inbound AI Receptionist</h1>
              <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold bg-green-500/15 text-green-400 border border-green-500/30">
                ACTIVE
              </span>
            </div>
            <p className="text-xs text-muted-foreground font-mono mt-0.5">
              Number: +1 (408) 869-0969 • Voice: {config?.voiceId || "aura-asteria-en"} • Model: {config?.llmModel || "gemini-2.5-flash"}
            </p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-3">
          {/* Softphone status pill */}
          <div className="hidden md:flex items-center gap-1.5 px-3 py-1 rounded-full border border-sidebar-border bg-sidebar/50 text-xs">
            <div className={`size-2 rounded-full ${softphoneColor} animate-pulse`} />
            <span className="text-muted-foreground">{softphoneLabel}</span>
          </div>

          {/* Availability Toggle */}
          <Button
            size="sm"
            variant="outline"
            onClick={toggleAvailability}
            className={`gap-1.5 h-8 text-xs font-medium border ${
              config?.isAgentAvailable
                ? "border-green-500/30 bg-green-500/10 text-green-400 hover:bg-green-500/20"
                : "border-yellow-500/30 bg-yellow-500/10 text-yellow-400 hover:bg-yellow-500/20"
            }`}
          >
            {config?.isAgentAvailable ? (
              <>
                <UserCheck className="size-3.5" /> Agent Available
              </>
            ) : (
              <>
                <UserX className="size-3.5" /> Away (Forward to Mobile)
              </>
            )}
          </Button>

          {/* Settings Trigger */}
          <Button
            size="sm"
            variant="outline"
            onClick={() => setSettingsOpen(true)}
            className="gap-1.5 h-8 text-xs border-sidebar-border hover:border-coral hover:text-coral"
          >
            <Settings className="size-3.5" /> AI Settings
          </Button>
        </div>
      </div>

      <div className="flex-1 p-6 space-y-6">
        {/* Metrics Row */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card className="bg-sidebar/40 border-sidebar-border">
            <CardHeader className="flex flex-row items-center justify-between pb-1 pt-4 px-4">
              <CardTitle className="text-xs font-medium text-muted-foreground">Calls Today</CardTitle>
              <PhoneIncoming className="size-4 text-coral" />
            </CardHeader>
            <CardContent className="px-4 pb-4">
              <div className="text-2xl font-bold font-mono text-coral">
                {stats?.callsToday ?? 0}
              </div>
            </CardContent>
          </Card>

          <Card className="bg-sidebar/40 border-sidebar-border">
            <CardHeader className="flex flex-row items-center justify-between pb-1 pt-4 px-4">
              <CardTitle className="text-xs font-medium text-muted-foreground">Missed Calls</CardTitle>
              <PhoneMissed className="size-4 text-red-400" />
            </CardHeader>
            <CardContent className="px-4 pb-4">
              <div className="text-2xl font-bold font-mono text-red-400">
                {stats?.missedCalls ?? 0}
              </div>
            </CardContent>
          </Card>

          <Card className="bg-sidebar/40 border-sidebar-border">
            <CardHeader className="flex flex-row items-center justify-between pb-1 pt-4 px-4">
              <CardTitle className="text-xs font-medium text-muted-foreground">Avg Wait Time</CardTitle>
              <Clock className="size-4 text-yellow-400" />
            </CardHeader>
            <CardContent className="px-4 pb-4">
              <div className="text-2xl font-bold font-mono text-green-400">0s (Instant AI)</div>
            </CardContent>
          </Card>

          <Card className="bg-sidebar/40 border-sidebar-border">
            <CardHeader className="flex flex-row items-center justify-between pb-1 pt-4 px-4">
              <CardTitle className="text-xs font-medium text-muted-foreground">Avg Duration</CardTitle>
              <TrendingUp className="size-4 text-green-400" />
            </CardHeader>
            <CardContent className="px-4 pb-4">
              <div className="text-2xl font-bold font-mono">
                {stats?.avgDurationSeconds ? `${stats.avgDurationSeconds}s` : "0s"}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Recent Inbound Calls Table */}
        <div className="rounded-md border border-sidebar-border bg-sidebar/30">
          <div className="px-4 py-3 border-b border-sidebar-border flex items-center justify-between">
            <h3 className="font-semibold text-sm">Recent Inbound Calls ({calls.length})</h3>
            <span className="text-xs text-muted-foreground font-mono">Auto-refreshes live</span>
          </div>

          <Table>
            <TableHeader>
              <TableRow className="border-sidebar-border hover:bg-transparent">
                <TableHead>Caller</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Duration</TableHead>
                <TableHead>Time</TableHead>
                <TableHead>Escalation</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {calls.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-muted-foreground text-sm">
                    No inbound calls received yet. Dial +1 (408) 869-0969 to test!
                  </TableCell>
                </TableRow>
              ) : (
                calls.map((call) => (
                  <TableRow key={call.id} className="border-sidebar-border hover:bg-sidebar-accent/30">
                    <TableCell className="font-mono font-medium">
                      {call.metadata?.from || "Unknown"}
                    </TableCell>
                    <TableCell>
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${
                          call.status === "completed" || call.status === "answered"
                            ? "bg-green-500/10 text-green-400"
                            : call.status === "initiated" || call.status === "ringing"
                            ? "bg-coral/10 text-coral animate-pulse"
                            : "bg-red-500/10 text-red-400"
                        }`}
                      >
                        {call.status}
                      </span>
                    </TableCell>
                    <TableCell className="font-mono text-sm">
                      {call.durationSeconds ? `${call.durationSeconds}s` : "—"}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {new Date(call.startedAt).toLocaleTimeString()}
                    </TableCell>
                    <TableCell className="text-xs font-mono">
                      {call.transferredTo ? (
                        <span className="text-coral flex items-center gap-1">
                          <PhoneForwarded className="size-3" /> Transferred
                        </span>
                      ) : (
                        <span className="text-muted-foreground">AI Handled</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        {call.recordingUrl && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => window.open(call.recordingUrl, "_blank")}
                            className="h-7 px-2 text-xs gap-1 border-sidebar-border hover:border-coral"
                          >
                            <Volume2 className="size-3 text-coral" /> Play
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setSelectedCall(call)}
                          className="h-7 px-2 text-xs gap-1 border-sidebar-border hover:border-coral"
                        >
                          <FileText className="size-3" /> Transcript
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      {/* Settings Modal */}
      <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Inbound AI Receptionist Settings</DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSaveSettings} className="space-y-4 pt-2">
            <div>
              <label className="text-xs font-medium text-foreground block mb-1">
                Initial Greeting Spoken to Callers
              </label>
              <Input
                value={formGreeting}
                onChange={(e) => setFormGreeting(e.target.value)}
                placeholder="Hello! Thank you for calling Numainda. How can I assist you today?"
                className="text-sm"
                required
              />
            </div>

            <div>
              <label className="text-xs font-medium text-foreground block mb-1">
                Receptionist System Prompt & Knowledge
              </label>
              <textarea
                value={formPrompt}
                onChange={(e) => setFormPrompt(e.target.value)}
                rows={4}
                className="w-full text-xs rounded-md border border-input bg-transparent px-3 py-2 shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring font-mono"
                required
              />
              <p className="text-[11px] text-muted-foreground mt-1">
                Include <code className="text-coral">[TRANSFER]</code> in the prompt to instruct the AI when to bridge to a human representative.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-foreground block mb-1">
                  TTS Voice (Deepgram Aura)
                </label>
                <select
                  value={formVoice}
                  onChange={(e) => setFormVoice(e.target.value)}
                  className="w-full h-9 text-xs rounded-md border border-input bg-background px-3 py-1 shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                >
                  {AURA_VOICES.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-medium text-foreground block mb-1">
                  LLM Model (Google Gemini)
                </label>
                <select
                  value={formModel}
                  onChange={(e) => setFormModel(e.target.value)}
                  className="w-full h-9 text-xs rounded-md border border-input bg-background px-3 py-1 shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                >
                  <option value="gemini-3.5-flash">Gemini 3.5 Flash (Ultra-fast)</option>
                  <option value="gemini-2.5-pro">Gemini 2.5 Pro (Complex)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="text-xs font-medium text-foreground block mb-1">
                Backup Human Phone Number (When away/offline)
              </label>
              <Input
                value={formFallback}
                onChange={(e) => setFormFallback(e.target.value)}
                placeholder="+923255886433"
                className="text-sm font-mono"
                required
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setSettingsOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={savingSettings}
                className="bg-coral hover:bg-coral/90 text-white"
              >
                {savingSettings ? "Saving..." : "Save Settings"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Transcript Drawer / Modal */}
      {selectedCall && (
        <div className="fixed inset-y-0 right-0 w-full sm:w-[460px] bg-sidebar border-l border-sidebar-border shadow-2xl z-50 flex flex-col animate-in slide-in-from-right duration-200">
          <div className="flex items-center justify-between px-6 py-4 border-b border-sidebar-border">
            <div>
              <h3 className="font-semibold text-sm">Inbound Call Transcript</h3>
              <p className="text-xs text-muted-foreground font-mono">
                Caller: {selectedCall.metadata?.from || "Unknown"}
              </p>
            </div>
            <button
              onClick={() => setSelectedCall(null)}
              className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-sidebar-accent"
            >
              <X className="size-5" />
            </button>
          </div>

          <div className="flex-1 p-6 overflow-y-auto space-y-4">
            <div className="grid grid-cols-2 gap-2 text-xs border border-sidebar-border rounded-lg p-3 bg-sidebar-accent/20">
              <div>
                <span className="text-muted-foreground">Duration:</span>{" "}
                <span className="font-mono">{selectedCall.durationSeconds || 0}s</span>
              </div>
              <div>
                <span className="text-muted-foreground">Status:</span>{" "}
                <span className="font-mono">{selectedCall.status}</span>
              </div>
              {selectedCall.transferredTo && (
                <div className="col-span-2 text-coral">
                  Transferred to: {selectedCall.transferredTo}
                </div>
              )}
            </div>

            <div className="space-y-3">
              <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Conversation
              </h4>

              {selectedCall.transcript ? (
                <div className="space-y-2.5">
                  {selectedCall.transcript.split("\n").map((line, i) => {
                    const isCaller = line.startsWith("[User]:") || line.startsWith("[Caller]:")
                    const isAgent = line.startsWith("[Agent]:") || line.startsWith("[Assistant]:")
                    const text = line.replace(/^\[(User|Caller|Agent|Assistant)\]:\s*/, "")

                    return (
                      <div
                        key={i}
                        className={`p-3 rounded-lg text-xs ${
                          isCaller
                            ? "bg-sidebar-accent/50 ml-4 border-l-2 border-muted-foreground"
                            : isAgent
                            ? "bg-coral/10 mr-4 border-l-2 border-coral"
                            : "bg-muted/30 text-muted-foreground italic text-center text-[11px]"
                        }`}
                      >
                        <div className="font-semibold text-[10px] uppercase tracking-wider mb-1 text-muted-foreground">
                          {isCaller ? "Caller" : isAgent ? "AI Receptionist" : "System"}
                        </div>
                        <p className="text-foreground leading-relaxed">{text}</p>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <div className="text-center py-10 text-muted-foreground text-xs">
                  No transcript generated for this call.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
