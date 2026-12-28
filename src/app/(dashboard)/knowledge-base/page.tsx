"use client"

import { useCallback, useEffect, useState } from "react"
import { BookOpen, Loader2, Search, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { useApiClient } from "@/lib/api"

type KnowledgeStatus = {
  vectorStore: string
  embeddingProvider: string
  embeddingDimensions: number
  documentCount: number
  vectorCount: number
  ready: boolean
}

type KnowledgeDocument = {
  id: string
  title: string
  content: string
  createdAt: string
}

type SearchHit = {
  id: string
  title: string
  content: string
  score: number
}

export default function KnowledgeBasePage() {
  const { apiFetch } = useApiClient()
  const [status, setStatus] = useState<KnowledgeStatus | null>(null)
  const [documents, setDocuments] = useState<KnowledgeDocument[]>([])
  const [hits, setHits] = useState<SearchHit[]>([])
  const [title, setTitle] = useState("")
  const [content, setContent] = useState("")
  const [query, setQuery] = useState("")
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [searching, setSearching] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const readError = async (res: Response) => {
    const text = await res.text()
    try {
      const parsed = JSON.parse(text)
      return parsed.message || text
    } catch {
      return text || `Request failed (${res.status})`
    }
  }

  const load = useCallback(async () => {
    setError(null)
    try {
      const [statusRes, docsRes] = await Promise.all([
        apiFetch("/knowledge/status"),
        apiFetch("/knowledge/documents"),
      ])

      if (!statusRes.ok) {
        throw new Error(await readError(statusRes))
      }
      if (!docsRes.ok) {
        throw new Error(await readError(docsRes))
      }

      setStatus(await statusRes.json())
      setDocuments(await docsRes.json())
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load knowledge base")
    } finally {
      setLoading(false)
    }
  }, [apiFetch])

  useEffect(() => {
    load()
  }, [load])

  const handleCreate = async () => {
    if (!title.trim() || !content.trim()) return
    setSaving(true)
    setError(null)
    try {
      const res = await apiFetch("/knowledge/documents", {
        method: "POST",
        body: JSON.stringify({ title: title.trim(), content: content.trim() }),
      })
      if (!res.ok) {
        throw new Error(await readError(res))
      }
      setTitle("")
      setContent("")
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save document")
    } finally {
      setSaving(false)
    }
  }

  const handleSearch = async () => {
    if (!query.trim()) return
    setSearching(true)
    setError(null)
    try {
      const res = await apiFetch("/knowledge/search", {
        method: "POST",
        body: JSON.stringify({ query: query.trim(), topK: 5 }),
      })
      if (!res.ok) {
        throw new Error(await readError(res))
      }
      setHits(await res.json())
    } catch (err) {
      setError(err instanceof Error ? err.message : "Search failed")
    } finally {
      setSearching(false)
    }
  }

  const handleDelete = async (id: string) => {
    setError(null)
    try {
      const res = await apiFetch(`/knowledge/documents/${id}`, {
        method: "DELETE",
      })
      if (!res.ok) {
        throw new Error(await readError(res))
      }
      setHits((current) => current.filter((hit) => hit.id !== id))
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete document")
    }
  }

  return (
    <div className="flex flex-col gap-6 p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">Knowledge Base</h2>
          <p className="text-muted-foreground">
            Add documents, then search them by meaning through the active vector store.
          </p>
        </div>
        <BookOpen className="size-8 text-muted-foreground" />
      </div>

      {error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-4">
        <Card size="sm">
          <CardHeader>
            <CardDescription>Vector store</CardDescription>
            <CardTitle>{status?.vectorStore ?? "—"}</CardTitle>
          </CardHeader>
        </Card>
        <Card size="sm">
          <CardHeader>
            <CardDescription>Embeddings</CardDescription>
            <CardTitle>
              {status
                ? `${status.embeddingProvider} · ${status.embeddingDimensions}d`
                : "—"}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card size="sm">
          <CardHeader>
            <CardDescription>Documents</CardDescription>
            <CardTitle>{status?.documentCount ?? "—"}</CardTitle>
          </CardHeader>
        </Card>
        <Card size="sm">
          <CardHeader>
            <CardDescription>Vectors</CardDescription>
            <CardTitle>{status?.vectorCount ?? "—"}</CardTitle>
          </CardHeader>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Add document</CardTitle>
            <CardDescription>
              The backend embeds the text, then upserts it into the configured store.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Input
              placeholder="Title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
            <Textarea
              placeholder="Document content"
              value={content}
              onChange={(event) => setContent(event.target.value)}
            />
            <Button onClick={handleCreate} disabled={saving || !title.trim() || !content.trim()}>
              {saving && <Loader2 className="animate-spin" />}
              Save and index
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Semantic search</CardTitle>
            <CardDescription>
              Query with natural language. Results are ranked by vector similarity.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex gap-2">
              <Input
                placeholder="Ask a question"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    handleSearch()
                  }
                }}
              />
              <Button onClick={handleSearch} disabled={searching || !query.trim()}>
                {searching ? <Loader2 className="animate-spin" /> : <Search />}
                Search
              </Button>
            </div>
            <div className="space-y-2">
              {hits.length === 0 ? (
                <p className="text-sm text-muted-foreground">No search results yet.</p>
              ) : (
                hits.map((hit) => (
                  <div key={hit.id} className="rounded-lg border p-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-medium">{hit.title}</p>
                      <span className="text-xs text-muted-foreground">
                        {(hit.score * 100).toFixed(1)}%
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-muted-foreground">{hit.content}</p>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Indexed documents</CardTitle>
          <CardDescription>
            Documents stored for your account and mirrored in the vector store.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading…</p>
          ) : documents.length === 0 ? (
            <p className="text-sm text-muted-foreground">No documents yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Title</TableHead>
                  <TableHead>Content</TableHead>
                  <TableHead className="w-16" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {documents.map((document) => (
                  <TableRow key={document.id}>
                    <TableCell className="font-medium whitespace-normal">
                      {document.title}
                    </TableCell>
                    <TableCell className="max-w-xl whitespace-normal text-muted-foreground">
                      {document.content}
                    </TableCell>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => handleDelete(document.id)}
                      >
                        <Trash2 />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
