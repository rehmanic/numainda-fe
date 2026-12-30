"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Bot,
  Users,
  Settings,
  Sparkles,
  Upload,
  Plus,
  Trash2,
  FileSpreadsheet,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { useApiClient } from "@/lib/api"
import { ensureOk, notifyError, toast } from "@/lib/notify"

interface LeadItem {
  phoneNumber: string
  name?: string
  email?: string
  customData?: Record<string, string>
}

const STEPS = [
  { id: 1, name: "Basics", icon: Sparkles },
  { id: 2, name: "Agent & Voice", icon: Bot },
  { id: 3, name: "Leads", icon: Users },
  { id: 4, name: "Settings", icon: Settings },
  { id: 5, name: "Review", icon: Check },
]

const AURA_VOICES = [
  { id: "aura-asteria-en", name: "Asteria (Female - Confident & Warm)" },
  { id: "aura-luna-en", name: "Luna (Female - Calm & Approachable)" },
  { id: "aura-stella-en", name: "Stella (Female - Enthusiastic & Clear)" },
  { id: "aura-athena-en", name: "Athena (Female - Professional & Authoritative)" },
  { id: "aura-orion-en", name: "Orion (Male - Engaging & Conversational)" },
  { id: "aura-arcas-en", name: "Arcas (Male - Calm & Friendly)" },
  { id: "aura-perseus-en", name: "Perseus (Male - Crisp & Direct)" },
  { id: "aura-zeus-en", name: "Zeus (Male - Deep & Formal)" },
]

export default function NewCampaignPage() {
  const router = useRouter()
  const { apiFetch } = useApiClient()

  const [step, setStep] = useState(1)
  const [submitting, setSubmitting] = useState(false)

  // Step 1: Basics
  const [name, setName] = useState("")
  const [description, setDescription] = useState("")

  // Step 2: Agent & Voice
  const [systemPrompt, setSystemPrompt] = useState(
    "You are an AI assistant calling on behalf of our team. Your goal is to introduce yourself, verify if this is {{name}}, and ask if they are open to scheduling a quick demo."
  )
  const [voiceId, setVoiceId] = useState("aura-asteria-en")
  const [llmModel, setLlmModel] = useState("gemini-3.5-flash")

  // Step 3: Leads
  const [leads, setLeads] = useState<LeadItem[]>([])
  const [manualPhone, setManualPhone] = useState("")
  const [manualName, setManualName] = useState("")

  // Step 4: Settings
  const [callerId, setCallerId] = useState("+18005550199")
  const [concurrency, setConcurrency] = useState(1)
  const [transferNumber, setTransferNumber] = useState("")
  const [amdEnabled, setAmdEnabled] = useState(true)
  const [amdAction, setAmdAction] = useState<"hangup" | "voicemail">("hangup")
  const [maxAttempts, setMaxAttempts] = useState(3)
  const [retryDelayMinutes, setRetryDelayMinutes] = useState(30)

  // CSV file parser
  const handleCsvUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = (event) => {
      const text = (event.target?.result as string) || ""

      const lines = text.split(/\r\n|\n/).filter((l) => l.trim() !== "")
      if (lines.length < 2) {
        toast.error("CSV has no lead rows")
        return
      }

      const headers = lines[0].split(",").map((h) => h.trim().toLowerCase())
      const phoneIdx = headers.findIndex((h) => h.includes("phone"))
      const nameIdx = headers.findIndex((h) => h.includes("name"))
      const emailIdx = headers.findIndex((h) => h.includes("email"))

      if (phoneIdx === -1) {
        toast.error("CSV must include a 'phone' column header.")
        return
      }

      const parsedLeads: LeadItem[] = []
      for (let i = 1; i < lines.length; i++) {
        const cols = lines[i].split(",").map((c) => c.trim())
        const phone = cols[phoneIdx]
        if (!phone) continue

        const lead: LeadItem = {
          phoneNumber: phone,
          name: nameIdx !== -1 ? cols[nameIdx] : undefined,
          email: emailIdx !== -1 ? cols[emailIdx] : undefined,
          customData: {},
        }

        // Add any additional columns to customData
        headers.forEach((header, idx) => {
          if (idx !== phoneIdx && idx !== nameIdx && idx !== emailIdx && cols[idx]) {
            lead.customData![header] = cols[idx]
          }
        })

        parsedLeads.push(lead)
      }

      if (parsedLeads.length === 0) {
        toast.error("No phone numbers found in the CSV")
        return
      }

      setLeads((prev) => [...prev, ...parsedLeads])
      toast.success(`Imported ${parsedLeads.length} lead${parsedLeads.length === 1 ? "" : "s"}`)
    }
    reader.onerror = () => toast.error("Failed to read CSV file")
    reader.readAsText(file)
  }

  const handleAddManualLead = () => {
    if (!manualPhone.trim()) {
      toast.error("Please enter a phone number", { id: "manual-phone" })
      return
    }
    toast.success("Lead added", { id: "manual-phone" })
    setLeads((prev) => [
      ...prev,
      { phoneNumber: manualPhone.trim(), name: manualName.trim() || undefined },
    ])
    setManualPhone("")
    setManualName("")
  }

  const handleRemoveLead = (idx: number) => {
    setLeads((prev) => prev.filter((_, i) => i !== idx))
    toast.info("Lead removed", { id: "lead-removed" })
  }

  const handleInsertVariable = (varName: string) => {
    setSystemPrompt((prev) => `${prev} {{${varName}}}`)
  }

  const handleSubmit = async (launchImmediately: boolean) => {
    setSubmitting(true)

    try {
      // 1. Create Campaign
      const createRes = await apiFetch("/campaigns", {
        method: "POST",
        body: JSON.stringify({
          name: name.trim() || "Untitled Campaign",
          description: description.trim() || undefined,
          systemPrompt,
          voiceId,
          llmModel,
          callerId,
          concurrency,
          transferNumber: transferNumber.trim() || undefined,
          amdEnabled,
          amdAction,
          maxAttempts,
          retryDelayMinutes,
          sttProvider: "deepgram",
          ttsProvider: "deepgram",
          llmProvider: "gemini",
        }),
      })

      await ensureOk(createRes)

      const campaign = await createRes.json()

      // The campaign exists now, so later failures are reported without staying on this form.
      let stepFailure = "Campaign created, but leads failed to import"
      try {
        // 2. Upload Leads if any
        if (leads.length > 0) {
          await ensureOk(
            await apiFetch(`/campaigns/${campaign.id}/leads/import`, {
              method: "POST",
              body: JSON.stringify({ leads }),
            })
          )
        }

        // 3. Launch if requested
        if (launchImmediately) {
          stepFailure = "Campaign created, but failed to launch"
          await ensureOk(
            await apiFetch(`/campaigns/${campaign.id}/launch`, {
              method: "POST",
            })
          )
        }

        toast.success(launchImmediately ? "Campaign launched" : "Campaign saved as draft")
      } catch (err) {
        notifyError(stepFailure, err)
      }

      router.push(`/calling/outbound/${campaign.id}`)
    } catch (err) {
      notifyError("Failed to create campaign", err)
      setSubmitting(false)
    }
  }

  return (
    <div className="flex flex-col h-full bg-background overflow-auto">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-sidebar-border bg-sidebar/30">
        <div className="flex items-center gap-3">
          <Link
            href="/calling/outbound"
            className="p-1.5 rounded-lg hover:bg-sidebar-accent text-muted-foreground hover:text-foreground transition"
          >
            <ArrowLeft className="size-5" />
          </Link>
          <div>
            <h1 className="text-xl font-heading font-bold">New Outbound Campaign</h1>
            <p className="text-xs text-muted-foreground">Configure AI voice agent and contact leads</p>
          </div>
        </div>
      </div>

      {/* Stepper Progress */}
      <div className="max-w-4xl w-full mx-auto px-6 py-6">
        <div className="flex items-center justify-between relative mb-8">
          <div className="absolute left-0 top-1/2 -translate-y-1/2 h-0.5 bg-sidebar-border w-full -z-0" />
          {STEPS.map((s) => {
            const Icon = s.icon
            const isDone = step > s.id
            const isCurrent = step === s.id
            return (
              <div key={s.id} className="flex flex-col items-center gap-1.5 z-10 bg-background px-2">
                <button
                  onClick={() => s.id < step && setStep(s.id)}
                  className={`size-10 rounded-full flex items-center justify-center text-sm font-semibold transition-all border-2 ${
                    isDone
                      ? "bg-coral text-white border-coral"
                      : isCurrent
                      ? "bg-coral/10 text-coral border-coral ring-4 ring-coral/20"
                      : "bg-sidebar/50 text-muted-foreground border-sidebar-border"
                  }`}
                >
                  {isDone ? <Check className="size-5" /> : <Icon className="size-4" />}
                </button>
                <span className={`text-xs font-medium ${isCurrent ? "text-coral font-bold" : "text-muted-foreground"}`}>
                  {s.name}
                </span>
              </div>
            )
          })}
        </div>

        {/* Step 1: Basics */}
        {step === 1 && (
          <Card className="border-sidebar-border bg-sidebar/30">
            <CardHeader>
              <CardTitle>Campaign Details</CardTitle>
              <CardDescription>Name your outbound campaign and define its objective</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="text-sm font-medium mb-1.5 block">Campaign Name *</label>
                <Input
                  placeholder="e.g. Q4 SaaS Enterprise Follow-up"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="bg-background border-sidebar-border focus-visible:ring-coral"
                />
              </div>
              <div>
                <label className="text-sm font-medium mb-1.5 block">Description</label>
                <textarea
                  rows={3}
                  placeholder="Briefly describe the purpose of this campaign..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-md bg-background border border-sidebar-border p-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral"
                />
              </div>
            </CardContent>
          </Card>
        )}

        {/* Step 2: Agent & Voice */}
        {step === 2 && (
          <Card className="border-sidebar-border bg-sidebar/30">
            <CardHeader>
              <CardTitle>Agent Persona & Voice</CardTitle>
              <CardDescription>Instruct the AI agent on how to speak and choose its voice</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-sm font-medium">System Instructions / Prompt *</label>
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <span>Insert variable:</span>
                    <button
                      type="button"
                      onClick={() => handleInsertVariable("name")}
                      className="px-2 py-0.5 rounded bg-sidebar hover:bg-sidebar-accent border text-coral font-mono text-[11px]"
                    >
                      {"{{name}}"}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleInsertVariable("company")}
                      className="px-2 py-0.5 rounded bg-sidebar hover:bg-sidebar-accent border text-coral font-mono text-[11px]"
                    >
                      {"{{company}}"}
                    </button>
                  </div>
                </div>
                <textarea
                  rows={6}
                  value={systemPrompt}
                  onChange={(e) => setSystemPrompt(e.target.value)}
                  className="w-full rounded-md bg-background border border-sidebar-border p-3 text-sm font-mono focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral"
                />
                <p className="text-xs text-muted-foreground mt-1.5">
                  Placeholders like {"{{name}}"} are automatically replaced with lead data during the live phone call.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium mb-1.5 block">Deepgram Aura Voice</label>
                  <select
                    value={voiceId}
                    onChange={(e) => setVoiceId(e.target.value)}
                    className="w-full h-9 rounded-md bg-background border border-sidebar-border px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral"
                  >
                    {AURA_VOICES.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-sm font-medium mb-1.5 block">LLM Model</label>
                  <select
                    value={llmModel}
                    onChange={(e) => setLlmModel(e.target.value)}
                    className="w-full h-9 rounded-md bg-background border border-sidebar-border px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral"
                  >
                    <option value="gemini-3.5-flash">Gemini 3.5 Flash (Ultra Low Latency)</option>
                    <option value="gemini-2.5-pro">Gemini 2.5 Pro (Deep Reasoning)</option>
                  </select>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Step 3: Leads */}
        {step === 3 && (
          <Card className="border-sidebar-border bg-sidebar/30">
            <CardHeader>
              <CardTitle>Contact Leads ({leads.length} added)</CardTitle>
              <CardDescription>Upload a CSV file or add phone numbers manually</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* CSV Upload Dropzone */}
              <div className="border-2 border-dashed border-sidebar-border rounded-lg p-6 text-center hover:border-coral/50 transition bg-background/50">
                <FileSpreadsheet className="size-8 mx-auto text-coral mb-2" />
                <p className="text-sm font-medium">Upload CSV of Leads</p>
                <p className="text-xs text-muted-foreground mt-1 mb-3">
                  CSV should have columns: <code>phone, name, email, company</code>
                </p>
                <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-coral text-white text-sm font-medium hover:bg-coral/90 cursor-pointer transition">
                  <Upload className="size-4" />
                  Select CSV File
                  <input type="file" accept=".csv" onChange={handleCsvUpload} className="hidden" />
                </label>
              </div>

              {/* Manual Add Form */}
              <div className="p-4 rounded-lg bg-sidebar/40 border border-sidebar-border space-y-3">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Or Add Contact Manually
                </p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <Input
                    placeholder="Phone number (+12025550143)"
                    value={manualPhone}
                    onChange={(e) => setManualPhone(e.target.value)}
                    className="bg-background border-sidebar-border"
                  />
                  <Input
                    placeholder="Contact Name (optional)"
                    value={manualName}
                    onChange={(e) => setManualName(e.target.value)}
                    className="bg-background border-sidebar-border"
                  />
                  <Button
                    type="button"
                    onClick={handleAddManualLead}
                    className="gap-2 bg-coral hover:bg-coral/90 text-white shrink-0"
                  >
                    <Plus className="size-4" /> Add
                  </Button>
                </div>
              </div>

              {/* Leads Preview List */}
              {leads.length > 0 && (
                <div className="border border-sidebar-border rounded-md overflow-hidden max-h-60 overflow-y-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-sidebar border-b border-sidebar-border text-muted-foreground text-left">
                      <tr>
                        <th className="p-2.5">#</th>
                        <th className="p-2.5">Phone Number</th>
                        <th className="p-2.5">Name</th>
                        <th className="p-2.5 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-sidebar-border">
                      {leads.map((l, idx) => (
                        <tr key={idx} className="hover:bg-sidebar-accent/30">
                          <td className="p-2.5 text-muted-foreground font-mono">{idx + 1}</td>
                          <td className="p-2.5 font-mono font-medium">{l.phoneNumber}</td>
                          <td className="p-2.5">{l.name || "—"}</td>
                          <td className="p-2.5 text-right">
                            <button
                              onClick={() => handleRemoveLead(idx)}
                              className="text-red-400 hover:text-red-300 p-1 rounded"
                            >
                              <Trash2 className="size-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Step 4: Settings */}
        {step === 4 && (
          <Card className="border-sidebar-border bg-sidebar/30">
            <CardHeader>
              <CardTitle>Dialing & Telephony Rules</CardTitle>
              <CardDescription>Configure concurrency, caller ID, and answering machine behavior</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium mb-1.5 block">Outbound Caller ID *</label>
                  <Input
                    value={callerId}
                    onChange={(e) => setCallerId(e.target.value)}
                    className="bg-background border-sidebar-border focus-visible:ring-coral"
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    Your verified Telnyx phone number.
                  </p>
                </div>

                <div>
                  <label className="text-sm font-medium mb-1.5 block">
                    Parallel Concurrency ({concurrency} simultaneous call{concurrency > 1 ? "s" : ""})
                  </label>
                  <input
                    type="range"
                    min={1}
                    max={10}
                    value={concurrency}
                    onChange={(e) => setConcurrency(Number(e.target.value))}
                    className="w-full accent-coral"
                  />
                  <div className="flex justify-between text-xs text-muted-foreground mt-1">
                    <span>1 (Sequential)</span>
                    <span>5</span>
                    <span>10 (High throughput)</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium mb-1.5 block">Human Escalation Number (Optional)</label>
                  <Input
                    placeholder="+12025550188"
                    value={transferNumber}
                    onChange={(e) => setTransferNumber(e.target.value)}
                    className="bg-background border-sidebar-border focus-visible:ring-coral"
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    Number to warm-transfer to when the lead asks for a human.
                  </p>
                </div>

                <div>
                  <label className="text-sm font-medium mb-1.5 block">AMD Voicemail Behavior</label>
                  <select
                    value={amdAction}
                    onChange={(e) => setAmdAction(e.target.value as any)}
                    className="w-full h-9 rounded-md bg-background border border-sidebar-border px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral"
                  >
                    <option value="hangup">Hang up immediately (Save costs)</option>
                    <option value="voicemail">Leave AI personalized voicemail drop</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium mb-1.5 block">Max Retries on Busy / No Answer</label>
                  <Input
                    type="number"
                    min={1}
                    max={5}
                    value={maxAttempts}
                    onChange={(e) => setMaxAttempts(Number(e.target.value))}
                    className="bg-background border-sidebar-border"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium mb-1.5 block">Retry Delay (Minutes)</label>
                  <Input
                    type="number"
                    min={5}
                    value={retryDelayMinutes}
                    onChange={(e) => setRetryDelayMinutes(Number(e.target.value))}
                    className="bg-background border-sidebar-border"
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Step 5: Review */}
        {step === 5 && (
          <Card className="border-sidebar-border bg-sidebar/30">
            <CardHeader>
              <CardTitle>Review & Launch</CardTitle>
              <CardDescription>Confirm configuration before creating the campaign</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                <div className="p-4 rounded-lg bg-sidebar/50 border border-sidebar-border space-y-2">
                  <p className="text-xs font-semibold text-muted-foreground uppercase">General</p>
                  <div>
                    <span className="text-muted-foreground">Name: </span>
                    <span className="font-semibold">{name || "Untitled Campaign"}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Total Leads: </span>
                    <span className="font-semibold font-mono">{leads.length}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Concurrency: </span>
                    <span className="font-semibold font-mono">{concurrency} calls</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Caller ID: </span>
                    <span className="font-semibold font-mono">{callerId}</span>
                  </div>
                </div>

                <div className="p-4 rounded-lg bg-sidebar/50 border border-sidebar-border space-y-2">
                  <p className="text-xs font-semibold text-muted-foreground uppercase">AI & Voice</p>
                  <div>
                    <span className="text-muted-foreground">Model: </span>
                    <span className="font-semibold">{llmModel}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Voice: </span>
                    <span className="font-semibold">{voiceId}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">AMD Action: </span>
                    <span className="font-semibold capitalize">{amdAction}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Transfer Number: </span>
                    <span className="font-semibold font-mono">{transferNumber || "None"}</span>
                  </div>
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold text-muted-foreground uppercase mb-1">Prompt Preview</p>
                <div className="p-3 rounded-lg bg-background border border-sidebar-border text-xs font-mono text-muted-foreground">
                  {systemPrompt}
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Navigation Buttons */}
        <div className="flex items-center justify-between mt-6">
          <Button
            variant="outline"
            disabled={step === 1 || submitting}
            onClick={() => setStep((s) => Math.max(1, s - 1))}
            className="gap-2 border-sidebar-border"
          >
            <ArrowLeft className="size-4" /> Back
          </Button>

          {step < 5 ? (
            <Button
              onClick={() => {
                if (step === 1 && !name.trim()) {
                  toast.error("Please enter a campaign name", { id: "campaign-name" })
                  return
                }
                setStep((s) => Math.min(5, s + 1))
              }}
              className="gap-2 bg-coral hover:bg-coral/90 text-white"
            >
              Next <ArrowRight className="size-4" />
            </Button>
          ) : (
            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                disabled={submitting}
                onClick={() => handleSubmit(false)}
                className="border-sidebar-border"
              >
                Save as Draft
              </Button>
              <Button
                disabled={submitting}
                onClick={() => handleSubmit(true)}
                className="gap-2 bg-coral hover:bg-coral/90 text-white"
              >
                {submitting ? "Launching..." : "Launch Campaign"}
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

