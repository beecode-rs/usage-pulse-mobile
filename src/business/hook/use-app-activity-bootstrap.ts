import { useEffect } from 'react'
import { AppState, type AppStateStatus } from 'react-native'

import { stateSyncServiceSingleton } from '@/business/service/state-sync-service'
import { useAppActivityStore } from '@/business/store/app-activity-store'

export const useAppActivityBootstrap = (): void => {
  useEffect(() => {
    const listener = (appState: AppStateStatus): void => {
      const isAppActive = appState !== 'background'
      if (useAppActivityStore.getState().isAppActive === isAppActive) {
        return
      }
      stateSyncServiceSingleton().setAppActivity({ isAppActive })
      useAppActivityStore.getState().setAppActivity({ isAppActive })
    }
    const subscription = AppState.addEventListener('change', listener)
    listener(AppState.currentState)

    return () => {
      subscription.remove()
    }
  }, [])
}
