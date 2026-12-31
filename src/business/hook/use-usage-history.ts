import { type ReactElement, useEffect, useState } from 'react'

import { type UsageHistoryGroupDetailModel, type UsageHistoryTargetModel } from '@/business/model/usage-history-model'
import { stateSyncServiceSingleton } from '@/business/service/state-sync-service'

export type UsageHistoryStateModel = {
  detail: UsageHistoryGroupDetailModel | undefined
  errorMessage: string
  isLoading: boolean
}

export const useUsageHistory = (params: {
  groupIndex: number
  target: UsageHistoryTargetModel
}): UsageHistoryStateModel => {
  const { groupIndex, target } = params
  const [detail, setDetail] = useState<UsageHistoryGroupDetailModel | undefined>(undefined)
  const [errorMessage, setErrorMessage] = useState('')
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    const cancelState = { isCancelled: false }
    const loadHistory = async (): Promise<void> => {
      setIsLoading(true)
      setErrorMessage('')

      const loadedDetail = await stateSyncServiceSingleton().fetchTrackerHistory({
        groupIndex,
        trackerId: target.trackerId,
        windowKind: target.windowKind,
      })

      if (cancelState.isCancelled) {
        return
      }

      setDetail(loadedDetail)
      setErrorMessage(loadedDetail === undefined ? 'Could not load history.' : '')
      setIsLoading(false)
    }

    void loadHistory()

    return () => {
      cancelState.isCancelled = true
    }
  }, [groupIndex, target])

  return { detail, errorMessage, isLoading }
}
