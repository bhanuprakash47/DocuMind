import axios from 'axios'

export type DocumentFileType = 'pdf' | 'txt' | 'md'

export interface User {
  _id: string
  name: string
  email: string
  createdAt?: string
  updatedAt?: string
}

export interface DocumentMetadata {
  mimeType: string
  sizeBytes: number
  pageCount?: number
  wordCount: number
  charCount: number
}

export interface DocumentItem {
  _id: string
  owner: string
  name: string
  fileType: DocumentFileType
  metadata: DocumentMetadata
  createdAt: string
  updatedAt: string
}

export interface DocumentDetail extends DocumentItem {
  extractedText: string
}

export interface PopulatedDocumentRef {
  _id: string
  name: string
  fileType: DocumentFileType
}

export interface ConversationItem {
  _id: string
  user: string
  document: PopulatedDocumentRef | string
  question: string
  answer: string
  model?: string
  responseTimeMs?: number
  tokensUsed?: number
  createdAt: string
  updatedAt: string
}

export interface SearchResultItem {
  type: 'document' | 'chat'
  id: string
  documentId?: string
  title: string
  subtitle: string
  createdAt: string
}

export interface DocumentsSummary {
  totalDocuments: number
  totalSizeBytes: number
  fileTypeBreakdown: {
    pdf: number
    txt: number
    md: number
  }
  recentUploads: DocumentItem[]
}

export interface ChatSummary {
  totalChats: number
  avgResponseTimeMs: number
  recentChats: ConversationItem[]
}

export interface ModelTokenBreakdown {
  model: string
  totalTokens: number
  requestCount: number
}

export interface TokenSummary {
  totalTokens: number
  modelBreakdown: ModelTokenBreakdown[]
}

export interface DashboardData {
  success?: boolean
  documentsSummary: DocumentsSummary
  chatSummary: ChatSummary
  tokenSummary: TokenSummary
  searchResults: SearchResultItem[]
}

export interface ApiErrorResponse {
  message?: string
  code?: string
  error?: string
}

export interface LoginResponse {
  success: boolean
  token: string
  user?: User
}

export interface RegisterResponse {
  success: boolean
  user: User
}

export interface MeResponse {
  success: boolean
  user: User
}

export interface DocumentsListResponse {
  success: boolean
  documents: DocumentItem[]
}

export interface DocumentDetailResponse {
  success: boolean
  document: DocumentDetail
}

export interface DocumentUploadResponse {
  success: boolean
  document: DocumentItem
}

export interface AskResponse {
  success: boolean
  conversation: ConversationItem
}

export interface HistoryListResponse {
  success: boolean
  conversations: ConversationItem[]
}

export interface HistoryDetailResponse {
  success: boolean
  conversation: ConversationItem
}

export async function extractApiErrorMessage(
  err: unknown,
  fallback = 'Something went wrong. Please try again.',
): Promise<string> {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data

    if (data instanceof Blob) {
      try {
        const text = (await data.text()).trim()
        if (text) {
          try {
            const parsed = JSON.parse(text) as ApiErrorResponse
            if (typeof parsed.message === 'string' && parsed.message.trim()) {
              return parsed.message.trim()
            }
            if (typeof parsed.error === 'string' && parsed.error.trim()) {
              return parsed.error.trim()
            }
          } catch {
            return text
          }
        }
      } catch {
        // Fall through to status/message fallback below
      }
    }

    if (data && typeof data === 'object') {
      const apiErr = data as ApiErrorResponse
      if (typeof apiErr.message === 'string' && apiErr.message.trim()) {
        return apiErr.message.trim()
      }
      if (typeof apiErr.error === 'string' && apiErr.error.trim()) {
        return apiErr.error.trim()
      }
    }

    if (typeof data === 'string' && data.trim()) {
      return data.trim()
    }

    if (err.message) {
      return err.message
    }
  }

  if (err instanceof Error && err.message.trim()) {
    return err.message.trim()
  }

  return fallback
}
