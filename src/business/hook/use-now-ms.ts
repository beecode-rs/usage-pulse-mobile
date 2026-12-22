import { useEffect, useState } from 'react'

export const useNowMs = (params: { isActive: boolean; tickIntervalMs: number }): number => {
  const { isActive, tickIntervalMs } = params
  const [nowMs, setNowMs] = useState((): number => {
    return Date.now()
  })

  useEffect(() => {
    if (!isActive) {
      return
    }

    const activationTimeoutId = setTimeout(() => {
      setNowMs(Date.now())
    }, 0)
    const intervalId = setInterval(() => {
      setNowMs(Date.now())
    }, tickIntervalMs)

    return () => {
      clearTimeout(activationTimeoutId)
      clearInterval(intervalId)
    }
  }, [isActive, tickIntervalMs])

  return nowMs
}
