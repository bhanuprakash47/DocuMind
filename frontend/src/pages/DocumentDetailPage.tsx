import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import ReactMarkdown, { type Components } from 'react-markdown'
import {
  AlertCircle,
  ArrowLeft,
  Download,
  Loader2,
  MessageSquare,
  RefreshCw,
  Trash2,
} from 'lucide-react'
import { api } from '../api/client'
import {
  extractApiErrorMessage,
  type DocumentDetail,
  type DocumentDetailResponse,
  type DocumentFileType,
} from '../types/api'

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB']
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1)
  const value = bytes / 1024 ** idx
  return `${value >= 10 || idx === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[idx]}`
}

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
    <h1 className="mt-6 mb-3 text-2xl font-semibold tracking-tight text-neutral-900 first:mt-0">
      {children}
    </h1>
  ),
  h2: ({ children }) => (
    <h2 className="mt-5 mb-2.5 text-xl font-semibold tracking-tight text-neutral-900 first:mt-0">
      {children}
    </h2>
  ),
  h3: ({ children }) => (
    <h3 className="mt-4 mb-2 text-base font-semibold text-neutral-900 first:mt-0">
      {children}
    </h3>
  ),
  p: ({ children }) => (
    <p className="mb-3 text-sm leading-relaxed text-neutral-800 last:mb-0">
      {children}
    </p>
  ),
  ul: ({ children }) => (
    <ul className="mb-3 list-disc space-y-1 pl-5 text-sm text-neutral-800">
      {children}
    </ul>
  ),
  ol: ({ children }) => (
    <ol className="mb-3 list-decimal space-y-1 pl-5 text-sm text-neutral-800">
      {children}
    </ol>
  ),
  li: ({ children }) => <li className="leading-relaxed">{children}</li>,
  blockquote: ({ children }) => (
    <blockquote className="my-3 border-l-3 border-neutral-300 pl-4 text-sm italic text-neutral-600">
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
  pre: ({ children }) => <pre className="my-3 overflow-x-auto">{children}</pre>,
  a: ({ href, children }) => (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="font-medium text-neutral-900 underline underline-offset-2 hover:text-neutral-700"
    >
      {children}
    </a>
  ),
}

export function DocumentDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()

  const [doc, setDoc] = useState<DocumentDetail | null>(null)
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)

  const [pdfBlobUrl, setPdfBlobUrl] = useState<string | null>(null)
  const [isLoadingPdf, setIsLoadingPdf] = useState<boolean>(false)
  const [pdfError, setPdfError] = useState<string | null>(null)
  const [pdfRetryTick, setPdfRetryTick] = useState<number>(0)

  const [isDownloading, setIsDownloading] = useState<boolean>(false)
  const [confirmDelete, setConfirmDelete] = useState<boolean>(false)
  const [isDeleting, setIsDeleting] = useState<boolean>(false)
  const [actionError, setActionError] = useState<string | null>(null)

  const fetchDocument = useCallback(async () => {
    if (!id) return
    setIsLoading(true)
    setError(null)
    try {
      const { data } = await api.get<DocumentDetailResponse>(`/documents/${id}`)
      setDoc(data.document)
      if (data.document.fileType === 'pdf') {
        setIsLoadingPdf(true)
        setPdfError(null)
      }
    } catch (err) {
      const message = await extractApiErrorMessage(
        err,
        'Unable to load document details.',
      )
      setError(message)
    } finally {
      setIsLoading(false)
    }
  }, [id])

  useEffect(() => {
    if (!id) return
    let isCancelled = false

    api
      .get<DocumentDetailResponse>(`/documents/${id}`)
      .then(({ data }) => {
        if (!isCancelled) {
          setDoc(data.document)
          setError(null)
          if (data.document.fileType === 'pdf') {
            setIsLoadingPdf(true)
            setPdfError(null)
          }
        }
      })
      .catch(async (err) => {
        const message = await extractApiErrorMessage(
          err,
          'Unable to load document details.',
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
  }, [id])

  useEffect(() => {
    if (!doc?._id || doc.fileType !== 'pdf') {
      return
    }

    let isCancelled = false
    let objectUrl: string | null = null

    api
      .get<Blob>(`/documents/${doc._id}/file`, {
        responseType: 'blob',
      })
      .then((res) => {
        if (isCancelled) return
        const blob = new Blob([res.data], { type: 'application/pdf' })
        objectUrl = URL.createObjectURL(blob)
        setPdfBlobUrl(objectUrl)
        setPdfError(null)
      })
      .catch(async (err) => {
        const message = await extractApiErrorMessage(
          err,
          'Unable to load PDF preview.',
        )
        if (!isCancelled) {
          setPdfError(message)
        }
      })
      .finally(() => {
        if (!isCancelled) {
          setIsLoadingPdf(false)
        }
      })

    return () => {
      isCancelled = true
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl)
      }
    }
  }, [doc?._id, doc?.fileType, pdfRetryTick])

  async function handleDownload() {
    if (!doc) return
    setActionError(null)
    setIsDownloading(true)
    try {
      const response = await api.get<Blob>(`/documents/${doc._id}/file`, {
        params: { download: 'true' },
        responseType: 'blob',
      })
      const blob = new Blob([response.data], {
        type: doc.metadata.mimeType || 'application/octet-stream',
      })
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = doc.name
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      URL.revokeObjectURL(url)
    } catch (err) {
      const message = await extractApiErrorMessage(
        err,
        'Unable to download document.',
      )
      setActionError(message)
    } finally {
      setIsDownloading(false)
    }
  }

  async function handleDelete() {
    if (!doc) return
    setActionError(null)
    setIsDeleting(true)
    try {
      await api.delete(`/documents/${doc._id}`)
      navigate('/documents', { replace: true })
    } catch (err) {
      const message = await extractApiErrorMessage(
        err,
        'Unable to delete document.',
      )
      setActionError(message)
      setIsDeleting(false)
    }
  }

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-40 animate-pulse rounded-lg bg-neutral-200" />
        <div className="h-28 animate-pulse rounded-xl border border-neutral-200 bg-white" />
        <div className="h-96 animate-pulse rounded-xl border border-neutral-200 bg-white" />
      </div>
    )
  }

  if (error || !doc) {
    return (
      <div className="space-y-4">
        <Link
          to="/documents"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-neutral-600 hover:text-neutral-900"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Documents
        </Link>

        <div className="rounded-xl border border-red-200 bg-white p-8 text-center">
          <AlertCircle
            className="mx-auto h-8 w-8 text-red-600"
            aria-hidden="true"
          />
          <h2 className="mt-3 text-base font-semibold text-neutral-900">
            Document unavailable
          </h2>
          <p className="mt-1 text-sm text-neutral-600">
            {error ?? 'The requested document could not be found.'}
          </p>
          <div className="mt-4 flex justify-center gap-2">
            <button
              type="button"
              onClick={() => void fetchDocument()}
              className="inline-flex items-center gap-2 rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Retry
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <Link
          to="/documents"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-neutral-600 hover:text-neutral-900"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Documents</span>
        </Link>
      </div>

      {/* Metadata & Actions Header */}
      <section className="rounded-xl border border-neutral-200 bg-white p-5 shadow-2xs">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className={`shrink-0 rounded border px-2 py-0.5 text-xs font-semibold uppercase ${fileTypeBadge(doc.fileType)}`}
              >
                {doc.fileType}
              </span>
              <h2 className="truncate text-lg font-semibold text-neutral-900">
                {doc.name}
              </h2>
            </div>

            <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-neutral-500">
              <span>Size: {formatBytes(doc.metadata.sizeBytes)}</span>
              {typeof doc.metadata.pageCount === 'number' && (
                <span>Pages: {doc.metadata.pageCount}</span>
              )}
              <span>Words: {doc.metadata.wordCount.toLocaleString()}</span>
              <span>Characters: {doc.metadata.charCount.toLocaleString()}</span>
              <span>Uploaded: {formatDateTime(doc.createdAt)}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              to={`/chat/${doc._id}`}
              className="inline-flex items-center gap-1.5 rounded-lg bg-neutral-900 px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-neutral-800"
            >
              <MessageSquare className="h-4 w-4" aria-hidden="true" />
              <span>Ask AI about this document</span>
            </Link>

            <button
              type="button"
              disabled={isDownloading}
              onClick={() => void handleDownload()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3.5 py-2 text-sm font-medium text-neutral-700 transition-colors hover:bg-neutral-100 disabled:opacity-60"
            >
              {isDownloading ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Download className="h-4 w-4" aria-hidden="true" />
              )}
              <span>Download</span>
            </button>

            {confirmDelete ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => void handleDelete()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-60"
                >
                  {isDeleting && (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  )}
                  <span>Confirm Delete</span>
                </button>
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => setConfirmDelete(false)}
                  className="rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-100"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3.5 py-2 text-sm font-medium text-red-600 transition-colors hover:bg-red-50"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                <span>Delete</span>
              </button>
            )}
          </div>
        </div>

        {actionError && (
          <p
            role="alert"
            className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
          >
            {actionError}
          </p>
        )}
      </section>

      {/* Preview Container */}
      <section className="rounded-xl border border-neutral-200 bg-white p-5 shadow-2xs">
        {doc.fileType === 'pdf' ? (
          isLoadingPdf ? (
            <div className="flex h-96 items-center justify-center rounded-lg border border-neutral-100 bg-neutral-50 text-sm text-neutral-500">
              <Loader2 className="mr-2 h-5 w-5 animate-spin" aria-hidden="true" />
              Loading PDF preview...
            </div>
          ) : pdfError ? (
            <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-center">
              <p className="text-sm text-red-700">{pdfError}</p>
              <button
                type="button"
                onClick={() => {
                  setIsLoadingPdf(true)
                  setPdfError(null)
                  setPdfRetryTick((prev) => prev + 1)
                }}
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-neutral-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-neutral-800"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Retry preview
              </button>
            </div>
          ) : pdfBlobUrl ? (
            <iframe
              title={doc.name}
              src={pdfBlobUrl}
              className="h-[75vh] w-full rounded-lg border border-neutral-200 bg-white"
            />
          ) : (
            <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-6 text-center text-sm text-neutral-500">
              PDF preview is unavailable. Use Download to view the file locally.
            </div>
          )
        ) : doc.fileType === 'md' ? (
          <article className="max-w-none">
            <ReactMarkdown components={markdownComponents}>
              {doc.extractedText}
            </ReactMarkdown>
          </article>
        ) : (
          <pre className="max-h-[75vh] overflow-auto whitespace-pre-wrap break-words rounded-lg bg-neutral-50 p-4 font-mono text-sm leading-relaxed text-neutral-800">
            {doc.extractedText}
          </pre>
        )}
      </section>
    </div>
  )
}
