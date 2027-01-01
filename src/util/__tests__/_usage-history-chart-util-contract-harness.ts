// Contract harness for UsageHistoryChartUtil, mirroring the desktop
// _usage-history-chart-service-contract-harness.ts so both apps pin the same
// chart. The msh-test-contractor result matcher serializes a result with
// JSON.stringify and the sorted list of the result's own keys as the replacer,
// so the items of an array of objects (the plot points, the lines of the plot,
// the time marks) are skipped and a term on the util could not pin them. This
// harness projects every point into one "x,y" string, every line of the plot
// into one "real|imaginary tone x,y x,y" string and every time mark into one
// "label popupText x y1 y2" string (the label is "-" for a mark that is not
// labelled), which compare as scalar arrays. The labels of the labelled marks
// alone are projected as a scalar array of their own. The label of one mark,
// the text of its popup, the time line of the popup of a sample and the
// distance of two labels are scalars by nature: their helpers build the frame
// and the samples of December 2026 from local wall-clock parts (the distance
// of two labels depends on the length of the frame alone, so its helper takes
// plain timestamps) and forward the result untouched. The scalar helpers are
// forwarded to the util's own methods without any wrapping of the result, so
// their terms exercise the util itself. The util is a class, so every helper
// reaches it through one instance.
// React Native cannot measure a text before it is drawn, so the width of a
// popup is estimated from its lines: the helper of the width takes the lines
// themselves as texts.

import { UsageHistoryChartLineToneMapper } from '@/business/enum/usage-history-chart-line-tone-mapper-enum'
import { UsageHistoryChartUtil } from '@/util/usage-history-chart-util'

type HistorySample = { fetchedAt: number; usedPercent: number }

type LocalTime = { day: number; hour: number; minute: number }

type PlotParams = { samples: HistorySample[]; windowEndAt: number; windowStartAt: number }

type PlotPoint = { x: number; y: number }

type ThemeColors = { accent: string; critical: string; good: string }

const usageHistoryChartUtil = new UsageHistoryChartUtil()

const buildSample = (params: { day: number; hour: number; minute: number }): HistorySample => {
  const { day, hour, minute } = params

  return { fetchedAt: new Date(2026, 11, day, hour, minute).getTime(), usedPercent: 0 }
}

const buildSamples = (days: number[]): HistorySample[] => {
  return days.map((day) => {
    return buildSample({ day, hour: 12, minute: 0 })
  })
}

const toLocalTimeAtMs = (localTime: LocalTime): number => {
  return new Date(2026, 11, localTime.day, localTime.hour, localTime.minute).getTime()
}

const summarizePoint = (point: PlotPoint): string => {
  return `${String(point.x)},${String(point.y)}`
}

const summarizeTimeMark = (timeMark: {
  isLabelled: boolean
  label: string
  popupText: string
  x: number
  y1: number
  y2: number
}): string => {
  return [timeMark.isLabelled ? timeMark.label : '-', timeMark.popupText, timeMark.x, timeMark.y1, timeMark.y2]
    .map((value) => String(value))
    .join(' ')
}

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

  resolveLineAngleDegrees: (params: { from: PlotPoint; to: PlotPoint }): number => {
    return usageHistoryChartUtil.resolveLineAngleDegrees(params)
  },

  resolveLineStrokeColor: (params: { theme: ThemeColors; tone: UsageHistoryChartLineToneMapper }): string => {
    return usageHistoryChartUtil.resolveLineStrokeColor(params)
  },

  resolveLineTone: (params: { angleDegrees: number }): UsageHistoryChartLineToneMapper => {
    return usageHistoryChartUtil.resolveLineTone(params)
  },

  resolvePlotImaginaryPointSummaries: (params: PlotParams): string[] => {
    return usageHistoryChartUtil.resolvePlot(params).imaginaryPoints.map((point) => {
      return summarizePoint(point)
    })
  },

  resolvePlotLineSummaries: (params: PlotParams): string[] => {
    return usageHistoryChartUtil.resolvePlot(params).lines.map((line) => {
      return [
        line.isImaginary ? 'imaginary' : 'real',
        line.tone,
        ...line.points.map((point) => summarizePoint(point)),
      ].join(' ')
    })
  },

  // The contractor skips array items, so the plot points are pinned as the
  // flat "x,y x,y" attribute the polyline draws from.
  resolvePlotPointsAttribute: (params: PlotParams): string => {
    const points = usageHistoryChartUtil.resolvePlotPoints(params)

    return usageHistoryChartUtil.resolvePointsAttribute({ points })
  },

  resolveRotatedFrame: (params: { areaHeightPx: number; areaWidthPx: number }) => {
    return usageHistoryChartUtil.resolveRotatedFrame(params)
  },

  resolveTallPlotLineSummaries: (params: PlotParams & { heightPx: number }): string[] => {
    const { heightPx, ...plotParams } = params

    return new UsageHistoryChartUtil({ heightPx }).resolvePlot(plotParams).lines.map((line) => {
      return [
        line.isImaginary ? 'imaginary' : 'real',
        line.tone,
        ...line.points.map((point) => summarizePoint(point)),
      ].join(' ')
    })
  },

  resolvePointsAttribute: (params: { points: PlotPoint[] }): string => {
    return usageHistoryChartUtil.resolvePointsAttribute(params)
  },

  resolvePopupPosition: (params: {
    points: PlotPoint[]
    popupWidthPx: number
    tappedSampleIndex: number | undefined
  }) => {
    return usageHistoryChartUtil.resolvePopupPosition(params)
  },

  resolvePopupTimeTextAtLocalTime: (params: {
    day: number
    hour: number
    minute: number
    sampleDays: number[]
  }): string => {
    const { day, hour, minute, sampleDays } = params

    return usageHistoryChartUtil.resolvePopupTimeText({
      sample: buildSample({ day, hour, minute }),
      samples: buildSamples(sampleDays),
    })
  },

  resolvePopupWidthPx: (params: { texts: string[] }): number => {
    return usageHistoryChartUtil.resolvePopupWidthPx(params)
  },

  resolveTimeMarkLabelsAtLocalTime: (params: { end: LocalTime; start: LocalTime }): string[] => {
    const { end, start } = params

    return usageHistoryChartUtil
      .resolveTimeMarks({ windowEndAt: toLocalTimeAtMs(end), windowStartAt: toLocalTimeAtMs(start) })
      .filter((timeMark) => {
        return timeMark.isLabelled
      })
      .map((timeMark) => {
        return timeMark.label
      })
  },

  resolveTimeMarkLabelStride: (params: { windowEndAt: number; windowStartAt: number }): number => {
    return usageHistoryChartUtil.resolveTimeMarkLabelStride(params)
  },

  resolveTimeMarkLabelTextAtLocalTime: (params: { at: LocalTime; end: LocalTime; start: LocalTime }): string => {
    const { at, end, start } = params

    return usageHistoryChartUtil.resolveTimeMarkLabelText({
      at: toLocalTimeAtMs(at),
      windowEndAt: toLocalTimeAtMs(end),
      windowStartAt: toLocalTimeAtMs(start),
    })
  },

  resolveTimeMarkPopupPosition: (params: {
    popupWidthPx: number
    tappedTimeMarkIndex: number | undefined
    timeMarks: { x: number; y1: number }[]
  }) => {
    return usageHistoryChartUtil.resolveTimeMarkPopupPosition(params)
  },

  resolveTimeMarkPopupTextAtLocalTime: (params: { at: LocalTime; end: LocalTime; start: LocalTime }): string => {
    const { at, end, start } = params

    return usageHistoryChartUtil.resolveTimeMarkPopupText({
      at: toLocalTimeAtMs(at),
      windowEndAt: toLocalTimeAtMs(end),
      windowStartAt: toLocalTimeAtMs(start),
    })
  },

  resolveTimeMarkSpacingPx: (params: { windowEndAt: number; windowStartAt: number }): number => {
    return usageHistoryChartUtil.resolveTimeMarkSpacingPx(params)
  },

  resolveTimeMarksAtLocalTime: (params: { end: LocalTime; start: LocalTime }): string[] => {
    const { end, start } = params

    return usageHistoryChartUtil
      .resolveTimeMarks({ windowEndAt: toLocalTimeAtMs(end), windowStartAt: toLocalTimeAtMs(start) })
      .map((timeMark) => {
        return summarizeTimeMark(timeMark)
      })
  },

  resolveTimeMarkStepMs: (params: { windowEndAt: number; windowStartAt: number }): number => {
    return usageHistoryChartUtil.resolveTimeMarkStepMs(params)
  },
}
