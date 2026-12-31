import { timeOfDayUtil } from '@/util/time-of-day-util'

type LocalInstant = {
  day: number
  hour: number
  minute: number
  month: number
  second: number
  year: number
}

const resolveAtMs = (params: { at: LocalInstant }): number => {
  const { at } = params

  return new Date(at.year, at.month - 1, at.day, at.hour, at.minute, at.second).getTime()
}

export const timeOfDayUtilContractHarness = {
  formatDateTime: (params: { at: LocalInstant }): string => {
    const { at } = params

    return timeOfDayUtil.formatDateTime({ atMs: resolveAtMs({ at }) })
  },

  formatHourMinute: (params: { at: LocalInstant }): string => {
    const { at } = params

    return timeOfDayUtil.formatHourMinute({ atMs: resolveAtMs({ at }) })
  },
}
