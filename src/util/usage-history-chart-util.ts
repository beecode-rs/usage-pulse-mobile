import { UsageHistoryChartLineToneMapper } from '@/business/enum/usage-history-chart-line-tone-mapper-enum'
import { type ThemePalette } from '@/business/model/theme-model'
import { constant } from '@/util/constant'
import { TimeOfDayUtil } from '@/util/time-of-day-util'

type HistorySample = { fetchedAt: number; usedPercent: number }

type PlotBox = { bottomPx: number; leftPx: number; rightPx: number; topPx: number }

type PlotLine = { isImaginary: boolean; points: PlotPoint[]; tone: UsageHistoryChartLineToneMapper }

type PlotPoint = { x: number; y: number }

type RotatedFrame = { plotHeightPx: number; transform: string; viewBox: string }

type Plot = { imaginaryPoints: PlotPoint[]; lines: PlotLine[]; points: PlotPoint[] }

// A tick of the time axis. at is the start of the hour or the day it sits on, label the bare number drawn
// under it (isLabelled says whether it is drawn at all, labelY where) and popupText the full hour or date
// its popup shows.
type PlotTimeMark = {
  at: number
  isLabelled: boolean
  label: string
  labelY: number
  popupText: string
  x: number
  y1: number
  y2: number
}

const timeOfDayUtil = new TimeOfDayUtil()

export class UsageHistoryChartUtil {
  protected readonly _heightPx: number

  // The height of the viewBox, the side of the percent axis. The width, the side of the time axis, is fixed.
  constructor(params: { heightPx?: number } = {}) {
    const { heightPx = constant.usageHistory.chart.heightPx } = params
    this._heightPx = heightPx
  }

  resolveGridLinePercents(): number[] {
    const { maxUsedPercent } = constant.usageHistory.chart

    return [maxUsedPercent, maxUsedPercent / 2, 0]
  }

  resolveGridLineXs(): { labelX: number; x1: number; x2: number } {
    const { paddingPx } = constant.usageHistory.chart
    const box = this._resolvePlotBox()

    return { labelX: box.leftPx - 2 * paddingPx, x1: box.leftPx, x2: box.rightPx }
  }

  resolveGridLineYs(): number[] {
    const box = this._resolvePlotBox()

    return this.resolveGridLinePercents().map((usedPercent) => {
      return this._resolveUsedPercentY({ box, usedPercent })
    })
  }

  resolveLineAngleDegrees(params: { from: PlotPoint; to: PlotPoint }): number {
    const { from, to } = params

    // The y axis of the viewBox grows downwards, so a line that rises has a positive angle.
    return (Math.atan2(from.y - to.y, to.x - from.x) * 180) / Math.PI
  }

  // The stroke of a line of a tone, where the desktop picks a class: the critical color for bad, the good color
  // for good, the accent for a neutral line.
  resolveLineStrokeColor(params: {
    theme: Pick<ThemePalette, 'accent' | 'critical' | 'good'>
    tone: UsageHistoryChartLineToneMapper
  }): string {
    const { theme, tone } = params
    if (tone === UsageHistoryChartLineToneMapper.BAD) {
      return theme.critical
    }
    if (tone === UsageHistoryChartLineToneMapper.GOOD) {
      return theme.good
    }

    return theme.accent
  }

  resolveLineTone(params: { angleDegrees: number }): UsageHistoryChartLineToneMapper {
    const { angleDegrees } = params
    const { lineToneMaxBadAngleDegrees, lineToneMaxNeutralAngleDegrees } = constant.usageHistory.chart
    if (angleDegrees <= lineToneMaxBadAngleDegrees) {
      return UsageHistoryChartLineToneMapper.BAD
    }
    if (angleDegrees <= lineToneMaxNeutralAngleDegrees) {
      return UsageHistoryChartLineToneMapper.NEUTRAL
    }

    return UsageHistoryChartLineToneMapper.GOOD
  }

  resolvePlot(params: { samples: HistorySample[]; windowEndAt: number; windowStartAt: number }): Plot {
    const { samples, windowEndAt, windowStartAt } = params
    const box = this._resolvePlotBox()
    const frameMs = windowEndAt - windowStartAt
    const points = this.resolvePlotPoints({ samples, windowEndAt, windowStartAt })
    const firstPoint = points[0]
    const lastPoint = points[points.length - 1]
    if (firstPoint === undefined || lastPoint === undefined) {
      return { imaginaryPoints: [], lines: [], points }
    }

    const { imaginaryPointMinGapPx, maxUsedPercent } = constant.usageHistory.chart
    const imaginaryPoints: PlotPoint[] = []
    const lines: PlotLine[] = []
    // The frame starts at 0 percent used, so the imaginary start point sits on the bottom-left corner of the plot.
    const imaginaryStartPoint = {
      x: this._resolveTimeX({ at: windowStartAt, box, frameMs, windowStartAt }),
      y: this._resolveUsedPercentY({ box, usedPercent: 0 }),
    }
    // The allowance is estimated to be used up by the frame end, so the imaginary end point sits on the top-right
    // corner of the plot.
    const imaginaryEndPoint = {
      x: this._resolveTimeX({ at: windowEndAt, box, frameMs, windowStartAt }),
      y: this._resolveUsedPercentY({ box, usedPercent: maxUsedPercent }),
    }

    if (firstPoint.x - imaginaryStartPoint.x > imaginaryPointMinGapPx) {
      imaginaryPoints.push(imaginaryStartPoint)
      lines.push({
        isImaginary: true,
        points: [imaginaryStartPoint, firstPoint],
        tone: UsageHistoryChartLineToneMapper.NEUTRAL,
      })
    }
    if (points.length >= 2) {
      lines.push({ isImaginary: false, points, tone: UsageHistoryChartLineToneMapper.NEUTRAL })
    }
    if (imaginaryEndPoint.x - lastPoint.x > imaginaryPointMinGapPx) {
      imaginaryPoints.push(imaginaryEndPoint)
      // The tone of the end line tells how the allowance is paced: nearly flat, it is used up long before
      // the frame ends; nearly vertical, most of it is left for the rest of the frame.
      lines.push({
        isImaginary: true,
        points: [lastPoint, imaginaryEndPoint],
        tone: this.resolveLineTone({
          angleDegrees: this._resolveToneAngleDegrees({ from: lastPoint, to: imaginaryEndPoint }),
        }),
      })
    }

    return { imaginaryPoints, lines, points }
  }

  resolvePlotPoints(params: { samples: HistorySample[]; windowEndAt: number; windowStartAt: number }): PlotPoint[] {
    const { samples, windowEndAt, windowStartAt } = params
    const box = this._resolvePlotBox()
    const frameMs = windowEndAt - windowStartAt

    return samples.map((sample) => {
      return {
        x: this._resolveClamped({
          max: box.rightPx,
          min: box.leftPx,
          value: this._resolveTimeX({ at: sample.fetchedAt, box, frameMs, windowStartAt }),
        }),
        y: this._resolveClamped({
          max: box.bottomPx,
          min: box.topPx,
          value: this._resolveUsedPercentY({ box, usedPercent: sample.usedPercent }),
        }),
      }
    })
  }

  resolvePointsAttribute(params: { points: PlotPoint[] }): string {
    const { points } = params

    return points
      .map((point) => {
        return `${String(point.x)},${String(point.y)}`
      })
      .join(' ')
  }

  resolvePopupPosition(params: {
    points: PlotPoint[]
    popupWidthPx: number
    tappedSampleIndex: number | undefined
  }): PlotPoint | undefined {
    const { points, popupWidthPx, tappedSampleIndex } = params
    const tappedPoint = points[tappedSampleIndex ?? -1]
    if (tappedPoint === undefined) {
      return undefined
    }

    return this._resolvePopupPosition({
      anchorX: tappedPoint.x,
      anchorY: tappedPoint.y,
      popupHeightPx: constant.usageHistory.chart.popup.heightPx,
      popupWidthPx,
    })
  }

  resolvePopupTimeText(params: { sample: HistorySample; samples: HistorySample[] }): string {
    const { sample, samples } = params
    if (this._isSingleDay({ samples })) {
      return timeOfDayUtil.formatHourMinute({ atMs: sample.fetchedAt })
    }

    return timeOfDayUtil.formatDateHourMinute({ atMs: sample.fetchedAt })
  }

  // The width of the popup box: the padding on both sides of its widest line of text, so the text keeps the same
  // distance from every edge. React Native cannot measure a text before it is drawn, so every character counts
  // as charWidthPx wide; the box is never narrower than fallbackWidthPx.
  resolvePopupWidthPx(params: { texts: string[] }): number {
    const { texts } = params
    const { charWidthPx, fallbackWidthPx, paddingPx } = constant.usageHistory.chart.popup
    if (texts.length === 0) {
      return fallbackWidthPx
    }

    return Math.max(fallbackWidthPx, paddingPx * 2 + Math.max(...texts.map((text) => text.length * charWidthPx)))
  }

  // The chart turned by 90 degrees clockwise into an area: the time axis runs down the whole height of the area and
  // the percent axis takes its whole width, so the plot gets as high as the proportions of the area ask for.
  resolveRotatedFrame(params: { areaHeightPx: number; areaWidthPx: number }): RotatedFrame {
    const { areaHeightPx, areaWidthPx } = params
    const { heightPx, widthPx } = constant.usageHistory.chart
    const plotHeightPx = areaHeightPx > 0 ? (areaWidthPx * widthPx) / areaHeightPx : heightPx

    return {
      plotHeightPx,
      transform: `translate(${String(plotHeightPx)} 0) rotate(90)`,
      viewBox: `0 0 ${String(plotHeightPx)} ${String(widthPx)}`,
    }
  }

  // How many marks apart two labels stand: every n-th mark is labelled, n the smallest count that keeps two labels
  // at least timeMarkLabelMinSpacingPx apart. A frame without length has no marks to space.
  resolveTimeMarkLabelStride(params: { windowEndAt: number; windowStartAt: number }): number {
    const { windowEndAt, windowStartAt } = params
    const { timeMarkLabelMinSpacingPx } = constant.usageHistory.chart
    const markSpacingPx = this.resolveTimeMarkSpacingPx({ windowEndAt, windowStartAt })
    if (markSpacingPx <= 0) {
      return 1
    }

    return Math.max(1, Math.ceil(timeMarkLabelMinSpacingPx / markSpacingPx))
  }

  // The number under a mark, and nothing else: the hour of the day for an hour, the day of the month for a day.
  resolveTimeMarkLabelText(params: { at: number; windowEndAt: number; windowStartAt: number }): string {
    const { at, windowEndAt, windowStartAt } = params
    if (this._isTimeMarkDayStep({ windowEndAt, windowStartAt })) {
      return timeOfDayUtil.formatDayOfMonth({ atMs: at })
    }

    return timeOfDayUtil.formatHourOfDay({ atMs: at })
  }

  resolveTimeMarks(params: { windowEndAt: number; windowStartAt: number }): PlotTimeMark[] {
    const { windowEndAt, windowStartAt } = params
    const box = this._resolvePlotBox()
    const frameMs = windowEndAt - windowStartAt
    const { timeMarkLabelHeightPx, timeMarkLengthPx } = constant.usageHistory.chart
    const labelStride = this.resolveTimeMarkLabelStride({ windowEndAt, windowStartAt })
    const labelY = box.bottomPx + timeMarkLengthPx + timeMarkLabelHeightPx / 2

    return this._resolveTimeMarkStartAts({ windowEndAt, windowStartAt }).map((at, index) => {
      const markParams = { at, windowEndAt, windowStartAt }

      return {
        at,
        isLabelled: index % labelStride === 0,
        label: this.resolveTimeMarkLabelText(markParams),
        labelY,
        popupText: this.resolveTimeMarkPopupText(markParams),
        x: this._resolveTimeX({ at, box, frameMs, windowStartAt }),
        y1: box.bottomPx,
        y2: box.bottomPx + timeMarkLengthPx,
      }
    })
  }

  // The popup of a time mark sits centered above its tick, like the popup of a sample above its point.
  resolveTimeMarkPopupPosition(params: {
    popupWidthPx: number
    tappedTimeMarkIndex: number | undefined
    timeMarks: Pick<PlotTimeMark, 'x' | 'y1'>[]
  }): PlotPoint | undefined {
    const { popupWidthPx, tappedTimeMarkIndex, timeMarks } = params
    const tappedTimeMark = timeMarks[tappedTimeMarkIndex ?? -1]
    if (tappedTimeMark === undefined) {
      return undefined
    }

    return this._resolvePopupPosition({
      anchorX: tappedTimeMark.x,
      anchorY: tappedTimeMark.y1,
      popupHeightPx: constant.usageHistory.chart.popup.timeMarkHeightPx,
      popupWidthPx,
    })
  }

  // The popup text tells the hour or the date a mark stands for in full: the 24-hour hour of an hour mark, with
  // the date in front once the frame spans more than one day; the date of a day mark.
  resolveTimeMarkPopupText(params: { at: number; windowEndAt: number; windowStartAt: number }): string {
    const { at, windowEndAt, windowStartAt } = params
    if (this._isTimeMarkDayStep({ windowEndAt, windowStartAt })) {
      return timeOfDayUtil.formatDate({ atMs: at })
    }
    if (this._isSingleDayFrame({ windowEndAt, windowStartAt })) {
      return timeOfDayUtil.formatHourMinute({ atMs: at })
    }

    return timeOfDayUtil.formatDateHourMinute({ atMs: at })
  }

  // The distance between two neighboring time marks across the plot box, the width of the tap target of a mark.
  // A frame without length has no marks.
  resolveTimeMarkSpacingPx(params: { windowEndAt: number; windowStartAt: number }): number {
    const { windowEndAt, windowStartAt } = params
    const frameMs = windowEndAt - windowStartAt
    if (frameMs <= 0) {
      return 0
    }
    const box = this._resolvePlotBox()

    return (this.resolveTimeMarkStepMs({ windowEndAt, windowStartAt }) / frameMs) * (box.rightPx - box.leftPx)
  }

  resolveTimeMarkStepMs(params: { windowEndAt: number; windowStartAt: number }): number {
    const { windowEndAt, windowStartAt } = params
    const { timeMarkDayStepMs, timeMarkHourStepMaxFrameMs, timeMarkHourStepMs } = constant.usageHistory.chart
    // A frame of two days or less is split by hours, a longer one by days.
    if (windowEndAt - windowStartAt <= timeMarkHourStepMaxFrameMs) {
      return timeMarkHourStepMs
    }

    return timeMarkDayStepMs
  }

  protected _isSingleDay(params: { samples: HistorySample[] }): boolean {
    const { samples } = params
    const firstSample = samples[0]
    if (firstSample === undefined) {
      return true
    }
    const firstDayText = timeOfDayUtil.formatDate({ atMs: firstSample.fetchedAt })

    return samples.every((sample) => {
      return timeOfDayUtil.formatDate({ atMs: sample.fetchedAt }) === firstDayText
    })
  }

  // Whether a frame lies on one calendar day. The frame ends at windowEndAt without including it, so its last
  // moment is the millisecond before: a frame that ends at midnight still lies on one day.
  protected _isSingleDayFrame(params: { windowEndAt: number; windowStartAt: number }): boolean {
    const { windowEndAt, windowStartAt } = params

    return timeOfDayUtil.formatDate({ atMs: windowStartAt }) === timeOfDayUtil.formatDate({ atMs: windowEndAt - 1 })
  }

  protected _isTimeMarkDayStep(params: { windowEndAt: number; windowStartAt: number }): boolean {
    const { windowEndAt, windowStartAt } = params

    return this.resolveTimeMarkStepMs({ windowEndAt, windowStartAt }) === constant.usageHistory.chart.timeMarkDayStepMs
  }

  protected _resolveClamped(params: { max: number; min: number; value: number }): number {
    const { max, min, value } = params

    return Math.min(Math.max(value, min), max)
  }

  protected _resolvePlotBox(): PlotBox {
    const { gridLabelGutterPx, paddingPx, widthPx } = constant.usageHistory.chart

    return {
      bottomPx: this._resolvePlotBottomPx({ heightPx: this._heightPx }),
      leftPx: paddingPx + gridLabelGutterPx,
      rightPx: widthPx - paddingPx,
      topPx: paddingPx,
    }
  }

  // Under the plot box sit the ticks of the time axis and the band of their labels, then the padding.
  protected _resolvePlotBottomPx(params: { heightPx: number }): number {
    const { heightPx } = params
    const { paddingPx, timeMarkLabelHeightPx, timeMarkLengthPx } = constant.usageHistory.chart

    return heightPx - paddingPx - timeMarkLengthPx - timeMarkLabelHeightPx
  }

  protected _resolvePopupPosition(params: {
    anchorX: number
    anchorY: number
    popupHeightPx: number
    popupWidthPx: number
  }): PlotPoint {
    const { anchorX, anchorY, popupHeightPx, popupWidthPx } = params
    const { widthPx } = constant.usageHistory.chart
    const heightPx = this._heightPx

    return {
      x: this._resolveClamped({ max: widthPx - popupWidthPx, min: 0, value: anchorX - popupWidthPx / 2 }),
      y: this._resolveClamped({
        max: heightPx - popupHeightPx,
        min: 0,
        value: this._resolvePopupTopY({ anchorY, heightPx: popupHeightPx }),
      }),
    }
  }

  protected _resolvePopupTopY(params: { anchorY: number; heightPx: number }): number {
    const { anchorY, heightPx } = params
    const { offsetPx } = constant.usageHistory.chart.popup
    const topAboveY = anchorY - offsetPx - heightPx
    if (topAboveY >= 0) {
      return topAboveY
    }

    return anchorY + offsetPx
  }

  protected _resolveTimeMarkStartAts(params: { windowEndAt: number; windowStartAt: number }): number[] {
    const { windowEndAt, windowStartAt } = params
    const boundaries = { endAtMs: windowEndAt, startAtMs: windowStartAt }
    if (this._isTimeMarkDayStep({ windowEndAt, windowStartAt })) {
      return timeOfDayUtil.resolveDayStartsBetween(boundaries)
    }

    return timeOfDayUtil.resolveHourStartsBetween(boundaries)
  }

  protected _resolveTimeX(params: { at: number; box: PlotBox; frameMs: number; windowStartAt: number }): number {
    const { at, box, frameMs, windowStartAt } = params
    if (frameMs === 0) {
      return box.leftPx
    }

    return box.leftPx + ((at - windowStartAt) / frameMs) * (box.rightPx - box.leftPx)
  }

  // The tone of a line follows its angle in the proportions of the desktop chart, so a plot of another height
  // keeps the same colors.
  protected _resolveToneAngleDegrees(params: { from: PlotPoint; to: PlotPoint }): number {
    const { from, to } = params
    const { heightPx, paddingPx } = constant.usageHistory.chart
    const scaleY =
      (this._resolvePlotBottomPx({ heightPx }) - paddingPx) /
      (this._resolvePlotBottomPx({ heightPx: this._heightPx }) - paddingPx)

    return this.resolveLineAngleDegrees({
      from: { x: from.x, y: from.y * scaleY },
      to: { x: to.x, y: to.y * scaleY },
    })
  }

  protected _resolveUsedPercentY(params: { box: PlotBox; usedPercent: number }): number {
    const { box, usedPercent } = params

    return box.bottomPx - (usedPercent / constant.usageHistory.chart.maxUsedPercent) * (box.bottomPx - box.topPx)
  }
}
