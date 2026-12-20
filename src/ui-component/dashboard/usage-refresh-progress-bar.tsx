import { type ReactElement, useEffect } from 'react'
import { StyleSheet, View } from 'react-native'
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated'

import { useTheme } from '@/business/hook/use-theme'
import { type ThemePalette } from '@/business/model/theme-model'
import { constant } from '@/util/constant'
import { usageMeterUtil } from '@/util/usage-meter-util'

type UsageRefreshProgressBarProps = {
  isAutoRefreshPaused: boolean
  nextRefreshAt?: number
  nowMs: number
  refreshIntervalMs?: number
}

export const UsageRefreshProgressBar = (props: UsageRefreshProgressBarProps): ReactElement | undefined => {
  const { isAutoRefreshPaused, nextRefreshAt, nowMs, refreshIntervalMs } = props
  const theme = useTheme()
  const styles = createStyles({ theme })
  const percent = usageMeterUtil.resolveRefreshBarPercent({
    isAutoRefreshPaused,
    nextRefreshAt,
    nowMs,
    refreshIntervalMs,
  })
  const progress = useSharedValue((percent ?? 0) / 100)

  useEffect(() => {
    if (percent === undefined || nextRefreshAt === undefined) {
      return
    }

    const currentNowMs = Date.now()
    const currentPercent = usageMeterUtil.resolveRefreshBarPercent({
      isAutoRefreshPaused,
      nextRefreshAt,
      nowMs: currentNowMs,
      refreshIntervalMs,
    })
    const remainingMs = nextRefreshAt - currentNowMs

    progress.value = (currentPercent ?? 0) / 100

    if (remainingMs > 0) {
      progress.value = withTiming(1, { duration: remainingMs, easing: Easing.linear })
    }

    return () => {
      cancelAnimation(progress)
    }
  }, [isAutoRefreshPaused, nextRefreshAt, percent, progress, refreshIntervalMs])

  const animatedFillStyle = useAnimatedStyle(() => {
    return { width: `${progress.value * 100}%` }
  })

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
        <Animated.View style={[styles.fill, animatedFillStyle]} />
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
