import { useCallback, useEffect, useMemo, useState, type SubmitEvent } from 'react'
import { Link } from 'react-router-dom'
import ReactMarkdown, { type Components } from 'react-markdown'
import {
  AlertCircle,
  ArrowUpRight,
  Clock,
  Cpu,
  FileText,
  History,
  RefreshCw,
  Search,
  X,
} from 'lucide-react'
import { api } from '../api/client'
import {
  extractApiErrorMessage,
  type ConversationItem,
  type DocumentFileType,
  type DocumentItem,
  type DocumentsListResponse,
  type HistoryListResponse,
} from '../types/api'

function formatDateTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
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

const markdownComponents: Components = {
  h1: ({ children }) => (
    <h3 className="mt-2 mb-1 text-sm font-semibold text-neutral-900 first:mt-0">
      {children}
    </h3>
  ),
  h2: ({ children }) => (
    <h4 className="mt-2 mb-1 text-sm font-semibold text-neutral-900 first:mt-0">
      {children}
    </h4>
  ),
  h3: ({ children }) => (
    <h5 className="mt-2 mb-1 text-xs font-semibold text-neutral-900 first:mt-0">
      {children}
    </h5>
  ),
  p: ({ children }) => (
    <p className="mb-2 text-sm leading-relaxed text-neutral-700 last:mb-0">
      {children}
    </p>
  ),
  ul: ({ children }) => (
    <ul className="mb-2 list-disc space-y-1 pl-5 text-sm text-neutral-700">
      {children}
    </ul>
  ),
  ol: ({ children }) => (
    <ol className="mb-2 list-decimal space-y-1 pl-5 text-sm text-neutral-700">
      {children}
    </ol>
  ),
  li: ({ children }) => <li className="leading-relaxed">{children}</li>,
  code: ({ children, className }) => {
    const isBlock = Boolean(className)
    if (isBlock) {
      return (
        <code className="block overflow-x-auto rounded-lg bg-neutral-900 p-2.5 font-mono text-xs text-neutral-100">
          {children}
        </code>
      )
    }
    return (
      <code className="rounded bg-neutral-100 px-1.5 py-0.5 font-mono text-xs text-neutral-900">
        {children}
      </code>
    )
  },
  pre: ({ children }) => <pre className="my-2 overflow-x-auto">{children}</pre>,
}

export function HistoryPage() {
  const [conversations, setConversations] = useState<ConversationItem[]>([])
  const [documents, setDocuments] = useState<DocumentItem[]>([])
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)

  const [searchInput, setSearchInput] = useState<string>('')
  const [activeSearch, setActiveSearch] = useState<string>('')
  const [selectedDocId, setSelectedDocId] = useState<string>('')
  const [selectedModel, setSelectedModel] = useState<string>('')
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({})

  const fetchHistory = useCallback(
    async (search: string, documentId: string, model: string) => {
      setIsLoading(true)
      setError(null)
      try {
        const params: Record<string, string | number> = { limit: 50 }
        if (search.trim()) params.search = search.trim()
        if (documentId) params.documentId = documentId
        if (model) params.model = model

        const { data } = await api.get<HistoryListResponse>('/history', {
          params,
        })
        setConversations(data.conversations ?? [])
      } catch (err) {
        const message = await extractApiErrorMessage(
          err,
          'Unable to load conversation history.',
        )
        setError(message)
      } finally {
        setIsLoading(false)
      }
    },
    [],
  )

  useEffect(() => {
    let isCancelled = false

    api
      .get<DocumentsListResponse>('/documents')
      .then(({ data }) => {
        if (!isCancelled) {
          setDocuments(data.documents ?? [])
        }
      })
      .catch(() => {
        // Non-fatal: history can still load without the filter dropdown list.
      })

    return () => {
      isCancelled = true
    }
  }, [])

  useEffect(() => {
    let isCancelled = false

    const params: Record<string, string | number> = { limit: 50 }
    if (activeSearch.trim()) params.search = activeSearch.trim()
    if (selectedDocId) params.documentId = selectedDocId
    if (selectedModel) params.model = selectedModel

    api
      .get<HistoryListResponse>('/history', { params })
      .then(({ data }) => {
        if (!isCancelled) {
          setConversations(data.conversations ?? [])
          setError(null)
        }
      })
      .catch(async (err) => {
        const message = await extractApiErrorMessage(
          err,
          'Unable to load conversation history.',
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
  }, [activeSearch, selectedDocId, selectedModel])

  const availableModels = useMemo(() => {
    const models = new Set<string>()
    for (const conv of conversations) {
      if (conv.model) models.add(conv.model)
    }
    if (selectedModel && selectedModel !== 'flash-lite' && selectedModel !== 'pro') {
      models.add(selectedModel)
    }
    return Array.from(models).sort()
  }, [conversations, selectedModel])

  function handleSearchSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    setIsLoading(true)
    setActiveSearch(searchInput)
  }

  function handleClearSearch() {
    setSearchInput('')
    if (activeSearch) {
      setIsLoading(true)
      setActiveSearch('')
    }
  }

  function handleResetFilters() {
    setSearchInput('')
    setIsLoading(true)
    setActiveSearch('')
    setSelectedDocId('')
    setSelectedModel('')
  }

  function toggleExpanded(id: string) {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  const hasActiveFilter = Boolean(
    activeSearch.trim() || selectedDocId || selectedModel,
  )

  return (
    <div className="space-y-6">
      {/* Search & Filters */}
      <section className="space-y-3 rounded-xl border border-neutral-200 bg-white p-4 shadow-2xs">
        <form
          onSubmit={handleSearchSubmit}
          className="flex flex-col gap-2 sm:flex-row sm:items-center"
        >
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-neutral-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.currentTarget.value)}
              placeholder="Search questions, answers, or document names..."
              aria-label="Search chat history"
              className="w-full rounded-lg border border-neutral-200 bg-neutral-50 py-2 pr-8 pl-9 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-900 focus:bg-white focus:outline-none"
            />
            {searchInput && (
              <button
                type="button"
                onClick={handleClearSearch}
                aria-label="Clear search"
                className="absolute top-1/2 right-2.5 -translate-y-1/2 text-neutral-400 hover:text-neutral-700"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
          <button
            type="submit"
            className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800"
          >
            Search
          </button>
        </form>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="history-document-filter"
              className="mb-1 block text-xs font-medium text-neutral-500"
            >
              Filter by Document
            </label>
            <select
              id="history-document-filter"
              value={selectedDocId}
              onChange={(event) => {
                setIsLoading(true)
                setSelectedDocId(event.currentTarget.value)
              }}
              className="w-full rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm text-neutral-900 focus:border-neutral-900 focus:bg-white focus:outline-none"
            >
              <option value="">All documents</option>
              {documents.map((doc) => (
                <option key={doc._id} value={doc._id}>
                  {doc.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="history-model-filter"
              className="mb-1 block text-xs font-medium text-neutral-500"
            >
              Filter by Model
            </label>
            <select
              id="history-model-filter"
              value={selectedModel}
              onChange={(event) => {
                setIsLoading(true)
                setSelectedModel(event.currentTarget.value)
              }}
              className="w-full rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm text-neutral-900 focus:border-neutral-900 focus:bg-white focus:outline-none"
            >
              <option value="">All models</option>
              <option value="flash-lite">Fast (flash-lite)</option>
              <option value="pro">Thinking (pro)</option>
              {availableModels.map((modelName) => (
                <option key={modelName} value={modelName}>
                  {modelName}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Results List */}
      {isLoading ? (
        <div className="space-y-4">
          {[0, 1, 2].map((item) => (
            <div
              key={item}
              className="h-40 animate-pulse rounded-xl border border-neutral-200 bg-white p-5"
            >
              <div className="h-4 w-2/3 rounded bg-neutral-200" />
              <div className="mt-3 h-3 w-1/4 rounded bg-neutral-100" />
              <div className="mt-4 h-14 rounded bg-neutral-100" />
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="rounded-xl border border-red-200 bg-white p-8 text-center">
          <AlertCircle
            className="mx-auto h-8 w-8 text-red-600"
            aria-hidden="true"
          />
          <h2 className="mt-3 text-base font-semibold text-neutral-900">
            Unable to load chat history
          </h2>
          <p className="mt-1 text-sm text-neutral-600">{error}</p>
          <button
            type="button"
            onClick={() =>
              void fetchHistory(activeSearch, selectedDocId, selectedModel)
            }
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Retry
          </button>
        </div>
      ) : conversations.length === 0 ? (
        <div className="rounded-xl border border-dashed border-neutral-300 bg-white p-10 text-center">
          <History
            className="mx-auto h-9 w-9 text-neutral-400"
            aria-hidden="true"
          />
          <h2 className="mt-3 text-base font-semibold text-neutral-900">
            {hasActiveFilter
              ? 'No matching conversations found'
              : 'No chat history yet'}
          </h2>
          <p className="mt-1 text-sm text-neutral-500">
            {hasActiveFilter
              ? 'Try adjusting your search query, document filter, or model filter.'
              : 'Ask questions about your documents in Ask AI and your conversations will appear here.'}
          </p>
          {hasActiveFilter ? (
            <button
              type="button"
              onClick={handleResetFilters}
              className="mt-4 rounded-lg border border-neutral-200 bg-white px-4 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-100"
            >
              Reset filters
            </button>
          ) : (
            <Link
              to="/chat"
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800"
            >
              Ask AI a question
            </Link>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {conversations.map((conv) => {
            const docObj =
              typeof conv.document === 'string' ? null : conv.document
            const docId =
              typeof conv.document === 'string'
                ? conv.document
                : conv.document?._id
            const isLong = conv.answer.length > 500
            const isExpanded = Boolean(expandedIds[conv._id])
            const answerText =
              isLong && !isExpanded
                ? `${conv.answer.slice(0, 500).trimEnd()}...`
                : conv.answer

            return (
              <article
                key={conv._id}
                className="rounded-xl border border-neutral-200 bg-white p-5 shadow-2xs"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <h2 className="text-base font-semibold text-neutral-900">
                      {conv.question}
                    </h2>

                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-neutral-500">
                      {docId && (
                        <Link
                          to={`/documents/${docId}`}
                          className="inline-flex items-center gap-1.5 rounded-md border border-neutral-200 bg-neutral-50 px-2 py-0.5 font-medium text-neutral-700 hover:bg-neutral-100"
                        >
                          <FileText className="h-3 w-3" aria-hidden="true" />
                          {docObj?.fileType && (
                            <span
                              className={`rounded border px-1 text-[10px] font-semibold uppercase ${fileTypeBadge(docObj.fileType)}`}
                            >
                              {docObj.fileType}
                            </span>
                          )}
                          <span className="max-w-56 truncate">
                            {docObj?.name ?? 'View document'}
                          </span>
                        </Link>
                      )}

                      {conv.model && (
                        <span className="inline-flex items-center gap-1 rounded bg-neutral-100 px-2 py-0.5 font-mono text-[11px] font-medium text-neutral-700">
                          <Cpu className="h-3 w-3" aria-hidden="true" />
                          {conv.model}
                        </span>
                      )}

                      {typeof conv.tokensUsed === 'number' && (
                        <span>{conv.tokensUsed.toLocaleString()} tokens</span>
                      )}

                      {typeof conv.responseTimeMs === 'number' && (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" aria-hidden="true" />
                          {conv.responseTimeMs} ms
                        </span>
                      )}

                      <span>{formatDateTime(conv.createdAt)}</span>
                    </div>
                  </div>

                  <Link
                    to={`/chat/${conv._id}`}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-neutral-900 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-neutral-800"
                  >
                    <span>Open in Chat</span>
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>

                <div className="mt-4 rounded-lg border border-neutral-100 bg-neutral-50/70 p-4">
                  <ReactMarkdown components={markdownComponents}>
                    {answerText}
                  </ReactMarkdown>

                  {isLong && (
                    <button
                      type="button"
                      onClick={() => toggleExpanded(conv._id)}
                      className="mt-2 text-xs font-semibold text-neutral-800 underline underline-offset-2 hover:text-neutral-950"
                    >
                      {isExpanded ? 'Show less' : 'Read full answer'}
                    </button>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
