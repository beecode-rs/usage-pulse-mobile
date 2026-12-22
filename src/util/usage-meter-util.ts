import { constant } from '@/util/constant'

export const usageMeterUtil = {
  isQuotaWindow(params: { label: string }): boolean {
    const { label } = params
    return constant.usageMeter.quotaWindowLabels.includes(label)
  },

  resolveResetBarPercent(params: { nowMs: number; resetAt?: number; windowMs: number }): number {
    const { nowMs, resetAt, windowMs } = params

    if (resetAt === undefined) {
      return 0
    }

    const remainingFraction = Math.max(0, resetAt - nowMs) / windowMs

    return Math.min(Math.max(remainingFraction, 0), 1) * 100
  },

  resolveRefreshBarPercent(params: {
    isAutoRefreshPaused?: boolean
    nextRefreshAt?: number
    nowMs: number
    refreshIntervalMs?: number
  }): number | undefined {
    const { isAutoRefreshPaused, nextRefreshAt, nowMs, refreshIntervalMs } = params

    if (
      isAutoRefreshPaused ||
      nextRefreshAt === undefined ||
      refreshIntervalMs === undefined ||
      refreshIntervalMs <= 0
    ) {
      return undefined
    }

    const remainingPercent = usageMeterUtil.resolveResetBarPercent({
      nowMs,
      resetAt: nextRefreshAt,
      windowMs: refreshIntervalMs,
    })

    return 100 - remainingPercent
  },

  resolveRefreshBarTickMs(params: { refreshIntervalMs?: number }): number {
    const { refreshIntervalMs } = params
    const stepMs = ((refreshIntervalMs ?? 0) * constant.usageTrackerCard.refreshProgressBarStepPercent) / 100

    return Math.max(stepMs, constant.usageTrackerCard.refreshProgressBarMinTickMs)
  },
}
