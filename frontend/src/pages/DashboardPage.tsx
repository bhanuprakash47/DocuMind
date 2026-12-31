import { useCallback, useEffect, useState, type ReactElement, type SubmitEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertCircle,
  ArrowRight,
  Clock,
  Cpu,
  FileText,
  FolderOpen,
  Loader2,
  MessageSquare,
  RefreshCw,
  Search,
  Sparkles,
  Upload,
  X,
} from 'lucide-react'
import { api } from '../api/client'
import {
  extractApiErrorMessage,
  type DashboardData,
  type DocumentFileType,
} from '../types/api'

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB']
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1)
  const value = bytes / 1024 ** idx
  return `${value >= 10 || idx === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[idx]}`
}

function formatDate(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

function fileTypeBadge(fileType: DocumentFileType): string {
  switch (fileType) {
    case 'pdf':
      return 'bg-red-50 text-red-700 border-red-200'
    case 'md':
      return 'bg-blue-50 text-blue-700 border-blue-200'
    case 'txt':
    default:
      return 'bg-neutral-100 text-neutral-700 border-neutral-200'
  }
}

export function DashboardPage() {
  const [search, setSearchValue] = useState<string>('')
  const [activeQuery, setActiveQuery] = useState<string>('')
  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null)
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [isSearching, setIsSearching] = useState<boolean>(false)
  const [error, setError] = useState<string | null>(null)

  const loadDashboard = useCallback(async (query: string, initial = false) => {
    if (initial) {
      setIsLoading(true)
    } else {
      setIsSearching(true)
    }
    setError(null)

    try {
      const trimmed = query.trim()
      const { data } = await api.get<DashboardData>('/dashboard', {
        params: trimmed ? { search: trimmed } : undefined,
      })
      setDashboardData(data)
      setActiveQuery(trimmed)
    } catch (err) {
      const message = await extractApiErrorMessage(
        err,
        'Unable to load dashboard metrics.',
      )
      setError(message)
    } finally {
      setIsLoading(false)
      setIsSearching(false)
    }
  }, [])

  useEffect(() => {
    let isCancelled = false

    api
      .get<DashboardData>('/dashboard')
      .then(({ data }) => {
        if (!isCancelled) {
          setDashboardData(data)
          setError(null)
        }
      })
      .catch(async (err) => {
        const message = await extractApiErrorMessage(
          err,
          'Unable to load dashboard metrics.',
        )
        if (!isCancelled) {
          setError(message)
        }
      })
      .finally(() => {
        if (!isCancelled) {
          setIsLoading(false)
        }
      })

    return () => {
      isCancelled = true
    }
  }, [])

  function handleSearchSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    void loadDashboard(search, false)
  }

  function handleClearSearch() {
    setSearchValue('')
    void loadDashboard('', false)
  }

  const renderDocumentsSummary = (): ReactElement => {
    const summary = dashboardData?.documentsSummary
    if (!summary) return <div />

    const total = summary.totalDocuments
    const breakdown = summary.fileTypeBreakdown

    return (
      <section className="flex flex-col rounded-xl border border-neutral-200 bg-white p-5 shadow-2xs">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-neutral-500">
              Documents
            </p>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-2xl font-semibold tracking-tight text-neutral-900">
                {total}
              </span>
              <span className="text-xs text-neutral-500">
                {formatBytes(summary.totalSizeBytes)} total
              </span>
            </div>
          </div>
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-neutral-100 text-neutral-700">
            <FolderOpen className="h-4 w-4" aria-hidden="true" />
          </span>
        </div>

        <div className="mb-4 grid grid-cols-3 gap-2">
          {(['pdf', 'txt', 'md'] as const).map((type) => (
            <div
              key={type}
              className="rounded-lg border border-neutral-100 bg-neutral-50 px-2.5 py-2 text-center"
            >
              <p className="text-[11px] font-semibold uppercase text-neutral-500">
                {type}
              </p>
              <p className="mt-0.5 text-sm font-semibold text-neutral-900">
                {breakdown[type] ?? 0}
              </p>
            </div>
          ))}
        </div>

        <div className="flex-1">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
              Recent Uploads
            </h3>
            <Link
              to="/documents"
              className="text-xs font-medium text-neutral-700 hover:text-neutral-900 hover:underline"
            >
              View all
            </Link>
          </div>

          {summary.recentUploads.length === 0 ? (
            <div className="rounded-lg border border-dashed border-neutral-200 bg-neutral-50 p-4 text-center">
              <p className="text-xs text-neutral-500">No documents uploaded yet.</p>
              <Link
                to="/documents"
                className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-neutral-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-neutral-800"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                Upload document
              </Link>
            </div>
          ) : (
            <ul className="space-y-2">
              {summary.recentUploads.map((doc) => (
                <li key={doc._id}>
                  <Link
                    to={`/documents/${doc._id}`}
                    className="flex items-center justify-between gap-2 rounded-lg border border-neutral-100 px-3 py-2 text-sm transition-colors hover:border-neutral-200 hover:bg-neutral-50"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className={`shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase ${fileTypeBadge(doc.fileType)}`}
                      >
                        {doc.fileType}
                      </span>
                      <span className="truncate font-medium text-neutral-800">
                        {doc.name}
                      </span>
                    </div>
                    <span className="shrink-0 text-xs text-neutral-400">
                      {formatBytes(doc.metadata.sizeBytes)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    )
  }

  const renderChatHistorySummary = (): ReactElement => {
    const summary = dashboardData?.chatSummary
    if (!summary) return <div />

    return (
      <section className="flex flex-col rounded-xl border border-neutral-200 bg-white p-5 shadow-2xs">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-neutral-500">
              AI Conversations
            </p>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-2xl font-semibold tracking-tight text-neutral-900">
                {summary.totalChats}
              </span>
              <span className="inline-flex items-center gap-1 text-xs text-neutral-500">
                <Clock className="h-3 w-3" aria-hidden="true" />
                {Math.round(summary.avgResponseTimeMs)} ms avg
              </span>
            </div>
          </div>
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-neutral-100 text-neutral-700">
            <MessageSquare className="h-4 w-4" aria-hidden="true" />
          </span>
        </div>

        <div className="flex-1">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
              Recent Chats
            </h3>
            <Link
              to="/history"
              className="text-xs font-medium text-neutral-700 hover:text-neutral-900 hover:underline"
            >
              View history
            </Link>
          </div>

          {summary.recentChats.length === 0 ? (
            <div className="rounded-lg border border-dashed border-neutral-200 bg-neutral-50 p-4 text-center">
              <p className="text-xs text-neutral-500">No conversations yet.</p>
              <Link
                to="/chat"
                className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-neutral-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-neutral-800"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Ask AI
              </Link>
            </div>
          ) : (
            <ul className="space-y-2">
              {summary.recentChats.map((chat) => {
                const docName =
                  typeof chat.document === 'string'
                    ? 'Document'
                    : chat.document?.name ?? 'Document'
                return (
                  <li key={chat._id}>
                    <Link
                      to={`/chat/${chat._id}`}
                      className="block rounded-lg border border-neutral-100 px-3 py-2 transition-colors hover:border-neutral-200 hover:bg-neutral-50"
                    >
                      <p className="truncate text-sm font-medium text-neutral-800">
                        {chat.question}
                      </p>
                      <div className="mt-1 flex items-center justify-between gap-2 text-xs text-neutral-400">
                        <span className="truncate">{docName}</span>
                        <span className="shrink-0">{formatDate(chat.createdAt)}</span>
                      </div>
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </section>
    )
  }

  const renderTokensSummary = (): ReactElement => {
    const summary = dashboardData?.tokenSummary
    if (!summary) return <div />

    return (
      <section className="flex flex-col rounded-xl border border-neutral-200 bg-white p-5 shadow-2xs">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-neutral-500">
              Token Usage
            </p>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-2xl font-semibold tracking-tight text-neutral-900">
                {summary.totalTokens.toLocaleString()}
              </span>
              <span className="text-xs text-neutral-500">tokens total</span>
            </div>
          </div>
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-neutral-100 text-neutral-700">
            <Cpu className="h-4 w-4" aria-hidden="true" />
          </span>
        </div>

        <div className="flex-1">
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-neutral-500">
            By Model
          </h3>

          {summary.modelBreakdown.length === 0 ? (
            <div className="rounded-lg border border-dashed border-neutral-200 bg-neutral-50 p-4 text-center">
              <p className="text-xs text-neutral-500">
                Token usage appears here after your first AI question.
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {summary.modelBreakdown.map((item) => {
                const share =
                  summary.totalTokens > 0
                    ? Math.round((item.totalTokens / summary.totalTokens) * 100)
                    : 0
                return (
                  <li
                    key={item.model}
                    className="rounded-lg border border-neutral-100 bg-neutral-50 p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-mono text-xs font-medium text-neutral-800">
                        {item.model}
                      </span>
                      <span className="shrink-0 text-xs font-semibold text-neutral-900">
                        {item.totalTokens.toLocaleString()} tok
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-neutral-200">
                      <div
                        className="h-full rounded-full bg-neutral-900"
                        style={{ width: `${Math.max(share, 4)}%` }}
                      />
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-[11px] text-neutral-500">
                      <span>
                        {item.requestCount}{' '}
                        {item.requestCount === 1 ? 'request' : 'requests'}
                      </span>
                      <span>{share}% of total</span>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </section>
    )
  }

  if (isLoading && !dashboardData) {
    return (
      <div className="space-y-6">
        <div className="h-12 w-full animate-pulse rounded-xl bg-neutral-200/70" />
        <div className="grid gap-5 lg:grid-cols-3">
          {[0, 1, 2].map((item) => (
            <div
              key={item}
              className="h-72 animate-pulse rounded-xl border border-neutral-200 bg-white p-5"
            >
              <div className="h-4 w-24 rounded bg-neutral-200" />
              <div className="mt-3 h-7 w-16 rounded bg-neutral-200" />
              <div className="mt-6 space-y-2">
                <div className="h-10 rounded bg-neutral-100" />
                <div className="h-10 rounded bg-neutral-100" />
                <div className="h-10 rounded bg-neutral-100" />
              </div>
            </div>
          ))}
        </div>
      </div>
    )
  }

  if (error && !dashboardData) {
    return (
      <div className="rounded-xl border border-red-200 bg-white p-8 text-center">
        <AlertCircle
          className="mx-auto h-8 w-8 text-red-600"
          aria-hidden="true"
        />
        <h2 className="mt-3 text-base font-semibold text-neutral-900">
          Failed to load dashboard
        </h2>
        <p className="mt-1 text-sm text-neutral-600">{error}</p>
        <button
          type="button"
          onClick={() => void loadDashboard(search, true)}
          className="mt-4 inline-flex items-center gap-2 rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Retry
        </button>
      </div>
    )
  }

  const recentSearches = dashboardData?.searchResults ?? []
  const isWorkspaceEmpty =
    dashboardData &&
    dashboardData.documentsSummary.totalDocuments === 0 &&
    dashboardData.chatSummary.totalChats === 0

  return (
    <div className="space-y-6">
      {/* Search & Quick Actions */}
      <div className="flex flex-col gap-3 rounded-xl border border-neutral-200 bg-white p-4 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
        <form
          onSubmit={handleSearchSubmit}
          className="flex flex-1 items-center gap-2"
        >
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-neutral-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearchValue(event.currentTarget.value)}
              placeholder="Search documents and conversations..."
              aria-label="Search documents and conversations"
              className="w-full rounded-lg border border-neutral-200 bg-neutral-50 py-2 pr-8 pl-9 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-900 focus:bg-white focus:outline-none"
            />
            {search && (
              <button
                type="button"
                onClick={handleClearSearch}
                aria-label="Clear search"
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-0.5 text-neutral-400 hover:text-neutral-700"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
          <button
            type="submit"
            disabled={isSearching}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-neutral-800 disabled:opacity-60"
          >
            {isSearching ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Search className="h-4 w-4" aria-hidden="true" />
            )}
            <span>Search</span>
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/documents"
            className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3 py-2 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-100 sm:text-sm"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            <span>Documents</span>
          </Link>
          <Link
            to="/chat"
            className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3 py-2 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-100 sm:text-sm"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span>Ask AI</span>
          </Link>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void loadDashboard(search, false)}
            className="shrink-0 font-medium underline underline-offset-2"
          >
            Retry
          </button>
        </div>
      )}

      {/* Search Results */}
      {activeQuery && (
        <section className="rounded-xl border border-neutral-200 bg-white p-5 shadow-2xs">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-neutral-900">
              Search results for &ldquo;{activeQuery}&rdquo; ({recentSearches.length})
            </h2>
            <button
              type="button"
              onClick={handleClearSearch}
              className="text-xs font-medium text-neutral-500 hover:text-neutral-900"
            >
              Clear filter
            </button>
          </div>

          {recentSearches.length === 0 ? (
            <p className="rounded-lg border border-dashed border-neutral-200 bg-neutral-50 px-4 py-6 text-center text-sm text-neutral-500">
              No matching documents or conversations found.
            </p>
          ) : (
            <ul className="divide-y divide-neutral-100">
              {recentSearches.map((each) => (
                <li key={`${each.type}-${each.id}`}>
                  <Link
                    to={
                      each.type === 'document'
                        ? `/documents/${each.id}`
                        : `/chat/${each.id}`
                    }
                    className="flex items-center justify-between gap-3 py-3 transition-colors hover:bg-neutral-50"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                          each.type === 'document'
                            ? 'bg-neutral-100 text-neutral-700'
                            : 'bg-neutral-900 text-white'
                        }`}
                      >
                        {each.type === 'document' ? (
                          <FileText className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <MessageSquare className="h-4 w-4" aria-hidden="true" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-neutral-900">
                          {each.title}
                        </p>
                        <p className="truncate text-xs text-neutral-500">
                          {each.subtitle}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2 text-xs text-neutral-400">
                      <span className="rounded border border-neutral-200 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-neutral-600">
                        {each.type}
                      </span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* Empty Workspace Onboarding CTA */}
      {isWorkspaceEmpty && !activeQuery && (
        <section className="rounded-xl border border-neutral-200 bg-white p-6 text-center shadow-2xs">
          <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-neutral-900 text-white">
            <FileText className="h-5 w-5" aria-hidden="true" />
          </span>
          <h2 className="mt-3 text-base font-semibold text-neutral-900">
            Build your AI knowledge base
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-neutral-500">
            Upload a PDF, Markdown, or plain text document (up to 5 MB) and start
            asking questions powered by Gemini.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <Link
              to="/documents"
              className="inline-flex items-center gap-2 rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800"
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              Upload your first document
            </Link>
          </div>
        </section>
      )}

      {/* Summary Cards Grid */}
      <div className="grid gap-5 lg:grid-cols-3">
        {renderDocumentsSummary()}
        {renderChatHistorySummary()}
        {renderTokensSummary()}
      </div>
    </div>
  )
}
