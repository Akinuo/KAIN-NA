import { Component, type ReactNode } from 'react'
import { AlertTriangle } from 'lucide-react'

interface Props {
  children: ReactNode
}

interface State {
  hasError: boolean
}

/**
 * Catches rendering errors anywhere below it in the tree and shows a plain,
 * on-brand fallback instead of an unstyled white screen. Wrapped around the
 * whole app in main.tsx.
 *
 * Note: error boundaries only catch errors thrown during React's render/
 * commit/lifecycle — not errors inside event handlers, async callbacks, or
 * Promise rejections. Those are already handled locally with try/catch
 * throughout the data layer (lib/firestore.ts) and the pages that call it.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false }

  static getDerivedStateFromError(): State {
    return { hasError: true }
  }

  componentDidCatch(error: unknown, info: { componentStack?: string | null }) {
    console.error('Unhandled error in app:', error, info.componentStack)
  }

  render() {
    if (!this.state.hasError) return this.props.children

    return (
      <div
        className="flex flex-col items-center justify-center gap-4 px-8 text-center mx-auto"
        style={{ height: '100dvh', maxWidth: 430, background: '#0C0D0F' }}
      >
        <div
          className="w-12 h-12 rounded-xl flex items-center justify-center"
          style={{ background: 'rgba(232,98,42,0.1)', border: '0.5px solid rgba(232,98,42,0.2)' }}
        >
          <AlertTriangle size={20} strokeWidth={1.75} color="#E8622A" />
        </div>
        <h1 className="text-[16px] font-semibold font-display" style={{ color: '#EFEFED', letterSpacing: '-0.01em' }}>
          Something went wrong
        </h1>
        <p className="text-[13px] leading-relaxed" style={{ color: '#6B6C70' }}>
          This screen ran into a problem loading. Reloading usually fixes it.
        </p>
        <div className="flex gap-2 w-full">
          <button className="btn-ghost flex-1" onClick={() => { window.location.href = '/' }}>
            Go to Discover
          </button>
          <button className="btn-primary flex-1" onClick={() => window.location.reload()}>
            Reload
          </button>
        </div>
      </div>
    )
  }
}
