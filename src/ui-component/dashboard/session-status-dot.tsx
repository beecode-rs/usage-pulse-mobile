import { type ReactElement, useEffect } from 'react'
import { StyleSheet } from 'react-native'
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated'

import { type SessionStatusMapper } from '@/business/enum/session-status-mapper-enum'
import { useTheme } from '@/business/hook/use-theme'
import { constant } from '@/util/constant'
import { sessionPresentationUtil } from '@/util/session-presentation-util'

const isPulseAnimationActive = (params: {
  isActive: boolean
  isPulsing?: boolean
  isReducedMotion: boolean
}): boolean => {
  const { isActive, isPulsing, isReducedMotion } = params

  if (!isActive || !isPulsing) {
    return false
  }

  if (isReducedMotion) {
    return false
  }

  return true
}

export const SessionStatusDot = (props: {
  isActive: boolean
  isFinished?: boolean
  isPulsing?: boolean
  isTopAligned?: boolean
  status: SessionStatusMapper
}): ReactElement => {
  const { isActive, isFinished, isPulsing, isTopAligned, status } = props
  const theme = useTheme()
  const isReducedMotion = useReducedMotion()
  const opacity = useSharedValue(1)
  const isAnimationActive = isPulseAnimationActive({ isActive, isPulsing, isReducedMotion })

  useEffect(() => {
    if (!isAnimationActive) {
      cancelAnimation(opacity)
      opacity.value = 1
      return
    }

    const halfDurationMs = constant.sessionPulse.busyDotDurationMs / 2
    const easing = Easing.inOut(Easing.ease)
    opacity.value = withRepeat(
      withSequence(
        withTiming(constant.sessionPulse.busyDotMinOpacity, { duration: halfDurationMs, easing }),
        withTiming(1, { duration: halfDurationMs, easing }),
      ),
      -1,
    )

    return () => {
      cancelAnimation(opacity)
    }
  }, [isAnimationActive, opacity])

  const animatedStyle = useAnimatedStyle(() => {
    return { opacity: opacity.value }
  })

  return (
    <Animated.View
      style={[
        styles.dot,
        isTopAligned && styles.dotTopAligned,
        { backgroundColor: sessionPresentationUtil.resolveStatusColor({ isFinished, status, theme }) },
        animatedStyle,
      ]}
    />
  )
}

const styles = StyleSheet.create({
  dot: {
    borderRadius: 4,
    flexShrink: 0,
    height: 7,
    width: 7,
  },
  dotTopAligned: {
    marginTop: 5,
  },
})
