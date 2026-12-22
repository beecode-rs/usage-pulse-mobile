import { type ReactElement, useEffect } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated'

import { SessionStatusMapper } from '@/business/enum/session-status-mapper-enum'
import { useTheme } from '@/business/hook/use-theme'
import { type SessionSubagentInfo } from '@/business/model/session-model'
import { type ThemePalette } from '@/business/model/theme-model'
import { SessionStatusDot } from '@/ui-component/dashboard/session-status-dot'
import { ChevronDownIcon } from '@/ui-component/icon/chevron-down-icon'
import { LayersIcon } from '@/ui-component/icon/layers-icon'
import { constant } from '@/util/constant'
import { sessionPresentationUtil } from '@/util/session-presentation-util'

const resolveTargetChevronDegrees = (params: { isExpanded: boolean }): number => {
  const { isExpanded } = params

  if (isExpanded) {
    return 180
  }

  return 0
}

const renderSubagentRow = (params: {
  isActive: boolean
  nowMs: number
  styles: ReturnType<typeof createStyles>
  subagent: SessionSubagentInfo
}): ReactElement => {
  const { isActive, nowMs, styles, subagent } = params
  const title = sessionPresentationUtil.resolveSubagentTitle({ subagent })
  const isAgentChipVisible = subagent.name.trim() !== '' && subagent.agent.trim() !== ''

  return (
    <View key={subagent.sessionId} style={styles.subagentRow}>
      <View style={styles.subagentHeading}>
        <SessionStatusDot isActive={isActive} isTopAligned status={subagent.status} />
        {subagent.status === SessionStatusMapper.WAITING && (
          <View style={styles.waitingPill}>
            <Text style={styles.waitingPillText}>Waiting</Text>
          </View>
        )}
        <Text style={styles.subagentTitle}>{title}</Text>
      </View>
      <View style={styles.subagentMeta}>
        {isAgentChipVisible && (
          <View style={styles.chip}>
            <Text numberOfLines={1} style={styles.chipText}>
              {subagent.agent}
            </Text>
          </View>
        )}
        {subagent.model !== '' && (
          <View style={styles.chip}>
            <Text numberOfLines={1} style={styles.chipText}>
              {sessionPresentationUtil.resolveModelLabel({ model: subagent.model })}
            </Text>
          </View>
        )}
        <Text style={styles.uptime}>
          {sessionPresentationUtil.resolveUptimeLabel({ nowMs, startedAt: subagent.startedAt })}
        </Text>
      </View>
    </View>
  )
}

export const SessionSubagentsSection = (props: {
  isActive: boolean
  isExpanded: boolean
  nowMs: number
  onToggle: () => void
  ownStatus?: SessionStatusMapper
  subagents: SessionSubagentInfo[]
}): ReactElement => {
  const { isActive, isExpanded, nowMs, onToggle, ownStatus, subagents } = props
  const theme = useTheme()
  const styles = createStyles({ theme })
  const isReducedMotion = useReducedMotion()
  const subagentsStatus = sessionPresentationUtil.resolveSubagentsStatus({ subagents })
  const isWaiting = subagentsStatus === SessionStatusMapper.WAITING
  const countLabel = sessionPresentationUtil.resolveSubagentCountLabel({ subagents })
  const targetChevronDegrees = resolveTargetChevronDegrees({ isExpanded })
  const chevronDegrees = useSharedValue(targetChevronDegrees)

  useEffect(() => {
    if (isReducedMotion) {
      cancelAnimation(chevronDegrees)
      chevronDegrees.value = targetChevronDegrees
      return
    }

    chevronDegrees.value = withTiming(targetChevronDegrees, {
      duration: constant.sessionStack.transitionDurationMs,
      easing: Easing.inOut(Easing.ease),
    })

    return () => {
      cancelAnimation(chevronDegrees)
    }
  }, [chevronDegrees, isReducedMotion, targetChevronDegrees])

  const animatedChevronStyle = useAnimatedStyle(() => {
    return { transform: [{ rotate: `${chevronDegrees.value}deg` }] }
  })

  return (
    <View style={styles.container}>
      <Pressable
        accessibilityLabel={countLabel}
        accessibilityRole="button"
        accessibilityState={{ expanded: isExpanded }}
        onPress={onToggle}
        style={({ pressed }) => {
          return [styles.toggle, isWaiting && styles.toggleWaiting, pressed && styles.togglePressed]
        }}
      >
        <LayersIcon color={theme.muted} size={constant.icon.subagentToggleSizePx} />
        <SessionStatusDot
          isActive={isActive}
          isPulsing={subagentsStatus === SessionStatusMapper.BUSY}
          status={subagentsStatus}
        />
        <Text numberOfLines={1} style={styles.countText}>
          {countLabel}
        </Text>
        <Animated.View style={[styles.chevronWrap, animatedChevronStyle]}>
          <ChevronDownIcon color={theme.muted} size={constant.icon.subagentToggleSizePx} />
        </Animated.View>
      </Pressable>
      {isExpanded && (
        <View style={styles.list}>
          {ownStatus === SessionStatusMapper.IDLE && (
            <Text style={styles.note}>Main session idle, waiting on subagents</Text>
          )}
          <View style={styles.subagentList}>
            {subagents.map((subagent) => {
              return renderSubagentRow({ isActive, nowMs, styles, subagent })
            })}
          </View>
        </View>
      )}
    </View>
  )
}

const createStyles = (params: { theme: ThemePalette }) => {
  const { theme } = params
  return StyleSheet.create({
    chevronWrap: {
      alignItems: 'center',
      flexShrink: 0,
      justifyContent: 'center',
    },
    chip: {
      backgroundColor: theme.track,
      borderRadius: 999,
      maxWidth: '100%',
      paddingHorizontal: 8,
      paddingVertical: 2,
    },
    chipText: {
      color: theme.muted,
      fontSize: 11,
    },
    container: {
      gap: 8,
    },
    countText: {
      color: theme.text,
      flex: 1,
      fontSize: 12,
      fontWeight: '500',
    },
    list: {
      backgroundColor: theme.subtleTint,
      borderColor: theme.hairline,
      borderRadius: 8,
      borderWidth: 1,
      gap: 8,
      padding: 10,
    },
    note: {
      color: theme.muted,
      fontSize: 11,
    },
    subagentHeading: {
      alignItems: 'flex-start',
      flexDirection: 'row',
      gap: 6,
    },
    subagentList: {
      gap: 10,
    },
    subagentMeta: {
      alignItems: 'center',
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 6,
    },
    subagentRow: {
      gap: 4,
    },
    subagentTitle: {
      color: theme.text,
      flex: 1,
      flexShrink: 1,
      fontSize: 12,
      lineHeight: 17,
    },
    toggle: {
      alignItems: 'center',
      borderColor: theme.hairline,
      borderRadius: 8,
      borderWidth: 1,
      flexDirection: 'row',
      gap: 8,
      paddingHorizontal: 10,
      paddingVertical: 8,
    },
    togglePressed: {
      opacity: 0.75,
    },
    toggleWaiting: {
      backgroundColor: theme.sessionWaitingTint,
      borderColor: theme.sessionWaitingBorder,
    },
    uptime: {
      color: theme.muted,
      fontSize: 11,
    },
    waitingPill: {
      backgroundColor: theme.sessionWaitingPillTint,
      borderRadius: 999,
      flexShrink: 0,
      paddingHorizontal: 6,
      paddingVertical: 1,
    },
    waitingPillText: {
      color: theme.sessionWaiting,
      fontSize: 10,
      fontWeight: '600',
      lineHeight: 14,
    },
  })
}
