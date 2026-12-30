"use client"

import { useState, useEffect, useCallback } from "react"
import { PhoneForwarded, Check } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useApiClient } from "@/lib/api"
import { ensureOk, notifyError, toast } from "@/lib/notify"
import { useSoftphone } from "@/src/components/calling/softphone-provider"

interface ActiveCallData {
  active: boolean
  callId?: string
  from?: string
  to?: string
  startedAt?: string
}

export function LiveInboundBanner() {
  const { apiFetch } = useApiClient()
  const { status, answer } = useSoftphone()
  const [activeCall, setActiveCall] = useState<ActiveCallData | null>(null)
  const [takingOver, setTakingOver] = useState(false)
  const [transferred, setTransferred] = useState(false)

  const checkActiveCall = useCallback(async () => {
    try {
      const res = await apiFetch("/inbound/active-call")
      if (res.ok) {
        const data: ActiveCallData = await res.json()
        if (data?.active) {
          setActiveCall(data)
        } else {
          setActiveCall(null)
          setTransferred(false)
        }
      }
    } catch {
      // Background poll silently fails if server offline
    }
  }, [apiFetch])

  useEffect(() => {
    checkActiveCall()
    const interval = setInterval(checkActiveCall, 3000)
    return () => clearInterval(interval)
  }, [checkActiveCall])

  const handleTakeover = async () => {
    if (!activeCall?.callId) return
    setTakingOver(true)
    try {
      await ensureOk(
        await apiFetch(`/inbound/calls/${activeCall.callId}/takeover`, {
          method: "POST",
        })
      )
      setTransferred(true)
      toast.success("Call transferred to your softphone")
      // Answer WebRTC softphone if ringing
      setTimeout(() => {
        if (status === "ready") {
          answer?.()
        }
      }, 2000)
    } catch (err) {
      console.error("Takeover failed:", err)
      notifyError("Failed to take over call", err)
    } finally {
      setTakingOver(false)
    }
  }

  if (!activeCall?.active) return null

  return (
    <div className="bg-coral/15 border-b border-coral/30 px-4 py-2.5 flex items-center justify-between text-sm transition-all duration-300">
      <div className="flex items-center gap-3">
        <span className="flex h-2.5 w-2.5 relative">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-coral opacity-75"></span>
          <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-coral"></span>
        </span>
        <div className="flex items-center gap-2">
          <span className="font-semibold text-foreground">
            Live Inbound Call:{" "}
            <span className="font-mono text-coral font-bold">
              {activeCall.from || "Incoming"}
            </span>
          </span>
          <span className="text-xs text-muted-foreground hidden sm:inline">
            • Handled by AI Receptionist
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2">
        {transferred ? (
          <span className="inline-flex items-center gap-1.5 text-xs text-green-400 font-medium px-3 py-1 bg-green-500/10 rounded-full border border-green-500/20">
            <Check className="size-3.5" /> Transferred to your softphone
          </span>
        ) : (
          <Button
            size="sm"
            onClick={handleTakeover}
            disabled={takingOver}
            className="bg-coral hover:bg-coral/90 text-white font-medium text-xs h-7 px-3 gap-1.5 shadow-sm"
          >
            <PhoneForwarded className="size-3.5" />
            {takingOver ? "Transferring..." : "Take Over Call"}
          </Button>
        )}
      </div>
    </div>
  )
}
