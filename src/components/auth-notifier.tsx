"use client"

import { useEffect } from "react"
import { usePathname } from "next/navigation"
import { useAuth } from "@clerk/nextjs"
import { toast } from "@/lib/notify"

const SESSION_KEY = "numainda:auth-session"
const FLOW_KEY = "numainda:auth-flow"
const SIGNED_OUT = "signed-out"

// Clerk's prebuilt forms expose no error callback, so read the errors they render.
const CLERK_ERROR_SELECTOR =
  '[data-testid="form-feedback-error"], .cl-alertTextContainer__danger'

function authFlow(pathname: string) {
  if (pathname.startsWith("/sign-in")) return "sign-in"
  if (pathname.startsWith("/sign-up")) return "sign-up"
  return null
}

export function AuthNotifier() {
  const { isLoaded, sessionId } = useAuth()
  const pathname = usePathname()
  const flow = authFlow(pathname ?? "")

  useEffect(() => {
    if (flow) sessionStorage.setItem(FLOW_KEY, flow)
  }, [flow])

  useEffect(() => {
    if (!isLoaded) return
    const current = sessionId ?? SIGNED_OUT
    const previous = sessionStorage.getItem(SESSION_KEY)
    sessionStorage.setItem(SESSION_KEY, current)
    if (!previous || previous === current) return

    if (current === SIGNED_OUT) {
      toast.success("Signed out", { id: "auth" })
    } else {
      const signedUp = sessionStorage.getItem(FLOW_KEY) === "sign-up"
      toast.success(signedUp ? "Account created" : "Signed in successfully", { id: "auth" })
      sessionStorage.removeItem(FLOW_KEY)
    }
  }, [isLoaded, sessionId])

  useEffect(() => {
    if (!flow) return
    const title = flow === "sign-up" ? "Sign up failed" : "Sign in failed"
    let lastMessage = ""
    let timer: ReturnType<typeof setTimeout> | undefined

    const check = () => {
      const message = Array.from(document.querySelectorAll<HTMLElement>(CLERK_ERROR_SELECTOR))
        .filter((el) => getComputedStyle(el).visibility !== "hidden")
        .map((el) => el.textContent?.trim() ?? "")
        .filter(Boolean)
        .join(" ")
      if (message && message !== lastMessage) {
        toast.error(title, { id: "auth-error", description: message })
      }
      lastMessage = message
    }

    const schedule = () => {
      clearTimeout(timer)
      timer = setTimeout(check, 150)
    }

    const observer = new MutationObserver(schedule)
    observer.observe(document.body, { childList: true, subtree: true, characterData: true })

    return () => {
      observer.disconnect()
      clearTimeout(timer)
    }
  }, [flow])

  return null
}
