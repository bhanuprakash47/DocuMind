import Cookie from 'js-cookie'

const TOKEN_COOKIE_NAME = 'token'

export function setAuthToken(token: string): void {
  Cookie.set(TOKEN_COOKIE_NAME, token, {
    expires: 1,
    path: '/',
    sameSite: 'Lax',
    secure: window.location.protocol === 'https:',
  })
}

export function getAuthToken(): string | null {
  return Cookie.get(TOKEN_COOKIE_NAME) ?? null
}

export function clearAuthToken(): void {
  Cookie.remove(TOKEN_COOKIE_NAME, { path: '/' })
}
