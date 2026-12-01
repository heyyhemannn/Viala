'use client'

import { createContext, useContext } from 'react'

import type { Alert } from '@/lib/alerts'

interface AlertsContextType {
  alerts: Alert[]
  criticalAlerts: Alert[]
  acknowledgeAlert: (alertId: string) => void
  clearAlert: (alertId: string) => void
  isListening: boolean
}

const AlertsContext = createContext<AlertsContextType | undefined>(undefined)

export function useAlerts() {
  const context = useContext(AlertsContext)
  if (context === undefined) {
    throw new Error('useAlerts must be used within an AlertsProvider')
  }
  return context
}

interface AlertsProviderProps {
  children: React.ReactNode
}

/**
 * Package 1E: Disconnected from src/lib/db.ts and demo-alerts.
 * Returns empty alerts until Phase 3+ real inventory alerts are implemented.
 */
export function AlertsProvider({ children }: AlertsProviderProps) {
  return (
    <AlertsContext.Provider
      value={{
        alerts: [],
        criticalAlerts: [],
        acknowledgeAlert: () => {},
        clearAlert: () => {},
        isListening: false,
      }}
    >
      {children}
    </AlertsContext.Provider>
  )
}
