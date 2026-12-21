import { type ReactElement, useEffect } from 'react'
import { Pressable, StyleSheet } from 'react-native'
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated'

import { useTheme } from '@/business/hook/use-theme'
import { type ThemePalette } from '@/business/model/theme-model'
import { constant } from '@/util/constant'
import { RetryIcon } from '@/ui-component/icon/retry-icon'

const resolveIconColor = (params: { isRefreshing: boolean; theme: ThemePalette }): string => {
  const { isRefreshing, theme } = params

  if (isRefreshing) {
    return theme.accent
  }

  return theme.muted
}

export const SessionRefreshButton = (props: {
  isRefreshing: boolean
  label: string
  onPress: () => void
}): ReactElement => {
  const { isRefreshing, label, onPress } = props
  const theme = useTheme()
  const isReducedMotion = useReducedMotion()
  const rotation = useSharedValue(0)

  useEffect(() => {
    if (!isRefreshing || isReducedMotion) {
      cancelAnimation(rotation)
      rotation.value = 0

      return
    }

    rotation.value = withRepeat(
      withTiming(constant.sessionRefresh.spinDegrees, {
        duration: constant.sessionRefresh.spinDurationMs,
        easing: Easing.linear,
      }),
      -1,
    )

    return () => {
      cancelAnimation(rotation)
    }
  }, [isRefreshing, isReducedMotion, rotation])

  const animatedIconStyle = useAnimatedStyle(() => {
    return { transform: [{ rotate: `${rotation.value}deg` }] }
  })

  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ busy: isRefreshing, disabled: isRefreshing }}
      disabled={isRefreshing}
      hitSlop={8}
      onPress={onPress}
      style={styles.button}
    >
      <Animated.View style={animatedIconStyle}>
        <RetryIcon color={resolveIconColor({ isRefreshing, theme })} />
      </Animated.View>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    flexShrink: 0,
    justifyContent: 'center',
    padding: 4,
  },
})
