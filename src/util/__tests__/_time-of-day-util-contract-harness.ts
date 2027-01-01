// Contract harness for TimeOfDayUtil.formatHourMinute, TimeOfDayUtil.formatDate,
// TimeOfDayUtil.formatDateHourMinute, TimeOfDayUtil.formatDateRange,
// TimeOfDayUtil.formatDayOfMonth, TimeOfDayUtil.formatHourOfDay,
// TimeOfDayUtil.resolveDayStartsBetween and
// TimeOfDayUtil.resolveHourStartsBetween, mirroring the desktop
// _date-util-contract-harness.ts so both apps print the same chart texts. The
// methods work through the local time zone, so a fixed epoch in the yaml would
// read differently on every machine. The harness builds the timestamps from
// local wall-clock parts (January and December 2026, months without a daylight
// saving change) and calls the real method, so the terms pin the format itself:
// the hour cycle h23 (midnight is 00, never 24), the two digits of every date
// and time part, the bare day of the month and the bare hour of the day that
// label the time marks of the chart, the date shown once when both ends fall on
// the same day, the two lines of a range, and the day and hour starts strictly
// inside a frame, which the harness reads back as "YYYY-MM-DD HH:mm" in local
// time.

import { TimeOfDayUtil } from '@/util/time-of-day-util'

type LocalTime = { day: number; hour: number; minute: number }

const timeOfDayUtil = new TimeOfDayUtil()

const toLocalTimeAtMs = (localTime: LocalTime): number => {
  return new Date(2026, 11, localTime.day, localTime.hour, localTime.minute).getTime()
}

export const timeOfDayUtilContractHarness = {
  formatDateAtLocalTime: (params: { day: number; monthIndex: number }): string => {
    const { day, monthIndex } = params

    return timeOfDayUtil.formatDate({ atMs: new Date(2026, monthIndex, day).getTime() })
  },

  formatDateHourMinuteAtLocalTime: (params: {
    day: number
    hour: number
    minute: number
    monthIndex: number
  }): string => {
    const { day, hour, minute, monthIndex } = params

    return timeOfDayUtil.formatDateHourMinute({ atMs: new Date(2026, monthIndex, day, hour, minute).getTime() })
  },

  formatDateRangeAtLocalTime: (params: { end: LocalTime; start: LocalTime }): string => {
    const { end, start } = params

    return timeOfDayUtil.formatDateRange({ endAtMs: toLocalTimeAtMs(end), startAtMs: toLocalTimeAtMs(start) })
  },

  formatDayOfMonthAtLocalTime: (params: { day: number; monthIndex: number }): string => {
    const { day, monthIndex } = params

    return timeOfDayUtil.formatDayOfMonth({ atMs: new Date(2026, monthIndex, day).getTime() })
  },

  formatHourMinuteAtLocalTime: (params: { hour: number; minute: number }): string => {
    const { hour, minute } = params

    return timeOfDayUtil.formatHourMinute({ atMs: new Date(2026, 0, 15, hour, minute).getTime() })
  },

  formatHourOfDayAtLocalTime: (params: { hour: number }): string => {
    const { hour } = params

    return timeOfDayUtil.formatHourOfDay({ atMs: new Date(2026, 0, 15, hour).getTime() })
  },

  resolveDayStartsAtLocalTime: (params: { end: LocalTime; start: LocalTime }): string[] => {
    const { end, start } = params

    return timeOfDayUtil
      .resolveDayStartsBetween({ endAtMs: toLocalTimeAtMs(end), startAtMs: toLocalTimeAtMs(start) })
      .map((dayStartAtMs) => {
        return timeOfDayUtil.formatDateHourMinute({ atMs: dayStartAtMs })
      })
  },

  resolveHourStartsAtLocalTime: (params: { end: LocalTime; start: LocalTime }): string[] => {
    const { end, start } = params

    return timeOfDayUtil
      .resolveHourStartsBetween({ endAtMs: toLocalTimeAtMs(end), startAtMs: toLocalTimeAtMs(start) })
      .map((hourStartAtMs) => {
        return timeOfDayUtil.formatDateHourMinute({ atMs: hourStartAtMs })
      })
  },
}
