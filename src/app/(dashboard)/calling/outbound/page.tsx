"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { PhoneOutgoing, Plus, Search, PhoneCall, Bot, ArrowRight, RefreshCw } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { useApiClient } from "@/lib/api"

export default function OutboundPage() {
  const { apiFetch } = useApiClient()
  const [campaigns, setCampaigns] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")

  // Quick Dial Modal state
  const [quickDialOpen, setQuickDialOpen] = useState(false)
  const [quickPhone, setQuickPhone] = useState("")
  const [quickPrompt, setQuickPrompt] = useState(
    "You are an AI assistant calling to check if this is the right contact and introduce our service."
  )
  const [quickDialing, setQuickDialing] = useState(false)
  const [quickStatus, setQuickStatus] = useState<string | null>(null)

  const loadCampaigns = async () => {
    try {
      const res = await apiFetch("/campaigns")
      if (res.ok) {
        const data = await res.json()
        setCampaigns(data)
      }
    } catch (err) {
      console.error("Error loading campaigns:", err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadCampaigns()
  }, [])

  const handleQuickDial = async () => {
    if (!quickPhone.trim()) return
    setQuickDialing(true)
    setQuickStatus(null)

    try {
      const res = await apiFetch("/dialer/call", {
        method: "POST",
        body: JSON.stringify({
          phoneNumber: quickPhone.trim(),
          systemPrompt: quickPrompt,
        }),
      })

      if (res.ok) {
        setQuickStatus("Call initiated! The agent is dialing...")
        setTimeout(() => {
          setQuickDialOpen(false)
          setQuickPhone("")
          setQuickStatus(null)
        }, 2000)
      } else {
        const errText = await res.text()
        setQuickStatus(`Failed: ${errText}`)
      }
    } catch (err: any) {
      setQuickStatus(`Error: ${err.message}`)
    } finally {
      setQuickDialing(false)
    }
  }

  const filteredCampaigns = campaigns.filter((c) =>
    c.name.toLowerCase().includes(search.toLowerCase())
  )

  const activeCount = campaigns.filter((c) => c.status === "active").length
  const totalLeads = campaigns.reduce(
    (acc, c) => acc + (c.leads?.length || 0),
    0
  )

  return (
    <div className="flex flex-col h-full bg-background overflow-auto">
      {/* Top action bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 sm:px-6 py-4 border-b border-sidebar-border bg-sidebar/30">
        <div className="flex items-center gap-4">
          <h2 className="text-xl font-heading font-bold">Outbound Campaigns</h2>
        </div>
        <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
          {/* Quick Dial Button & Dialog */}
          <Button
            variant="outline"
            onClick={() => setQuickDialOpen(true)}
            className="gap-2 border-coral text-coral hover:bg-coral hover:text-white shrink-0 h-9 px-3 sm:px-4"
          >
            <PhoneCall className="size-4" />
            Quick Call
          </Button>

          <Dialog open={quickDialOpen} onOpenChange={setQuickDialOpen}>
            <DialogContent className="max-w-md bg-sidebar/95 border-sidebar-border">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Bot className="size-5 text-coral" /> Instant Agentic Call
                </DialogTitle>
              </DialogHeader>
              <div className="space-y-4 py-3">
                <div>
                  <label className="text-xs font-semibold text-muted-foreground uppercase mb-1.5 block">
                    Phone Number (E.164)
                  </label>
                  <Input
                    placeholder="+12025550143"
                    value={quickPhone}
                    onChange={(e) => setQuickPhone(e.target.value)}
                    className="bg-background border-sidebar-border"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-muted-foreground uppercase mb-1.5 block">
                    Agent Prompt Instructions
                  </label>
                  <textarea
                    rows={4}
                    value={quickPrompt}
                    onChange={(e) => setQuickPrompt(e.target.value)}
                    className="w-full rounded-md bg-background border border-sidebar-border p-2.5 text-xs font-mono focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-coral"
                  />
                </div>

                {quickStatus && (
                  <p
                    className={`text-xs p-2.5 rounded ${
                      quickStatus.startsWith("Call initiated")
                        ? "bg-green-500/10 text-green-400"
                        : "bg-red-500/10 text-red-400"
                    }`}
                  >
                    {quickStatus}
                  </p>
                )}

                <Button
                  onClick={handleQuickDial}
                  disabled={quickDialing || !quickPhone.trim()}
                  className="w-full gap-2 bg-coral hover:bg-coral/90 text-white"
                >
                  <PhoneCall className="size-4" />
                  {quickDialing ? "Dialing..." : "Place Agentic Call"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>

          <Link href="/calling/outbound/new">
            <Button className="gap-2 bg-coral hover:bg-coral/90 text-white shrink-0 h-9 px-3 sm:px-4">
              <Plus className="size-4" />
              New Campaign
            </Button>
          </Link>
        </div>
      </div>

      <div className="flex-1 p-6 space-y-6">
        {/* Metrics Row */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card className="bg-sidebar/50 backdrop-blur-md border-sidebar-border">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Active Campaigns</CardTitle>
              <PhoneOutgoing className="size-4 text-coral" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold font-mono text-coral">{activeCount}</div>
              <p className="text-xs text-muted-foreground mt-1">
                Out of {campaigns.length} total campaigns
              </p>
            </CardContent>
          </Card>

          <Card className="bg-sidebar/50 backdrop-blur-md border-sidebar-border">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Total Leads Loaded</CardTitle>
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="size-4 text-green-400"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold font-mono">{totalLeads}</div>
              <p className="text-xs text-muted-foreground mt-1">Across all campaigns</p>
            </CardContent>
          </Card>

          <Card className="bg-sidebar/50 backdrop-blur-md border-sidebar-border">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Voice Engine</CardTitle>
              <Bot className="size-4 text-blue-400" />
            </CardHeader>
            <CardContent>
              <div className="text-xl font-bold font-heading">Deepgram + Gemini</div>
              <p className="text-xs text-muted-foreground mt-1">Nova-3 STT & Aura TTS</p>
            </CardContent>
          </Card>
        </div>

        {/* Data Table */}
        <div className="rounded-md border border-sidebar-border bg-sidebar/50 backdrop-blur-sm">
          <div className="flex items-center justify-between px-4 py-4 border-b border-sidebar-border gap-4">
            <div className="relative max-w-sm w-full">
              <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
              <Input
                placeholder="Search campaigns..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 bg-background border-sidebar-border focus-visible:ring-coral"
              />
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={loadCampaigns}
              className="gap-1.5 h-8 border-sidebar-border text-xs"
            >
              <RefreshCw className="size-3.5" /> Refresh
            </Button>
          </div>

          <Table>
            <TableHeader>
              <TableRow className="border-sidebar-border hover:bg-transparent">
                <TableHead>Campaign Name</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Concurrency</TableHead>
                <TableHead>Model / Voice</TableHead>
                <TableHead className="text-right">Created</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-muted-foreground text-sm">
                    <RefreshCw className="size-5 animate-spin mx-auto text-coral mb-2" />
                    Loading campaigns...
                  </TableCell>
                </TableRow>
              ) : filteredCampaigns.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-muted-foreground text-sm">
                    No campaigns found. Click &quot;New Campaign&quot; to create your first agentic outbound campaign.
                  </TableCell>
                </TableRow>
              ) : (
                filteredCampaigns.map((camp) => (
                  <TableRow
                    key={camp.id}
                    className="border-sidebar-border hover:bg-sidebar-accent/50 cursor-pointer"
                  >
                    <TableCell className="font-medium">
                      <Link
                        href={`/calling/outbound/${camp.id}`}
                        className="hover:text-coral transition font-semibold"
                      >
                        {camp.name}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          camp.status === "active"
                            ? "bg-green-500/10 text-green-400"
                            : camp.status === "completed"
                            ? "bg-blue-500/10 text-blue-400"
                            : camp.status === "paused"
                            ? "bg-yellow-500/10 text-yellow-400"
                            : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {camp.status}
                      </span>
                    </TableCell>
                    <TableCell className="font-mono text-xs">{camp.concurrency} calls</TableCell>
                    <TableCell className="text-xs text-muted-foreground font-mono">
                      {camp.llmModel} / {camp.voiceId}
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground text-xs">
                      {new Date(camp.createdAt).toLocaleDateString()}
                    </TableCell>
                    <TableCell className="text-right">
                      <Link href={`/calling/outbound/${camp.id}`}>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="gap-1 h-7 text-xs text-coral hover:text-coral hover:bg-coral/10"
                        >
                          View <ArrowRight className="size-3.5" />
                        </Button>
                      </Link>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  )
}
