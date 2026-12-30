import { SidebarTrigger } from "@/components/ui/sidebar"
import { Plug } from "lucide-react"

export default function IntegrationsPage() {
  return (
    <div className="flex flex-col h-full">
      <div className="flex flex-1 items-center justify-center">
        <div className="text-center space-y-3">
          <Plug className="mx-auto size-12 text-muted-foreground" />
          <h2 className="text-2xl font-bold">Integrations</h2>
          <p className="text-muted-foreground">Coming soon — connect CRMs and external integrations here.</p>
        </div>
      </div>
    </div>
  )
}
