"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import { ensureOk, notifyError, toast } from "@/lib/notify"
import { useParams, useRouter } from "next/navigation"
import Link from "next/link"
import {
  ArrowLeft,
  Play,
  Pause,
  Square,
  RefreshCw,
  PhoneCall,
  CheckCircle2,
  XCircle,
  Voicemail,
  Clock,
  Users,
  FileText,
  Volume2,
  X,
  RotateCw,
  RotateCcw,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useApiClient } from "@/lib/api"

export default function CampaignDetailPage() {
  const params = useParams()
  const router = useRouter()
  const campaignId = params.campaignId as string
  const { apiFetch } = useApiClient()

  const [campaign, setCampaign] = useState<any>(null)
  const [stats, setStats] = useState<any>(null)
  const [leads, setLeads] = useState<any[]>([])
  const [calls, setCalls] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<"leads" | "calls">("leads")
  const [selectedCall, setSelectedCall] = useState<any | null>(null)
  const [actionLoading, setActionLoading] = useState(false)

  const loadFailed = useRef(false)

  const loadData = useCallback(async () => {
    if (!campaignId) return
    try {
      const [campRes, statsRes, leadsRes, callsRes] = await Promise.all([
        apiFetch(`/campaigns/${campaignId}`),
        apiFetch(`/campaigns/${campaignId}/stats`),
        apiFetch(`/campaigns/${campaignId}/leads`),
        apiFetch(`/campaigns/${campaignId}/calls`),
      ])

      if (campRes.ok) setCampaign(await campRes.json())
      if (statsRes.ok) setStats(await statsRes.json())
      if (leadsRes.ok) setLeads(await leadsRes.json())
      if (callsRes.ok) setCalls(await callsRes.json())
      await Promise.all([campRes, statsRes, leadsRes, callsRes].map(ensureOk))
      loadFailed.current = false
    } catch (err) {
      console.error("Error loading campaign data:", err)
      if (!loadFailed.current) {
        loadFailed.current = true
        notifyError("Failed to load campaign data", err)
      }
    } finally {
      setLoading(false)
    }
  }, [campaignId, apiFetch])

  useEffect(() => {
    loadData()
    // Auto-refresh every 4 seconds during active campaigns
    const interval = setInterval(loadData, 4000)
    return () => clearInterval(interval)
  }, [loadData])

  const runAction = async (action: string, success: string, failure: string) => {
    setActionLoading(true)
    try {
      await ensureOk(await apiFetch(`/campaigns/${campaignId}/${action}`, { method: "POST" }))
      toast.success(success)
    } catch (err) {
      notifyError(failure, err)
    } finally {
      await loadData()
      setActionLoading(false)
    }
  }

  const handleLaunch = () => runAction("launch", "Campaign started", "Failed to start campaign")
  const handlePause = () => runAction("pause", "Campaign paused", "Failed to pause campaign")
  const handleStop = () => runAction("stop", "Campaign ended", "Failed to end campaign")
  const handleRerun = () => runAction("rerun", "Campaign restarted", "Failed to rerun campaign")

  const handleRetryLead = async (leadId: string) => {
    try {
      await ensureOk(
        await apiFetch(`/campaigns/${campaignId}/leads/${leadId}/retry`, { method: "POST" })
      )
      if (campaign?.status === "active") {
        await ensureOk(
          await apiFetch(`/dialer/campaigns/${campaignId}/process`, { method: "POST" })
        )
      }
      toast.success("Lead queued for retry")
      await loadData()
    } catch (err) {
      console.error("Failed to retry lead:", err)
      notifyError("Failed to retry lead", err)
    }
  }

  if (loading && !campaign) {
    return (
      <div className="flex h-full items-center justify-center bg-background">
        <RefreshCw className="size-6 animate-spin text-coral" />
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full bg-background overflow-auto">
      {/* Top action bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-6 py-4 border-b border-sidebar-border bg-sidebar/30">
        <div className="flex items-center gap-3">
          <Link
            href="/calling/outbound"
            className="p-1.5 rounded-lg hover:bg-sidebar-accent text-muted-foreground hover:text-foreground transition"
          >
            <ArrowLeft className="size-5" />
          </Link>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl font-heading font-bold">{campaign?.name}</h1>
              <span
                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  campaign?.status === "active"
                    ? "bg-green-500/15 text-green-400 border border-green-500/30 animate-pulse"
                    : campaign?.status === "completed"
                    ? "bg-blue-500/15 text-blue-400 border border-blue-500/30"
                    : campaign?.status === "paused"
                    ? "bg-yellow-500/15 text-yellow-400 border border-yellow-500/30"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                {campaign?.status?.toUpperCase()}
              </span>
            </div>
            <p className="text-xs text-muted-foreground font-mono mt-0.5">
              Model: {campaign?.llmModel} • Voice: {campaign?.voiceId} • Concurrency: {campaign?.concurrency}
            </p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2">
          {campaign?.status !== "active" && campaign?.status !== "completed" && (
            <Button
              onClick={handleLaunch}
              disabled={actionLoading}
              className="gap-2 bg-coral hover:bg-coral/90 text-white shrink-0 h-9"
            >
              <Play className="size-4" /> Start Campaign
            </Button>
          )}

          {campaign?.status === "completed" && (
            <Button
              onClick={handleRerun}
              disabled={actionLoading}
              className="gap-2 bg-coral hover:bg-coral/90 text-white shrink-0 h-9"
            >
              <RotateCcw className="size-4" /> Rerun Campaign
            </Button>
          )}

          {campaign?.status === "active" && (
            <Button
              onClick={handlePause}
              disabled={actionLoading}
              variant="outline"
              className="gap-2 border-yellow-500/30 text-yellow-400 hover:bg-yellow-500/10 shrink-0 h-9"
            >
              <Pause className="size-4" /> Pause
            </Button>
          )}

          {campaign?.status !== "completed" && (
            <Button
              onClick={handleStop}
              disabled={actionLoading}
              variant="outline"
              className="gap-2 border-sidebar-border text-muted-foreground hover:text-red-400 hover:border-red-500/30 shrink-0 h-9"
            >
              <Square className="size-4" /> End Campaign
            </Button>
          )}
        </div>
      </div>

      <div className="p-6 space-y-6">
        {/* Metric Cards Row */}
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
          <Card className="bg-sidebar/40 border-sidebar-border">
            <CardHeader className="pb-1 pt-4 px-4">
              <CardTitle className="text-xs text-muted-foreground font-normal">Total Leads</CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-4">
              <div className="text-2xl font-bold font-mono">{stats?.totalLeads ?? leads.length}</div>
            </CardContent>
          </Card>

          <Card className="bg-sidebar/40 border-sidebar-border">
            <CardHeader className="pb-1 pt-4 px-4">
              <CardTitle className="text-xs text-muted-foreground font-normal">Calls Dialed</CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-4">
              <div className="text-2xl font-bold font-mono text-coral">{stats?.dialedCount ?? 0}</div>
            </CardContent>
          </Card>

          <Card className="bg-sidebar/40 border-sidebar-border">
            <CardHeader className="pb-1 pt-4 px-4">
              <CardTitle className="text-xs text-muted-foreground font-normal">Answered</CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-4">
              <div className="text-2xl font-bold font-mono text-green-400">{stats?.connectedCount ?? 0}</div>
            </CardContent>
          </Card>

          <Card className="bg-sidebar/40 border-sidebar-border">
            <CardHeader className="pb-1 pt-4 px-4">
              <CardTitle className="text-xs text-muted-foreground font-normal">Voicemails</CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-4">
              <div className="text-2xl font-bold font-mono text-yellow-400">{stats?.voicemailCount ?? 0}</div>
            </CardContent>
          </Card>

          <Card className="bg-sidebar/40 border-sidebar-border">
            <CardHeader className="pb-1 pt-4 px-4">
              <CardTitle className="text-xs text-muted-foreground font-normal">Failed / No Answer</CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-4">
              <div className="text-2xl font-bold font-mono text-red-400">{stats?.failedCount ?? 0}</div>
            </CardContent>
          </Card>

          <Card className="bg-sidebar/40 border-sidebar-border">
            <CardHeader className="pb-1 pt-4 px-4">
              <CardTitle className="text-xs text-muted-foreground font-normal">Avg Duration</CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-4">
              <div className="text-2xl font-bold font-mono">
                {stats?.averageDurationSeconds ? `${stats.averageDurationSeconds}s` : "0s"}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-4 border-b border-sidebar-border">
          <button
            onClick={() => setActiveTab("leads")}
            className={`pb-3 text-sm font-medium border-b-2 transition ${
              activeTab === "leads"
                ? "border-coral text-coral"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            Leads Queue ({leads.length})
          </button>
          <button
            onClick={() => setActiveTab("calls")}
            className={`pb-3 text-sm font-medium border-b-2 transition ${
              activeTab === "calls"
                ? "border-coral text-coral"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            Call History & Transcripts ({calls.length})
          </button>
        </div>

        {/* Tab 1: Leads Queue */}
        {activeTab === "leads" && (
          <div className="rounded-md border border-sidebar-border bg-sidebar/30">
            <Table>
              <TableHeader>
                <TableRow className="border-sidebar-border hover:bg-transparent">
                  <TableHead className="w-[60px]">#</TableHead>
                  <TableHead>Phone Number</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Attempts</TableHead>
                  <TableHead className="text-right">Last Attempt</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {leads.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-muted-foreground text-sm">
                      No leads added to this campaign yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  leads.map((l, idx) => (
                    <TableRow key={l.id} className="border-sidebar-border hover:bg-sidebar-accent/30">
                      <TableCell className="font-mono text-xs text-muted-foreground">{idx + 1}</TableCell>
                      <TableCell className="font-mono font-medium">{l.phoneNumber}</TableCell>
                      <TableCell>{l.name || "—"}</TableCell>
                      <TableCell>
                        <span
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${
                            l.status === "completed"
                              ? "bg-green-500/10 text-green-400"
                              : l.status === "calling"
                              ? "bg-coral/10 text-coral animate-pulse"
                              : l.status === "failed"
                              ? "bg-red-500/10 text-red-400"
                              : l.status === "voicemail"
                              ? "bg-yellow-500/10 text-yellow-400"
                              : "bg-muted text-muted-foreground"
                          }`}
                        >
                          {l.status}
                        </span>
                      </TableCell>
                      <TableCell className="text-right font-mono">{l.attemptCount}</TableCell>
                      <TableCell className="text-right text-xs text-muted-foreground">
                        {l.lastAttemptAt ? new Date(l.lastAttemptAt).toLocaleTimeString() : "—"}
                      </TableCell>
                      <TableCell className="text-right">
                        {(l.status === "failed" || l.status === "exhausted" || l.status === "completed") && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleRetryLead(l.id)}
                            className="h-7 text-xs gap-1 border-sidebar-border hover:border-coral hover:text-coral"
                          >
                            <RotateCw className="size-3" /> Retry
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        )}

        {/* Tab 2: Call History */}
        {activeTab === "calls" && (
          <div className="rounded-md border border-sidebar-border bg-sidebar/30">
            <Table>
              <TableHeader>
                <TableRow className="border-sidebar-border hover:bg-transparent">
                  <TableHead>Call SID</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Duration</TableHead>
                  <TableHead>Time</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {calls.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-muted-foreground text-sm">
                      No calls logged yet. Start the campaign to begin dialing.
                    </TableCell>
                  </TableRow>
                ) : (
                  calls.map((c) => (
                    <TableRow key={c.id} className="border-sidebar-border hover:bg-sidebar-accent/30">
                      <TableCell className="font-mono text-xs text-muted-foreground">{c.callSid}</TableCell>
                      <TableCell className="font-medium">
                        {c.lead?.name || c.lead?.phoneNumber || "Single Call"}
                      </TableCell>
                      <TableCell>
                        <span
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${
                            c.status === "completed"
                              ? "bg-green-500/10 text-green-400"
                              : c.status === "answered" || c.status === "calling"
                              ? "bg-coral/10 text-coral animate-pulse"
                              : "bg-muted text-muted-foreground"
                          }`}
                        >
                          {c.status}
                        </span>
                      </TableCell>
                      <TableCell className="font-mono text-sm">
                        {c.durationSeconds ? `${c.durationSeconds}s` : "—"}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {new Date(c.startedAt).toLocaleTimeString()}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setSelectedCall(c)}
                          className="gap-1.5 h-8 text-xs border-sidebar-border hover:border-coral/50"
                        >
                          <FileText className="size-3.5 text-coral" /> Details
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      {/* Call Detail Slide-over Modal / Drawer */}
      {selectedCall && (
        <div className="fixed inset-0 z-50 flex items-center justify-end bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="h-full w-full max-w-lg bg-background border-l border-sidebar-border shadow-2xl flex flex-col p-6 overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-sidebar-border">
              <div>
                <h3 className="font-heading font-bold text-lg">Call Details</h3>
                <p className="text-xs font-mono text-muted-foreground">{selectedCall.callSid}</p>
              </div>
              <button
                onClick={() => setSelectedCall(null)}
                className="p-1 rounded-md hover:bg-sidebar-accent text-muted-foreground hover:text-foreground"
              >
                <X className="size-5" />
              </button>
            </div>

            <div className="space-y-6 py-4 flex-1">
              {/* Audio Player if recording exists */}
              {selectedCall.recordingUrl ? (
                <div className="p-4 rounded-lg bg-sidebar/50 border border-sidebar-border space-y-2">
                  <div className="flex items-center gap-2 text-sm font-medium text-coral">
                    <Volume2 className="size-4" /> Audio Recording
                  </div>
                  <audio controls className="w-full mt-2" src={selectedCall.recordingUrl}>
                    Your browser does not support audio element.
                  </audio>
                </div>
              ) : (
                <div className="p-3 rounded-lg bg-sidebar/30 border border-sidebar-border text-xs text-muted-foreground">
                  No recording available for this call.
                </div>
              )}

              {/* Metadata */}
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded bg-sidebar/30 border border-sidebar-border">
                  <span className="text-muted-foreground">Status:</span>
                  <p className="font-semibold capitalize mt-0.5">{selectedCall.status}</p>
                </div>
                <div className="p-3 rounded bg-sidebar/30 border border-sidebar-border">
                  <span className="text-muted-foreground">Duration:</span>
                  <p className="font-semibold font-mono mt-0.5">{selectedCall.durationSeconds || 0} seconds</p>
                </div>
                <div className="p-3 rounded bg-sidebar/30 border border-sidebar-border">
                  <span className="text-muted-foreground">AMD Result:</span>
                  <p className="font-semibold capitalize mt-0.5">{selectedCall.amdResult || "N/A"}</p>
                </div>
                <div className="p-3 rounded bg-sidebar/30 border border-sidebar-border">
                  <span className="text-muted-foreground">Transferred:</span>
                  <p className="font-semibold font-mono mt-0.5">{selectedCall.transferredTo || "None"}</p>
                </div>
              </div>

              {/* Full Transcript */}
              <div>
                <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
                  Conversation Transcript
                </h4>
                <div className="p-4 rounded-lg bg-sidebar/40 border border-sidebar-border text-xs font-mono whitespace-pre-wrap leading-relaxed max-h-80 overflow-y-auto">
                  {selectedCall.transcript || "No transcript recorded for this call."}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

