import { type ReactElement, useState } from 'react'
import { StyleSheet, View } from 'react-native'

import { useNowMs } from '@/business/hook/use-now-ms'
import { useTheme } from '@/business/hook/use-theme'
import { type ThemePalette } from '@/business/model/theme-model'
import { constant } from '@/util/constant'
import { usageMeterUtil } from '@/util/usage-meter-util'

type UsageRefreshProgressBarProps = {
  isActive: boolean
  isAutoRefreshPaused: boolean
  nextRefreshAt?: number
  nowMs: number
  refreshIntervalMs?: number
}

export const UsageRefreshProgressBar = (props: UsageRefreshProgressBarProps): ReactElement | undefined => {
  const { isActive, isAutoRefreshPaused, nextRefreshAt, nowMs, refreshIntervalMs } = props
  const theme = useTheme()
  const styles = createStyles({ theme })
  const [elapsedRefreshAt, setElapsedRefreshAt] = useState<number>()
  const isShown =
    usageMeterUtil.resolveRefreshBarPercent({ isAutoRefreshPaused, nextRefreshAt, nowMs, refreshIntervalMs }) !==
    undefined
  const barNowMs = useNowMs({
    isActive: isActive && isShown && elapsedRefreshAt !== nextRefreshAt,
    tickIntervalMs: usageMeterUtil.resolveRefreshBarTickMs({ refreshIntervalMs }),
  })
  const effectiveNowMs = Math.max(nowMs, barNowMs)
  const percent = usageMeterUtil.resolveRefreshBarPercent({
    isAutoRefreshPaused,
    nextRefreshAt,
    nowMs: effectiveNowMs,
    refreshIntervalMs,
  })

  if (nextRefreshAt !== undefined && elapsedRefreshAt !== nextRefreshAt && effectiveNowMs >= nextRefreshAt) {
    setElapsedRefreshAt(nextRefreshAt)
  }

  if (percent === undefined) {
    return undefined
  }

  return (
    <View pointerEvents="none" style={styles.frame}>
      <View
        accessibilityLabel="Time until next auto-refresh"
        accessibilityRole="progressbar"
        accessibilityValue={{ max: 100, now: Math.round(percent) }}
        style={styles.track}
      >
        <View style={[styles.fill, { width: `${percent}%` }]} />
      </View>
    </View>
  )
}

const createStyles = (params: { theme: ThemePalette }) => {
  const { theme } = params
  return StyleSheet.create({
    fill: {
      backgroundColor: theme.accent,
      height: '100%',
    },
    frame: {
      bottom: -constant.usageTrackerCard.borderWidthPx,
      borderRadius: constant.usageTrackerCard.borderRadiusPx,
      left: -constant.usageTrackerCard.borderWidthPx,
      overflow: 'hidden',
      position: 'absolute',
      right: -constant.usageTrackerCard.borderWidthPx,
      top: -constant.usageTrackerCard.borderWidthPx,
    },
    track: {
      bottom: 0,
      height: constant.usageTrackerCard.refreshProgressBarHeightPx,
      left: 0,
      position: 'absolute',
      right: 0,
    },
  })
}
