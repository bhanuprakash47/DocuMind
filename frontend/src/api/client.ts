import axios, { type AxiosError } from 'axios'
import type { ApiErrorResponse } from '../types/api'
import { getAuthToken } from '../utils/authCookie'

type UnauthorizedHandler = (message?: string) => void

let unauthorizedHandler: UnauthorizedHandler | null = null
let isHandlingUnauthorized = false

export function registerUnauthorizedHandler(
  handler: UnauthorizedHandler | null,
): void {
  unauthorizedHandler = handler
  isHandlingUnauthorized = false
}

function isAuthEndpoint(url?: string): boolean {
  if (!url) return false
  const pathOnly = url.split('?')[0].toLowerCase()
  return /\/?auth\/(login|register)\/?$/.test(pathOnly)
}

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api',
})

api.interceptors.request.use((config) => {
  const token = getAuthToken()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ApiErrorResponse | Blob>) => {
    const status = error.response?.status
    const requestUrl = error.config?.url

    if (status === 401 && !isAuthEndpoint(requestUrl)) {
      if (!isHandlingUnauthorized && unauthorizedHandler) {
        isHandlingUnauthorized = true
        let message = 'Your session has expired. Please sign in again.'

        const responseData = error.response?.data
        if (responseData instanceof Blob) {
          try {
            const text = (await responseData.text()).trim()
            if (text) {
              const parsed = JSON.parse(text) as ApiErrorResponse
              if (typeof parsed.message === 'string' && parsed.message.trim()) {
                message = parsed.message.trim()
              }
            }
          } catch {
            // Keep default session-expired message
          }
        } else if (
          responseData &&
          typeof responseData === 'object' &&
          typeof responseData.message === 'string' &&
          responseData.message.trim()
        ) {
          message = responseData.message.trim()
        }

        try {
          unauthorizedHandler(message)
        } finally {
          window.setTimeout(() => {
            isHandlingUnauthorized = false
          }, 250)
        }
      }
    }

    return Promise.reject(error)
  },
)
