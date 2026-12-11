import { Component, type ErrorInfo, type ReactNode } from 'react'

/** The saved data exactly as stored, or null if there is none or storage can't be read. */
export function readSavedData(storage: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage): string | null {
  try {
    return storage?.getItem('punch-list') ?? null
  } catch {
    return null
  }
}

function downloadSavedData() {
  const raw = readSavedData()
  if (raw === null) { alert('There’s no saved data in this browser to download.'); return }
  const url = URL.createObjectURL(new Blob([raw], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `punch-list-rescue-${new Date().toISOString().slice(0, 10)}.json`
  a.click()
  URL.revokeObjectURL(url)
}

/** Catches a crash anywhere in the app and offers a way out, with the data still downloadable. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Punch List crashed', error, info.componentStack)
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <main className="min-h-dvh grid place-items-center p-4 bg-[var(--bg)] text-[var(--text)]">
        <div role="alert" className="w-full max-w-sm rounded-xl bg-[var(--panel)] border border-[var(--line-2)] shadow-[var(--shadow-pop)] p-6 flex flex-col gap-3">
          <h1 className="text-[15px] font-semibold leading-snug">Something went wrong</h1>
          <p className="text-sm text-[var(--muted)] leading-relaxed">
            Punch List hit an error and couldn’t show this page. Your data is still saved in this browser. Download a copy to be safe, then reload.
          </p>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={downloadSavedData}
              className="h-8 px-3.5 rounded-md text-sm border border-[var(--line)] text-[var(--muted)] hover:text-[var(--text)] hover:border-[var(--line-2)]">
              Download my data
            </button>
            <button type="button" onClick={() => window.location.reload()}
              className="h-8 px-3.5 rounded-md text-sm font-medium bg-[var(--text)] text-[var(--bg)] hover:opacity-90">
              Reload
            </button>
          </div>
        </div>
      </main>
    )
  }
}
