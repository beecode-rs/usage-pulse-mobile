import { useLocalSearchParams, useRouter } from 'expo-router'
import { type ReactElement, useEffect, useMemo } from 'react'

import { UsageWindowKindMapper } from '@/business/enum/usage-window-kind-mapper-enum'
import { type UsageHistoryTargetModel } from '@/business/model/usage-history-model'
import { usageWindowKindService } from '@/business/service/usage-window-kind-service'
import { HistoryScreen } from '@/ui-component/history/screen'

const resolveFirstParam = (params: { value: string | string[] | undefined }): string | undefined => {
  const { value } = params
  if (Array.isArray(value)) {
    return value[0]
  }
  return value
}

const resolveTarget = (params: {
  trackerId: string | undefined
  trackerName: string | undefined
  windowKind: UsageWindowKindMapper | undefined
}): UsageHistoryTargetModel | undefined => {
  const { trackerId, trackerName, windowKind } = params
  if (trackerId === undefined || trackerId === '' || trackerName === undefined || windowKind === undefined) {
    return undefined
  }

  return { trackerId, trackerName, windowKind }
}

export default function HistoryRoute(): ReactElement {
  const router = useRouter()
  const searchParams = useLocalSearchParams<{ trackerId?: string; trackerName?: string; windowKind?: string }>()
  const target = useMemo(() => {
    return resolveTarget({
      trackerId: resolveFirstParam({ value: searchParams.trackerId }),
      trackerName: resolveFirstParam({ value: searchParams.trackerName }),
      windowKind: usageWindowKindService.resolveKindByValue({
        value: resolveFirstParam({ value: searchParams.windowKind }) ?? '',
      }),
    })
  }, [searchParams.trackerId, searchParams.trackerName, searchParams.windowKind])

  useEffect(() => {
    if (target !== undefined) {
      return
    }

    router.replace('/dashboard')
  }, [router, target])

  if (target === undefined) {
    return <></>
  }

  const handleBackPress = (): void => {
    if (router.canGoBack()) {
      router.back()

      return
    }

    router.replace('/dashboard')
  }

  return <HistoryScreen onBackPress={handleBackPress} target={target} />
}
