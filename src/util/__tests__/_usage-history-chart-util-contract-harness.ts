import { UsageHistoryChartUtil } from '@/util/usage-history-chart-util'

type HistorySample = { fetchedAt: number; usedPercent: number }

type PlotPoint = { x: number; y: number }

const usageHistoryChartUtil = new UsageHistoryChartUtil()

export const usageHistoryChartUtilContractHarness = {
  resolveGridLinePercents: (): number[] => {
    return usageHistoryChartUtil.resolveGridLinePercents()
  },

  resolveGridLineXs: (): { labelX: number; x1: number; x2: number } => {
    return usageHistoryChartUtil.resolveGridLineXs()
  },

  resolveGridLineYs: (): number[] => {
    return usageHistoryChartUtil.resolveGridLineYs()
  },

  resolvePeakUsedPercent: (params: { samples: HistorySample[] }): number => {
    const { samples } = params

    return usageHistoryChartUtil.resolvePeakUsedPercent({ samples })
  },

  // The contractor skips array items, so the plot points are pinned as the
  // flat "x,y x,y" attribute the polyline draws from.
  resolvePlotPointsAttribute: (params: {
    samples: HistorySample[]
    windowEndAt: number
    windowStartAt: number
  }): string => {
    const points = usageHistoryChartUtil.resolvePlotPoints(params)

    return usageHistoryChartUtil.resolvePointsAttribute({ points })
  },

  resolvePointsAttribute: (params: { points: PlotPoint[] }): string => {
    const { points } = params

    return usageHistoryChartUtil.resolvePointsAttribute({ points })
  },

  resolvePopupPosition: (params: { points: PlotPoint[]; tappedSampleIndex: number | undefined }) => {
    return usageHistoryChartUtil.resolvePopupPosition(params)
  },
}
