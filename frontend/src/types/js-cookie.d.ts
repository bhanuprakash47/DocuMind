declare module 'js-cookie' {
  interface CookieAttributes {
    expires?: number | Date
    path?: string
    domain?: string
    secure?: boolean
    sameSite?: 'strict' | 'Strict' | 'lax' | 'Lax' | 'none' | 'None'
  }

  interface CookiesStatic {
    set(name: string, value: string, options?: CookieAttributes): string | undefined
    get(name: string): string | undefined
    remove(name: string, options?: CookieAttributes): void
  }

  const Cookies: CookiesStatic
  export default Cookies
}
