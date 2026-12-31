export const timeOfDayUtil = {
  formatDateTime: (params: { atMs: number }): string => {
    const { atMs } = params
    const date = new Date(atMs)
    const datePart = [
      String(date.getFullYear()),
      String(date.getMonth() + 1).padStart(2, '0'),
      String(date.getDate()).padStart(2, '0'),
    ].join('-')
    const timePart = [timeOfDayUtil.formatHourMinute({ atMs }), String(date.getSeconds()).padStart(2, '0')].join(':')

    return `${datePart} ${timePart}`
  },

  formatHourMinute: (params: { atMs: number }): string => {
    const { atMs } = params
    const date = new Date(atMs)

    return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
  },
}
