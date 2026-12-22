import { useEffect } from 'react'

import { NetworkChangeService } from '@/business/service/network-change-service'
import { stateSyncServiceSingleton } from '@/business/service/state-sync-service'

export const useNetworkChangeBootstrap = (): void => {
  useEffect(() => {
    const { unsubscribe } = new NetworkChangeService().onNetworkChange({
      listener: () => {
        stateSyncServiceSingleton().reconnectIfStale()
      },
    })

    return unsubscribe
  }, [])
}
