import { createContext, useCallback, useContext, useState } from 'react'

const ToastContext = createContext({ notify: () => {} })

let nextId = 1

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const notify = useCallback(
    ({ title, message, type = 'info', duration = 4500 }) => {
      const id = nextId++
      setToasts((prev) => [...prev, { id, title, message, type }])
      if (duration > 0) {
        setTimeout(() => dismiss(id), duration)
      }
      return id
    },
    [dismiss],
  )

  return (
    <ToastContext.Provider value={{ notify, dismiss }}>
      {children}
      <div className="fixed bottom-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0 pointer-events-none">
        {toasts.map((t) => {
          const styles = {
            ok: 'border-ok/40 bg-surface text-fg',
            bad: 'border-bad/40 bg-surface text-fg',
            warn: 'border-warn/40 bg-surface text-fg',
            info: 'border-brand/40 bg-surface text-fg',
          }[t.type] || 'border-line bg-surface text-fg'

          const dot = {
            ok: 'bg-ok',
            bad: 'bg-bad',
            warn: 'bg-warn',
            info: 'bg-brand',
          }[t.type] || 'bg-brand'

          return (
            <div
              key={t.id}
              role="status"
              className={`toast-in pointer-events-auto flex items-start gap-3 rounded-xl border p-3.5 shadow-lg ${styles}`}
            >
              <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${dot}`} />
              <div className="min-w-0 flex-1 text-sm">
                {t.title && <p className="font-semibold leading-tight">{t.title}</p>}
                {t.message && <p className="mt-0.5 text-muted break-words">{t.message}</p>}
              </div>
              <button
                type="button"
                onClick={() => dismiss(t.id)}
                className="text-muted hover:text-fg text-xs font-medium px-1"
                aria-label="Dismiss notification"
              >
                ✕
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  return useContext(ToastContext)
}
