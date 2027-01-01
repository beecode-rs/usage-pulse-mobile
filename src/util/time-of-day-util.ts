export class TimeOfDayUtil {
  formatDate(params: { atMs: number }): string {
    const { atMs } = params
    const date = new Date(atMs)

    return [
      String(date.getFullYear()),
      String(date.getMonth() + 1).padStart(2, '0'),
      String(date.getDate()).padStart(2, '0'),
    ].join('-')
  }

  formatDateHourMinute(params: { atMs: number }): string {
    const { atMs } = params

    return `${this.formatDate({ atMs })} ${this.formatHourMinute({ atMs })}`
  }

  formatDateRange(params: { endAtMs: number; startAtMs: number }): string {
    const { endAtMs, startAtMs } = params
    const startDateText = this.formatDate({ atMs: startAtMs })

    if (startDateText === this.formatDate({ atMs: endAtMs })) {
      return [
        startDateText,
        `${this.formatHourMinute({ atMs: startAtMs })} - ${this.formatHourMinute({ atMs: endAtMs })}`,
      ].join('\n')
    }

    return [this.formatDateHourMinute({ atMs: startAtMs }), this.formatDateHourMinute({ atMs: endAtMs })].join('\n')
  }

  formatDayOfMonth(params: { atMs: number }): string {
    const { atMs } = params

    return String(new Date(atMs).getDate())
  }

  formatHourMinute(params: { atMs: number }): string {
    const { atMs } = params
    const date = new Date(atMs)

    return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
  }

  formatHourOfDay(params: { atMs: number }): string {
    const { atMs } = params

    return String(new Date(atMs).getHours())
  }

  resolveDayStartsBetween(params: { endAtMs: number; startAtMs: number }): number[] {
    const { endAtMs, startAtMs } = params

    return this._resolveUnitStartsBetween({
      advance: (date) => {
        date.setDate(date.getDate() + 1)
      },
      align: (date) => {
        date.setHours(0, 0, 0, 0)
      },
      endAtMs,
      startAtMs,
    })
  }

  resolveHourStartsBetween(params: { endAtMs: number; startAtMs: number }): number[] {
    const { endAtMs, startAtMs } = params

    return this._resolveUnitStartsBetween({
      advance: (date) => {
        date.setTime(date.getTime() + 3_600_000)
      },
      align: (date) => {
        date.setMinutes(0, 0, 0)
      },
      endAtMs,
      startAtMs,
    })
  }

  protected _resolveUnitStartsBetween(params: {
    advance: (date: Date) => void
    align: (date: Date) => void
    endAtMs: number
    startAtMs: number
  }): number[] {
    const { advance, align, endAtMs, startAtMs } = params
    const cursor = new Date(startAtMs)
    align(cursor)
    advance(cursor)

    const unitStartAts: number[] = []
    while (cursor.getTime() < endAtMs) {
      unitStartAts.push(cursor.getTime())
      advance(cursor)
    }

    return unitStartAts
  }
}
