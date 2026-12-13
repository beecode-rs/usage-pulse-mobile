import { type ReactElement, useEffect } from 'react'
import { Pressable, StyleSheet, View, type ViewStyle } from 'react-native'
import Animated, {
  type AnimatedStyle,
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated'

import { useTheme } from '@/business/hook/use-theme'
import { type SessionInfo } from '@/business/model/session-model'
import { type ThemePalette } from '@/business/model/theme-model'
import { constant } from '@/util/constant'
import { sessionPresentationUtil } from '@/util/session-presentation-util'

const resolveTargetPaddingBottom = (params: { isExpanded: boolean; subagentCount: number }): number => {
  const { isExpanded, subagentCount } = params

  if (isExpanded || subagentCount === 0) {
    return 0
  }

  if (subagentCount === 1) {
    return constant.sessionStack.depthOnePaddingPx
  }

  return constant.sessionStack.depthTwoPaddingPx
}

const resolveTargetLayerProgress = (params: { hasSubagents: boolean; isExpanded: boolean }): number => {
  const { hasSubagents, isExpanded } = params

  if (!hasSubagents || isExpanded) {
    return 0
  }

  return 1
}

const resolveLayerOneBottom = (params: { hasSecondLayer: boolean }): number => {
  const { hasSecondLayer } = params

  if (hasSecondLayer) {
    return constant.sessionStack.depthOnePaddingPx
  }

  return 0
}

const resolveLayerPointerEvents = (params: { isExpanded: boolean }): 'auto' | 'none' => {
  const { isExpanded } = params

  if (isExpanded) {
    return 'none'
  }

  return 'auto'
}

const renderStackLayer = (params: {
  animatedLayerStyle: AnimatedStyle<ViewStyle>
  borderLeftColor: string
  bottomOffsetPx: number
  isExpanded: boolean
  layerStyle: ReturnType<typeof createStyles>['layerOne'] | ReturnType<typeof createStyles>['layerTwo']
  onToggle: () => void
  pointerEvents: 'auto' | 'none'
  styles: ReturnType<typeof createStyles>
}): ReactElement => {
  const {
    animatedLayerStyle,
    borderLeftColor,
    bottomOffsetPx,
    isExpanded,
    layerStyle,
    onToggle,
    pointerEvents,
    styles,
  } = params

  return (
    <Animated.View
      accessible={false}
      aria-hidden={true}
      importantForAccessibility="no-hide-descendants"
      pointerEvents={pointerEvents}
      style={[styles.layer, layerStyle, { borderLeftColor, bottom: bottomOffsetPx }, animatedLayerStyle]}
    >
      <Pressable
        accessible={false}
        disabled={isExpanded}
        focusable={false}
        importantForAccessibility="no-hide-descendants"
        onPress={onToggle}
        style={styles.layerPressable}
        tabIndex={-1}
      />
    </Animated.View>
  )
}

export const SessionStack = (props: {
  children: ReactElement
  isExpanded: boolean
  onToggle: () => void
  session: SessionInfo
}): ReactElement => {
  const { children, isExpanded, onToggle, session } = props
  const theme = useTheme()
  const styles = createStyles({ theme })
  const isReducedMotion = useReducedMotion()
  const subagents = session.subagents ?? []
  const hasSubagents = subagents.length > 0
  const hasSecondLayer = subagents.length >= 2
  const targetPaddingBottom = resolveTargetPaddingBottom({ isExpanded, subagentCount: subagents.length })
  const targetLayerProgress = resolveTargetLayerProgress({ hasSubagents, isExpanded })
  const paddingBottom = useSharedValue(targetPaddingBottom)
  const layerProgress = useSharedValue(targetLayerProgress)

  useEffect(() => {
    if (isReducedMotion) {
      cancelAnimation(paddingBottom)
      cancelAnimation(layerProgress)
      paddingBottom.value = targetPaddingBottom
      layerProgress.value = targetLayerProgress
      return
    }

    const timingConfig = {
      duration: constant.sessionStack.transitionDurationMs,
      easing: Easing.inOut(Easing.ease),
    }
    paddingBottom.value = withTiming(targetPaddingBottom, timingConfig)
    layerProgress.value = withTiming(targetLayerProgress, timingConfig)

    return () => {
      cancelAnimation(paddingBottom)
      cancelAnimation(layerProgress)
    }
  }, [isReducedMotion, layerProgress, paddingBottom, targetLayerProgress, targetPaddingBottom])

  const animatedStackStyle = useAnimatedStyle(() => {
    return { paddingBottom: paddingBottom.value }
  })

  const animatedLayerStyle = useAnimatedStyle(() => {
    return {
      opacity: layerProgress.value,
      transform: [{ translateY: (1 - layerProgress.value) * constant.sessionStack.collapsedLayerOffsetPx }],
    }
  })

  const subagentsStatus = sessionPresentationUtil.resolveSubagentsStatus({ subagents })
  const layerBorderColor = sessionPresentationUtil.resolveStatusColor({ status: subagentsStatus, theme })
  const layerPointerEvents = resolveLayerPointerEvents({ isExpanded })

  return (
    <Animated.View style={[styles.stack, animatedStackStyle]}>
      {hasSecondLayer &&
        renderStackLayer({
          animatedLayerStyle,
          borderLeftColor: layerBorderColor,
          bottomOffsetPx: 0,
          isExpanded,
          layerStyle: styles.layerTwo,
          onToggle,
          pointerEvents: layerPointerEvents,
          styles,
        })}
      {hasSubagents &&
        renderStackLayer({
          animatedLayerStyle,
          borderLeftColor: layerBorderColor,
          bottomOffsetPx: resolveLayerOneBottom({ hasSecondLayer }),
          isExpanded,
          layerStyle: styles.layerOne,
          onToggle,
          pointerEvents: layerPointerEvents,
          styles,
        })}
      <View style={styles.cardSlot}>{children}</View>
    </Animated.View>
  )
}

const createStyles = (params: { theme: ThemePalette }) => {
  const { theme } = params
  return StyleSheet.create({
    cardSlot: {
      position: 'relative',
      zIndex: 2,
    },
    layer: {
      backgroundColor: theme.card,
      borderColor: theme.hairline,
      borderLeftWidth: 3,
      borderRadius: 12,
      borderWidth: 1,
      height: constant.sessionStack.layerHeightPx,
      position: 'absolute',
    },
    layerOne: {
      left: constant.sessionStack.layerOneInsetPx,
      right: constant.sessionStack.layerOneInsetPx,
      zIndex: 1,
    },
    layerPressable: {
      flex: 1,
    },
    layerTwo: {
      left: constant.sessionStack.layerTwoInsetPx,
      right: constant.sessionStack.layerTwoInsetPx,
      zIndex: 0,
    },
    stack: {
      position: 'relative',
    },
  })
}
