import type { ReactNode } from 'react'
import { BottomNav } from '../ui'

export function Shell({ children, hideNav = false }: { children: ReactNode; hideNav?: boolean }) {
  return (
    <div
      className="flex flex-col mx-auto"
      style={{
        maxWidth: 430,
        height: '100dvh',
        background: '#0C0D0F',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      <div className="flex-1 overflow-y-auto overflow-x-hidden" style={{ overscrollBehavior: 'contain' }}>
        {children}
        {!hideNav && <div style={{ height: 72 }} />}
      </div>
      {!hideNav && (
        <div className="flex-shrink-0">
          <BottomNav />
        </div>
      )}
    </div>
  )
}
