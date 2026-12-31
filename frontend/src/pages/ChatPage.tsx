import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type SubmitEvent,
} from 'react'
import { Link, useParams } from 'react-router-dom'
import axios from 'axios'
import ReactMarkdown, { type Components } from 'react-markdown'
import {
  AlertCircle,
  AlertTriangle,
  Brain,
  Clock,
  Cpu,
  Eye,
  FileText,
  Loader2,
  MessageSquare,
  RefreshCw,
  Send,
  Sparkles,
  Upload,
  Zap,
} from 'lucide-react'
import { api } from '../api/client'
import {
  extractApiErrorMessage,
  type ApiErrorResponse,
  type AskResponse,
  type ConversationItem,
  type DocumentItem,
  type DocumentsListResponse,
  type HistoryDetailResponse,
  type HistoryListResponse,
} from '../types/api'

const SUGGESTED_QUESTIONS = [
  'Summarize the main points of this document.',
  'What are the key takeaways or action items?',
  'Explain any important technical terms or metrics mentioned.',
]

function formatTimestamp(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

const markdownComponents: Components = {
  h1: ({ children }) => (
    <h3 className="mt-3 mb-1.5 text-base font-semibold text-neutral-900 first:mt-0">
      {children}
    </h3>
  ),
  h2: ({ children }) => (
    <h4 className="mt-3 mb-1.5 text-sm font-semibold text-neutral-900 first:mt-0">
      {children}
    </h4>
  ),
  h3: ({ children }) => (
    <h5 className="mt-2.5 mb-1 text-sm font-semibold text-neutral-900 first:mt-0">
      {children}
    </h5>
  ),
  p: ({ children }) => (
    <p className="mb-2.5 text-sm leading-relaxed text-neutral-800 last:mb-0">
      {children}
    </p>
  ),
  ul: ({ children }) => (
    <ul className="mb-2.5 list-disc space-y-1 pl-5 text-sm text-neutral-800">
      {children}
    </ul>
  ),
  ol: ({ children }) => (
    <ol className="mb-2.5 list-decimal space-y-1 pl-5 text-sm text-neutral-800">
      {children}
    </ol>
  ),
  li: ({ children }) => <li className="leading-relaxed">{children}</li>,
  blockquote: ({ children }) => (
    <blockquote className="my-2 border-l-3 border-neutral-300 pl-3 text-sm italic text-neutral-600">
      {children}
    </blockquote>
  ),
  code: ({ children, className }) => {
    const isBlock = Boolean(className)
    if (isBlock) {
      return (
        <code className="block overflow-x-auto rounded-lg bg-neutral-900 p-3 font-mono text-xs text-neutral-100">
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
  a: ({ href, children }) => (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="font-medium text-neutral-900 underline underline-offset-2"
    >
      {children}
    </a>
  ),
}

interface AskErrorState {
  message: string
  isRateLimit: boolean
}

export function ChatPage() {
  const { id: routeId } = useParams<{ id: string }>()
  const highlightedRef = useRef<HTMLDivElement | null>(null)
  const threadEndRef = useRef<HTMLDivElement | null>(null)

  const [documents, setDocuments] = useState<DocumentItem[]>([])
  const [isLoadingDocs, setIsLoadingDocs] = useState<boolean>(true)
  const [docsError, setDocsError] = useState<string | null>(null)

  const [selectedDocumentId, setSelectedDocumentId] = useState<string>('')
  const [highlightedConversationId, setHighlightedConversationId] = useState<
    string | null
  >(null)
  const [pinnedConversation, setPinnedConversation] =
    useState<ConversationItem | null>(null)
  const [routeNotice, setRouteNotice] = useState<string | null>(null)

  const [conversations, setConversations] = useState<ConversationItem[]>([])
  const [isLoadingHistory, setIsLoadingHistory] = useState<boolean>(false)
  const [historyError, setHistoryError] = useState<string | null>(null)

  const [question, setQuestion] = useState<string>('')
  const [thinking, setThinking] = useState<boolean>(false)
  const [isAsking, setIsAsking] = useState<boolean>(false)
  const [askError, setAskError] = useState<AskErrorState | null>(null)

  const loadDocumentsAndRoute = useCallback(async () => {
    setIsLoadingDocs(true)
    setDocsError(null)
    setRouteNotice(null)

    try {
      const { data } = await api.get<DocumentsListResponse>('/documents')
      const docs = data.documents ?? []
      setDocuments(docs)

      if (routeId) {
        const matchedDoc = docs.find((d) => d._id === routeId)
        if (matchedDoc) {
          setSelectedDocumentId(matchedDoc._id)
          setHighlightedConversationId(null)
          setPinnedConversation(null)
          return
        }

        try {
          const { data: historyData } = await api.get<HistoryDetailResponse>(
            `/history/${routeId}`,
          )
          const conv = historyData.conversation
          const docId =
            typeof conv.document === 'string'
              ? conv.document
              : conv.document?._id
          if (docId) {
            setSelectedDocumentId(docId)
            setHighlightedConversationId(conv._id)
            setPinnedConversation(conv)
            return
          }
        } catch {
          setRouteNotice(
            'The linked document or conversation could not be found. Showing your available documents.',
          )
        }
      }

      setSelectedDocumentId(docs[0]?._id ?? '')
      setHighlightedConversationId(null)
      setPinnedConversation(null)
    } catch (err) {
      const message = await extractApiErrorMessage(
        err,
        'Unable to load documents for chat.',
      )
      setDocsError(message)
    } finally {
      setIsLoadingDocs(false)
    }
  }, [routeId])

  useEffect(() => {
    let isCancelled = false

    api
      .get<DocumentsListResponse>('/documents')
      .then(async ({ data }) => {
        if (isCancelled) return
        const docs = data.documents ?? []
        setDocuments(docs)
        setDocsError(null)

        if (routeId) {
          const matchedDoc = docs.find((d) => d._id === routeId)
          if (matchedDoc) {
            setSelectedDocumentId(matchedDoc._id)
            setHighlightedConversationId(null)
            setPinnedConversation(null)
            setRouteNotice(null)
            return
          }

          try {
            const { data: historyData } = await api.get<HistoryDetailResponse>(
              `/history/${routeId}`,
            )
            if (isCancelled) return
            const conv = historyData.conversation
            const docId =
              typeof conv.document === 'string'
                ? conv.document
                : conv.document?._id
            if (docId) {
              setSelectedDocumentId(docId)
              setHighlightedConversationId(conv._id)
              setPinnedConversation(conv)
              setRouteNotice(null)
              return
            }
          } catch {
            if (!isCancelled) {
              setRouteNotice(
                'The linked document or conversation could not be found. Showing your available documents.',
              )
            }
          }
        }

        if (!isCancelled) {
          setSelectedDocumentId(docs[0]?._id ?? '')
          setHighlightedConversationId(null)
          setPinnedConversation(null)
        }
      })
      .catch(async (err) => {
        const message = await extractApiErrorMessage(
          err,
          'Unable to load documents for chat.',
        )
        if (!isCancelled) {
          setDocsError(message)
        }
      })
      .finally(() => {
        if (!isCancelled) {
          setIsLoadingDocs(false)
        }
      })

    return () => {
      isCancelled = true
    }
  }, [routeId])

  const loadHistoryForDocument = useCallback(
    async (docId: string) => {
      if (!docId) return
      setIsLoadingHistory(true)
      setHistoryError(null)
      try {
        const { data } = await api.get<HistoryListResponse>('/history', {
          params: { documentId: docId, limit: 50 },
        })
        const fetched = data.conversations ?? []
        const merged = [...fetched]
        if (pinnedConversation) {
          const pinnedDocId =
            typeof pinnedConversation.document === 'string'
              ? pinnedConversation.document
              : pinnedConversation.document?._id
          if (
            pinnedDocId === docId &&
            !merged.some((item) => item._id === pinnedConversation._id)
          ) {
            merged.push(pinnedConversation)
          }
        }
        merged.sort(
          (a, b) =>
            new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
        )
        setConversations(merged)
      } catch (err) {
        const message = await extractApiErrorMessage(
          err,
          'Unable to load conversation history.',
        )
        setHistoryError(message)
      } finally {
        setIsLoadingHistory(false)
      }
    },
    [pinnedConversation],
  )

  useEffect(() => {
    if (!selectedDocumentId) {
      return
    }

    let isCancelled = false

    api
      .get<HistoryListResponse>('/history', {
        params: { documentId: selectedDocumentId, limit: 50 },
      })
      .then(({ data }) => {
        if (isCancelled) return
        const fetched = data.conversations ?? []
        const merged = [...fetched]
        if (pinnedConversation) {
          const pinnedDocId =
            typeof pinnedConversation.document === 'string'
              ? pinnedConversation.document
              : pinnedConversation.document?._id
          if (
            pinnedDocId === selectedDocumentId &&
            !merged.some((item) => item._id === pinnedConversation._id)
          ) {
            merged.push(pinnedConversation)
          }
        }
        merged.sort(
          (a, b) =>
            new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
        )
        setConversations(merged)
        setHistoryError(null)
      })
      .catch(async (err) => {
        const message = await extractApiErrorMessage(
          err,
          'Unable to load conversation history.',
        )
        if (!isCancelled) {
          setHistoryError(message)
        }
      })
      .finally(() => {
        if (!isCancelled) {
          setIsLoadingHistory(false)
        }
      })

    return () => {
      isCancelled = true
    }
  }, [selectedDocumentId, pinnedConversation])

  useEffect(() => {
    if (highlightedConversationId && highlightedRef.current) {
      highlightedRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      })
    }
  }, [highlightedConversationId, conversations.length])

  const selectedDocument = useMemo(
    () => documents.find((doc) => doc._id === selectedDocumentId) ?? null,
    [documents, selectedDocumentId],
  )

  async function submitQuestion() {
    const trimmed = question.trim()
    if (!selectedDocumentId || !trimmed || isAsking) return

    setAskError(null)
    setIsAsking(true)

    try {
      const { data } = await api.post<AskResponse>('/ask', {
        documentId: selectedDocumentId,
        question: trimmed,
        thinking,
      })
      setConversations((prev) => [...prev, data.conversation])
      setHighlightedConversationId(data.conversation._id)
      setQuestion('')
      window.setTimeout(() => {
        threadEndRef.current?.scrollIntoView({ behavior: 'smooth' })
      }, 50)
    } catch (err) {
      const message = await extractApiErrorMessage(
        err,
        'AI service failed to generate an answer. Please try again.',
      )
      const isRateLimit =
        axios.isAxiosError(err) &&
        (err.response?.status === 429 ||
          (err.response?.data as ApiErrorResponse | undefined)?.code ===
            'RATE_LIMIT_EXCEEDED')

      setAskError({ message, isRateLimit })
    } finally {
      setIsAsking(false)
    }
  }

  function handleFormSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    void submitQuestion()
  }

  function handleTextareaKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
      event.preventDefault()
      void submitQuestion()
    }
  }

  if (isLoadingDocs) {
    return (
      <div className="space-y-4">
        <div className="h-16 animate-pulse rounded-xl border border-neutral-200 bg-white" />
        <div className="h-80 animate-pulse rounded-xl border border-neutral-200 bg-white" />
        <div className="h-36 animate-pulse rounded-xl border border-neutral-200 bg-white" />
      </div>
    )
  }

  if (docsError) {
    return (
      <div className="rounded-xl border border-red-200 bg-white p-8 text-center">
        <AlertCircle
          className="mx-auto h-8 w-8 text-red-600"
          aria-hidden="true"
        />
        <h2 className="mt-3 text-base font-semibold text-neutral-900">
          Unable to initialize AI chat
        </h2>
        <p className="mt-1 text-sm text-neutral-600">{docsError}</p>
        <button
          type="button"
          onClick={() => void loadDocumentsAndRoute()}
          className="mt-4 inline-flex items-center gap-2 rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Retry
        </button>
      </div>
    )
  }

  if (documents.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-neutral-300 bg-white p-10 text-center">
        <FileText
          className="mx-auto h-10 w-10 text-neutral-400"
          aria-hidden="true"
        />
        <h2 className="mt-3 text-base font-semibold text-neutral-900">
          No documents available to query
        </h2>
        <p className="mx-auto mt-1 max-w-md text-sm text-neutral-500">
          Upload a PDF, Markdown, or text document first so Gemini can answer
          questions grounded in your content.
        </p>
        <Link
          to="/documents"
          className="mt-5 inline-flex items-center gap-2 rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800"
        >
          <Upload className="h-4 w-4" aria-hidden="true" />
          Upload a document
        </Link>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-5">
      {routeNotice && (
        <div
          role="status"
          className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-800"
        >
          {routeNotice}
        </div>
      )}

      {/* Active Document Selector Bar */}
      <section className="flex flex-col gap-3 rounded-xl border border-neutral-200 bg-white p-4 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <label
            htmlFor="chat-document-select"
            className="shrink-0 text-xs font-semibold uppercase tracking-wider text-neutral-500"
          >
            Document
          </label>
          <select
            id="chat-document-select"
            value={selectedDocumentId}
            onChange={(event) => {
              const nextDocId = event.currentTarget.value
              setSelectedDocumentId(nextDocId)
              setHighlightedConversationId(null)
              setPinnedConversation(null)
              setIsLoadingHistory(true)
              setAskError(null)
            }}
            className="min-w-0 flex-1 rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm font-medium text-neutral-900 focus:border-neutral-900 focus:bg-white focus:outline-none"
          >
            {documents.map((doc) => (
              <option key={doc._id} value={doc._id}>
                [{doc.fileType.toUpperCase()}] {doc.name}
              </option>
            ))}
          </select>
        </div>

        {selectedDocument && (
          <div className="flex shrink-0 items-center gap-2">
            <span className="text-xs text-neutral-500">
              {selectedDocument.metadata.wordCount.toLocaleString()} words
            </span>
            <Link
              to={`/documents/${selectedDocument._id}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-100"
            >
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              Preview doc
            </Link>
          </div>
        )}
      </section>

      {/* Conversation Thread */}
      <section className="rounded-xl border border-neutral-200 bg-white p-5 shadow-2xs">
        <div className="mb-4 flex items-center justify-between border-b border-neutral-100 pb-3">
          <div className="flex items-center gap-2">
            <MessageSquare
              className="h-4 w-4 text-neutral-600"
              aria-hidden="true"
            />
            <h2 className="text-sm font-semibold text-neutral-900">
              Conversation Thread
            </h2>
          </div>
          <span className="text-xs text-neutral-500">
            {conversations.length}{' '}
            {conversations.length === 1 ? 'exchange' : 'exchanges'}
          </span>
        </div>

        {isLoadingHistory ? (
          <div className="flex items-center justify-center py-12 text-sm text-neutral-500">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
            Loading previous questions...
          </div>
        ) : historyError ? (
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-center">
            <p className="text-sm text-red-700">{historyError}</p>
            <button
              type="button"
              onClick={() => void loadHistoryForDocument(selectedDocumentId)}
              className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-neutral-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-neutral-800"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry
            </button>
          </div>
        ) : conversations.length === 0 ? (
          <div className="py-8 text-center">
            <Sparkles
              className="mx-auto h-8 w-8 text-neutral-400"
              aria-hidden="true"
            />
            <h3 className="mt-2.5 text-sm font-semibold text-neutral-900">
              Ask your first question
            </h3>
            <p className="mx-auto mt-1 max-w-md text-xs text-neutral-500">
              Choose Fast mode for quick answers or enable Thinking mode for
              deeper analysis on complex topics.
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {SUGGESTED_QUESTIONS.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => setQuestion(suggestion)}
                  className="rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1.5 text-xs font-medium text-neutral-700 transition-colors hover:border-neutral-300 hover:bg-neutral-100"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {conversations.map((conv) => {
              const isHighlighted = highlightedConversationId === conv._id
              return (
                <div
                  key={conv._id}
                  ref={isHighlighted ? highlightedRef : undefined}
                  className={`space-y-3 rounded-xl border p-4 transition-colors ${
                    isHighlighted
                      ? 'border-neutral-900 bg-neutral-50/90 ring-1 ring-neutral-900/10'
                      : 'border-neutral-200 bg-neutral-50/40'
                  }`}
                >
                  {/* User question */}
                  <div className="flex justify-end">
                    <div className="max-w-[85%] rounded-2xl rounded-br-xs bg-neutral-900 px-4 py-2.5 text-sm text-white">
                      {conv.question}
                    </div>
                  </div>

                  {/* AI answer */}
                  <div className="rounded-xl border border-neutral-200 bg-white p-4">
                    <ReactMarkdown components={markdownComponents}>
                      {conv.answer}
                    </ReactMarkdown>

                    <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-neutral-100 pt-2.5 text-[11px] text-neutral-500">
                      {conv.model && (
                        <span className="inline-flex items-center gap-1 rounded bg-neutral-100 px-2 py-0.5 font-mono font-medium text-neutral-700">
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
                      <span className="ml-auto">
                        {formatTimestamp(conv.createdAt)}
                      </span>
                    </div>
                  </div>
                </div>
              )
            })}
            <div ref={threadEndRef} />
          </div>
        )}
      </section>

      {/* Ask Form & Thinking Toggle */}
      <section className="rounded-xl border border-neutral-200 bg-white p-4 shadow-2xs sm:p-5">
        {askError && (
          <div
            role="alert"
            className={`mb-4 flex flex-col gap-2 rounded-xl border px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between ${
              askError.isRateLimit
                ? 'border-amber-300 bg-amber-50 text-amber-900'
                : 'border-red-200 bg-red-50 text-red-700'
            }`}
          >
            <div className="flex items-start gap-2.5">
              {askError.isRateLimit ? (
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0 text-amber-600"
                  aria-hidden="true"
                />
              ) : (
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-red-600"
                  aria-hidden="true"
                />
              )}
              <div>
                <p className="font-medium">
                  {askError.isRateLimit
                    ? 'Rate Limit Reached (HTTP 429)'
                    : 'Request Failed'}
                </p>
                <p className="text-xs opacity-90">{askError.message}</p>
              </div>
            </div>

            <button
              type="button"
              disabled={isAsking}
              onClick={() => void submitQuestion()}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-neutral-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-neutral-800 disabled:opacity-60"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry
            </button>
          </div>
        )}

        <form onSubmit={handleFormSubmit} className="space-y-3">
          <div>
            <label htmlFor="chat-question-input" className="sr-only">
              Ask a question about the selected document
            </label>
            <textarea
              id="chat-question-input"
              rows={3}
              maxLength={2000}
              value={question}
              onChange={(event) => {
                setQuestion(event.currentTarget.value)
                if (askError) setAskError(null)
              }}
              onKeyDown={handleTextareaKeyDown}
              disabled={isAsking}
              placeholder={
                selectedDocument
                  ? `Ask a question about "${selectedDocument.name}"... (Ctrl+Enter to send)`
                  : 'Ask a question...'
              }
              className="w-full resize-y rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-900 focus:bg-white focus:outline-none disabled:opacity-60"
            />
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            {/* Thinking Toggle */}
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                role="switch"
                aria-checked={thinking}
                aria-label="Toggle Thinking mode"
                disabled={isAsking}
                onClick={() => setThinking((prev) => !prev)}
                className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                  thinking
                    ? 'border-neutral-900 bg-neutral-900 text-white'
                    : 'border-neutral-200 bg-neutral-50 text-neutral-700 hover:bg-neutral-100'
                }`}
              >
                {thinking ? (
                  <Brain className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Zap className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>
                  {thinking ? 'Thinking: ON (Pro)' : 'Thinking: OFF (Flash-Lite)'}
                </span>
              </button>

              <span className="text-xs text-neutral-500">
                {thinking
                  ? 'Uses Gemini Pro for deeper reasoning'
                  : 'Uses Gemini Flash-Lite for fast answers'}
              </span>
            </div>

            <div className="flex items-center justify-between gap-3 sm:justify-end">
              <span className="text-xs text-neutral-400">
                {question.length}/2000
              </span>
              <button
                type="submit"
                disabled={isAsking || !question.trim() || !selectedDocumentId}
                className="inline-flex items-center gap-2 rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isAsking ? (
                  <Loader2
                    className="h-4 w-4 animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <Send className="h-4 w-4" aria-hidden="true" />
                )}
                <span>{isAsking ? 'Generating...' : 'Ask AI'}</span>
              </button>
            </div>
          </div>
        </form>
      </section>
    </div>
  )
}
