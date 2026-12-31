import { constant } from '@/util/constant'

type HistorySample = { fetchedAt: number; usedPercent: number }

type PlotBox = { bottomPx: number; leftPx: number; rightPx: number; topPx: number }

type PlotPoint = { x: number; y: number }

export class UsageHistoryChartUtil {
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

  resolvePeakUsedPercent(params: { samples: HistorySample[] }): number {
    const { samples } = params

    return samples.reduce((peak, sample) => {
      return Math.max(peak, sample.usedPercent)
    }, 0)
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
          value: this._resolveSampleX({ box, frameMs, sample, windowStartAt }),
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

  resolvePopupPosition(params: { points: PlotPoint[]; tappedSampleIndex: number | undefined }): PlotPoint | undefined {
    const { points, tappedSampleIndex } = params
    const { heightPx, widthPx } = constant.usageHistory.chart
    const { heightPx: popupHeightPx, widthPx: popupWidthPx } = constant.usageHistory.chart.popup
    const tappedPoint = points[tappedSampleIndex ?? -1]
    if (tappedPoint === undefined) {
      return undefined
    }

    return {
      x: this._resolveClamped({ max: widthPx - popupWidthPx, min: 0, value: tappedPoint.x - popupWidthPx / 2 }),
      y: this._resolveClamped({
        max: heightPx - popupHeightPx,
        min: 0,
        value: this._resolvePopupTopY({ anchorY: tappedPoint.y }),
      }),
    }
  }

  protected _resolveClamped(params: { max: number; min: number; value: number }): number {
    const { max, min, value } = params

    return Math.min(Math.max(value, min), max)
  }

  protected _resolvePlotBox(): PlotBox {
    const { gridLabelGutterPx, heightPx, paddingPx, widthPx } = constant.usageHistory.chart

    return {
      bottomPx: heightPx - paddingPx,
      leftPx: paddingPx + gridLabelGutterPx,
      rightPx: widthPx - paddingPx,
      topPx: paddingPx,
    }
  }

  protected _resolvePopupTopY(params: { anchorY: number }): number {
    const { anchorY } = params
    const { heightPx: popupHeightPx, offsetPx } = constant.usageHistory.chart.popup
    const topAboveY = anchorY - offsetPx - popupHeightPx
    if (topAboveY >= 0) {
      return topAboveY
    }

    return anchorY + offsetPx
  }

  protected _resolveSampleX(params: {
    box: PlotBox
    frameMs: number
    sample: HistorySample
    windowStartAt: number
  }): number {
    const { box, frameMs, sample, windowStartAt } = params
    if (frameMs === 0) {
      return box.leftPx
    }

    return box.leftPx + ((sample.fetchedAt - windowStartAt) / frameMs) * (box.rightPx - box.leftPx)
  }

  protected _resolveUsedPercentY(params: { box: PlotBox; usedPercent: number }): number {
    const { box, usedPercent } = params

    return box.bottomPx - (usedPercent / constant.usageHistory.chart.maxUsedPercent) * (box.bottomPx - box.topPx)
  }
}
