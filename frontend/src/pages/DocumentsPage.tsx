import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type SubmitEvent,
} from 'react'
import { Link } from 'react-router-dom'
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Eye,
  FileText,
  Loader2,
  MessageSquare,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import { api } from '../api/client'
import {
  extractApiErrorMessage,
  type DocumentFileType,
  type DocumentItem,
  type DocumentsListResponse,
  type DocumentUploadResponse,
} from '../types/api'

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024
const ALLOWED_EXTENSIONS = ['.pdf', '.txt', '.md'] as const

type FileTypeFilter = 'all' | DocumentFileType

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

function validateUploadFile(file: File): string | null {
  const lowerName = file.name.toLowerCase()
  const hasValidExt = ALLOWED_EXTENSIONS.some((ext) => lowerName.endsWith(ext))
  if (!hasValidExt) {
    return 'Unsupported file type. Only .pdf, .txt, and .md files are allowed.'
  }
  if (file.size === 0) {
    return 'Selected file is empty. Please choose a non-empty file.'
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return 'File exceeds the 5 MB upload limit.'
  }
  return null
}

export function DocumentsPage() {
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [documents, setDocuments] = useState<DocumentItem[]>([])
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [listError, setListError] = useState<string | null>(null)

  const [searchInput, setSearchInput] = useState<string>('')
  const [activeSearch, setActiveSearch] = useState<string>('')
  const [fileTypeFilter, setFileTypeFilter] = useState<FileTypeFilter>('all')

  const [isDragging, setIsDragging] = useState<boolean>(false)
  const [isUploading, setIsUploading] = useState<boolean>(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [uploadSuccess, setUploadSuccess] = useState<DocumentItem | null>(null)

  const [actionError, setActionError] = useState<string | null>(null)
  const [downloadingId, setDownloadingId] = useState<string | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const fetchDocuments = useCallback(
    async (searchQuery: string, typeFilter: FileTypeFilter) => {
      setIsLoading(true)
      setListError(null)
      try {
        const params: Record<string, string> = {}
        if (searchQuery.trim()) params.search = searchQuery.trim()
        if (typeFilter !== 'all') params.fileType = typeFilter

        const { data } = await api.get<DocumentsListResponse>('/documents', {
          params,
        })
        setDocuments(data.documents ?? [])
      } catch (err) {
        const message = await extractApiErrorMessage(
          err,
          'Unable to load documents.',
        )
        setListError(message)
      } finally {
        setIsLoading(false)
      }
    },
    [],
  )

  useEffect(() => {
    let isCancelled = false

    const params: Record<string, string> = {}
    if (activeSearch.trim()) params.search = activeSearch.trim()
    if (fileTypeFilter !== 'all') params.fileType = fileTypeFilter

    api
      .get<DocumentsListResponse>('/documents', { params })
      .then(({ data }) => {
        if (!isCancelled) {
          setDocuments(data.documents ?? [])
          setListError(null)
        }
      })
      .catch(async (err) => {
        const message = await extractApiErrorMessage(
          err,
          'Unable to load documents.',
        )
        if (!isCancelled) {
          setListError(message)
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
  }, [activeSearch, fileTypeFilter])

  async function handleUploadFile(file: File) {
    setUploadError(null)
    setUploadSuccess(null)
    setActionError(null)

    const validationError = validateUploadFile(file)
    if (validationError) {
      setUploadError(validationError)
      return
    }

    const formData = new FormData()
    formData.append('file', file)

    setIsUploading(true)
    try {
      const { data } = await api.post<DocumentUploadResponse>(
        '/documents',
        formData,
        {
          headers: { 'Content-Type': 'multipart/form-data' },
        },
      )
      setUploadSuccess(data.document)
      await fetchDocuments(activeSearch, fileTypeFilter)
    } catch (err) {
      const message = await extractApiErrorMessage(
        err,
        'Failed to upload document.',
      )
      setUploadError(message)
    } finally {
      setIsUploading(false)
      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
    }
  }

  function handleFileInputChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (file) {
      void handleUploadFile(file)
    }
  }

  function handleDragOver(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    if (!isDragging) setIsDragging(true)
  }

  function handleDragLeave(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    setIsDragging(false)
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    setIsDragging(false)
    const file = event.dataTransfer.files?.[0]
    if (file) {
      void handleUploadFile(file)
    }
  }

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

  function handleTypeFilterChange(nextType: FileTypeFilter) {
    if (nextType !== fileTypeFilter) {
      setIsLoading(true)
      setFileTypeFilter(nextType)
    }
  }

  async function handleDownload(doc: DocumentItem) {
    setActionError(null)
    setDownloadingId(doc._id)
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
        'Unable to download file.',
      )
      setActionError(message)
    } finally {
      setDownloadingId(null)
    }
  }

  async function handleDelete(docId: string) {
    setActionError(null)
    setDeletingId(docId)
    try {
      await api.delete(`/documents/${docId}`)
      setDocuments((prev) => prev.filter((item) => item._id !== docId))
      setConfirmDeleteId(null)
      if (uploadSuccess?._id === docId) {
        setUploadSuccess(null)
      }
    } catch (err) {
      const message = await extractApiErrorMessage(
        err,
        'Unable to delete document.',
      )
      setActionError(message)
    } finally {
      setDeletingId(null)
    }
  }

  const hasActiveFilter = Boolean(activeSearch.trim()) || fileTypeFilter !== 'all'

  return (
    <div className="space-y-6">
      {/* Upload Dropzone */}
      <section className="rounded-xl border border-neutral-200 bg-white p-5 shadow-2xs">
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-8 text-center transition-colors ${
            isDragging
              ? 'border-neutral-900 bg-neutral-100/80'
              : 'border-neutral-200 bg-neutral-50/60 hover:border-neutral-300'
          }`}
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-neutral-900 text-white">
            {isUploading ? (
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
            ) : (
              <Upload className="h-5 w-5" aria-hidden="true" />
            )}
          </span>
          <h2 className="mt-3 text-sm font-semibold text-neutral-900">
            {isUploading
              ? 'Uploading and extracting text...'
              : 'Upload a document to your knowledge base'}
          </h2>
          <p className="mt-1 text-xs text-neutral-500">
            Drag and drop a <code>.pdf</code>, <code>.txt</code>, or{' '}
            <code>.md</code> file (max 5 MB), or browse from your computer.
          </p>

          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.txt,.md,application/pdf,text/plain,text/markdown"
            onChange={handleFileInputChange}
            disabled={isUploading}
            className="sr-only"
            id="document-upload-input"
          />

          <button
            type="button"
            disabled={isUploading}
            onClick={() => fileInputRef.current?.click()}
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            <span>{isUploading ? 'Uploading...' : 'Select File'}</span>
          </button>
        </div>

        {uploadError && (
          <div
            role="alert"
            className="mt-4 flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{uploadError}</span>
            </div>
            <button
              type="button"
              onClick={() => setUploadError(null)}
              aria-label="Dismiss upload error"
              className="text-red-500 hover:text-red-800"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {uploadSuccess && (
          <div
            role="status"
            className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800"
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                Uploaded <strong>{uploadSuccess.name}</strong> (
                {uploadSuccess.metadata.wordCount.toLocaleString()} words)
              </span>
            </div>
            <div className="flex items-center gap-3">
              <Link
                to={`/documents/${uploadSuccess._id}`}
                className="font-semibold underline underline-offset-2"
              >
                Preview
              </Link>
              <Link
                to={`/chat/${uploadSuccess._id}`}
                className="font-semibold underline underline-offset-2"
              >
                Ask AI
              </Link>
              <button
                type="button"
                onClick={() => setUploadSuccess(null)}
                aria-label="Dismiss upload success"
                className="text-emerald-700 hover:text-emerald-950"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Search & Filter Controls */}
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
              value={searchInput}
              onChange={(event) => setSearchInput(event.currentTarget.value)}
              placeholder="Search documents by name..."
              aria-label="Search documents"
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
            className="rounded-lg bg-neutral-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-neutral-800"
          >
            Search
          </button>
        </form>

        <div
          className="flex flex-wrap items-center gap-1.5"
          role="group"
          aria-label="Filter by file type"
        >
          {(['all', 'pdf', 'txt', 'md'] as const).map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => handleTypeFilterChange(type)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium uppercase transition-colors ${
                fileTypeFilter === type
                  ? 'bg-neutral-900 text-white'
                  : 'border border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-100'
              }`}
            >
              {type === 'all' ? 'All' : type}
            </button>
          ))}
        </div>
      </div>

      {actionError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <span>{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            aria-label="Dismiss error"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Documents List */}
      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[0, 1, 2, 3].map((item) => (
            <div
              key={item}
              className="h-36 animate-pulse rounded-xl border border-neutral-200 bg-white p-5"
            >
              <div className="h-4 w-1/2 rounded bg-neutral-200" />
              <div className="mt-3 h-3 w-1/3 rounded bg-neutral-100" />
              <div className="mt-6 h-8 w-full rounded bg-neutral-100" />
            </div>
          ))}
        </div>
      ) : listError ? (
        <div className="rounded-xl border border-red-200 bg-white p-8 text-center">
          <AlertCircle
            className="mx-auto h-8 w-8 text-red-600"
            aria-hidden="true"
          />
          <h3 className="mt-3 text-base font-semibold text-neutral-900">
            Unable to load documents
          </h3>
          <p className="mt-1 text-sm text-neutral-600">{listError}</p>
          <button
            type="button"
            onClick={() => void fetchDocuments(activeSearch, fileTypeFilter)}
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Retry
          </button>
        </div>
      ) : documents.length === 0 ? (
        <div className="rounded-xl border border-dashed border-neutral-300 bg-white p-10 text-center">
          <FileText
            className="mx-auto h-9 w-9 text-neutral-400"
            aria-hidden="true"
          />
          <h3 className="mt-3 text-base font-semibold text-neutral-900">
            {hasActiveFilter
              ? 'No matching documents found'
              : 'No documents uploaded yet'}
          </h3>
          <p className="mt-1 text-sm text-neutral-500">
            {hasActiveFilter
              ? 'Try clearing your search or switching the file type filter.'
              : 'Upload a PDF, Markdown, or plain text file above to get started.'}
          </p>
          {hasActiveFilter && (
            <button
              type="button"
              onClick={() => {
                setSearchInput('')
                setIsLoading(true)
                setActiveSearch('')
                setFileTypeFilter('all')
              }}
              className="mt-4 rounded-lg border border-neutral-200 bg-white px-4 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-100"
            >
              Reset filters
            </button>
          )}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {documents.map((doc) => {
            const isConfirmingDelete = confirmDeleteId === doc._id
            const isDeleting = deletingId === doc._id
            const isDownloading = downloadingId === doc._id

            return (
              <article
                key={doc._id}
                className="flex flex-col justify-between rounded-xl border border-neutral-200 bg-white p-5 shadow-2xs transition-shadow hover:shadow-xs"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span
                          className={`shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase ${fileTypeBadge(doc.fileType)}`}
                        >
                          {doc.fileType}
                        </span>
                        <Link
                          to={`/documents/${doc._id}`}
                          className="truncate text-sm font-semibold text-neutral-900 hover:underline"
                          title={doc.name}
                        >
                          {doc.name}
                        </Link>
                      </div>

                      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-neutral-500">
                        <span>{formatBytes(doc.metadata.sizeBytes)}</span>
                        <span>
                          {doc.metadata.wordCount.toLocaleString()} words
                        </span>
                        {typeof doc.metadata.pageCount === 'number' && (
                          <span>
                            {doc.metadata.pageCount}{' '}
                            {doc.metadata.pageCount === 1 ? 'page' : 'pages'}
                          </span>
                        )}
                        <span>{formatDate(doc.createdAt)}</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-neutral-100 pt-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/documents/${doc._id}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-2.5 py-1.5 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-100"
                    >
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Preview</span>
                    </Link>

                    <Link
                      to={`/chat/${doc._id}`}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-neutral-900 px-2.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-neutral-800"
                    >
                      <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Ask AI</span>
                    </Link>

                    <button
                      type="button"
                      disabled={isDownloading}
                      onClick={() => void handleDownload(doc)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-2.5 py-1.5 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-100 disabled:opacity-50"
                    >
                      {isDownloading ? (
                        <Loader2
                          className="h-3.5 w-3.5 animate-spin"
                          aria-hidden="true"
                        />
                      ) : (
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>Download</span>
                    </button>
                  </div>

                  {isConfirmingDelete ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isDeleting}
                        onClick={() => void handleDelete(doc._id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-60"
                      >
                        {isDeleting && (
                          <Loader2
                            className="h-3 w-3 animate-spin"
                            aria-hidden="true"
                          />
                        )}
                        <span>Confirm</span>
                      </button>
                      <button
                        type="button"
                        disabled={isDeleting}
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded-lg border border-neutral-200 px-2 py-1.5 text-xs font-medium text-neutral-600 hover:bg-neutral-100"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(doc._id)}
                      aria-label={`Delete ${doc.name}`}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-red-600 transition-colors hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Delete</span>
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
