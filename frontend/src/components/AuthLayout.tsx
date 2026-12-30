import type { ReactNode } from 'react'
import { FileText } from 'lucide-react'

interface AuthLayoutProps {
  title: string
  subtitle: string
  footer: ReactNode
  children: ReactNode
}

export function AuthLayout({
  title,
  subtitle,
  footer,
  children,
}: AuthLayoutProps) {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center bg-neutral-50 px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex items-center justify-center gap-2 text-neutral-900">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-neutral-900 text-white">
            <FileText className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="text-sm font-semibold tracking-tight">
            Knowledge Base
          </span>
        </div>

        <section className="rounded-xl border border-neutral-200 bg-white p-6 shadow-xs sm:p-8">
          <header className="mb-6">
            <h1 className="text-xl font-semibold tracking-tight text-neutral-900">
              {title}
            </h1>
            <p className="mt-1 text-sm text-neutral-500">{subtitle}</p>
          </header>

          {children}
        </section>

        <p className="mt-5 text-center text-sm text-neutral-500">{footer}</p>
      </div>
    </main>
  )
}
