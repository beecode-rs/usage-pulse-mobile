import { type UsageHistoryGroupDetailModel, type UsageHistorySampleModel } from '@/business/model/usage-history-model'
import { UsageHistoryChartUtil } from '@/util/usage-history-chart-util'

type UsageHistoryBodyModel = {
  bodyKind: 'chart' | 'empty' | 'error' | 'loading'
  frameEndAt: number
  frameStartAt: number
  groupLabel: string
  isNewerDisabled: boolean
  isOlderDisabled: boolean
  messageText: string
  statsText: string
}

const usageHistoryChartUtil = new UsageHistoryChartUtil()

const resolveMessageBody = (params: {
  bodyKind: 'empty' | 'error' | 'loading'
  messageText: string
}): UsageHistoryBodyModel => {
  const { bodyKind, messageText } = params

  return {
    bodyKind,
    frameEndAt: 0,
    frameStartAt: 0,
    groupLabel: '',
    isNewerDisabled: false,
    isOlderDisabled: false,
    messageText,
    statsText: '',
  }
}

const resolveStatsText = (params: { samples: UsageHistorySampleModel[] }): string => {
  const { samples } = params
  const lastSample = samples[samples.length - 1]
  const latestPercent = lastSample === undefined ? 0 : lastSample.usedPercent
  const peakPercent = usageHistoryChartUtil.resolvePeakUsedPercent({ samples })
  const sampleCountText = samples.length === 1 ? '1 sample' : `${String(samples.length)} samples`

  return `Peak ${String(peakPercent)}%. Latest ${String(latestPercent)}%. ${sampleCountText}`
}

export const usageHistoryViewUtil = {
  resolveBody: (params: {
    detail: UsageHistoryGroupDetailModel | undefined
    errorMessage: string
    groupIndex: number
    isLoading: boolean
  }): UsageHistoryBodyModel => {
    const { detail, errorMessage, groupIndex, isLoading } = params
    if (isLoading) {
      return resolveMessageBody({ bodyKind: 'loading', messageText: 'Loading history…' })
    }
    if (errorMessage !== '') {
      return resolveMessageBody({ bodyKind: 'error', messageText: errorMessage })
    }
    if (detail === undefined) {
      return resolveMessageBody({ bodyKind: 'error', messageText: 'Could not load history.' })
    }
    if (detail.groupCount === 0) {
      return resolveMessageBody({ bodyKind: 'empty', messageText: 'No history recorded yet' })
    }
    const firstSample = detail.samples[0]

    return {
      bodyKind: 'chart',
      frameEndAt: detail.group?.windowEndAt ?? firstSample?.windowEndAt ?? 0,
      frameStartAt: detail.group?.windowStartAt ?? firstSample?.windowStartAt ?? 0,
      groupLabel: `Group ${String(groupIndex + 1)} of ${String(detail.groupCount)}`,
      isNewerDisabled: groupIndex === 0,
      isOlderDisabled: groupIndex + 1 === detail.groupCount,
      messageText: '',
      statsText: resolveStatsText({ samples: detail.samples }),
    }
  },
}
