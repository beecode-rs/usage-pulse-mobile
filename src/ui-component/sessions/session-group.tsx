import { type ReactElement } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'

import { SessionStatusMapper } from '@/business/enum/session-status-mapper-enum'
import { useTheme } from '@/business/hook/use-theme'
import { type ThemePalette } from '@/business/model/theme-model'
import { SessionStatusDot } from '@/ui-component/dashboard/session-status-dot'
import { ChevronDownIcon } from '@/ui-component/icon/chevron-down-icon'
import { ServerIcon } from '@/ui-component/icon/server-icon'
import { constant } from '@/util/constant'
import { sessionPresentationUtil } from '@/util/session-presentation-util'

export const SessionsSessionGroup = (props: {
  children?: ReactElement
  hostLabel?: string
  isActive: boolean
  isExpanded: boolean
  onToggle: () => void
  path?: string
  status: SessionStatusMapper
  summaryLabel: string
  title: string
}): ReactElement => {
  const { children, hostLabel, isActive, isExpanded, onToggle, path, status, summaryLabel, title } = props
  const theme = useTheme()
  const styles = createStyles({ theme })
  const accessibilityLabel = [title, hostLabel, summaryLabel]
    .filter((part) => {
      return part !== undefined
    })
    .join(', ')

  return (
    <View style={styles.group}>
      <Pressable
        accessibilityLabel={accessibilityLabel}
        accessibilityRole="button"
        accessibilityState={{ expanded: isExpanded }}
        onPress={onToggle}
        style={({ pressed }) => {
          return [
            styles.toggle,
            { borderLeftColor: sessionPresentationUtil.resolveStatusColor({ status, theme }) },
            pressed && styles.togglePressed,
          ]
        }}
      >
        <View style={isExpanded && styles.chevronExpanded}>
          <ChevronDownIcon color={theme.muted} size={constant.icon.subagentToggleSizePx} />
        </View>
        <View style={styles.heading}>
          <View style={styles.titleRow}>
            <SessionStatusDot isActive={isActive} isPulsing={status === SessionStatusMapper.BUSY} status={status} />
            <Text numberOfLines={1} style={styles.title}>
              {title}
            </Text>
            {hostLabel !== undefined && (
              <View style={styles.hostChip}>
                <ServerIcon color={theme.muted} size={12} />
                <Text numberOfLines={1} style={styles.hostText}>
                  {hostLabel}
                </Text>
              </View>
            )}
          </View>
          {path !== undefined && (
            <Text ellipsizeMode="middle" numberOfLines={1} style={styles.path}>
              {path}
            </Text>
          )}
          <Text style={styles.summary}>{summaryLabel}</Text>
        </View>
      </Pressable>
      {children !== undefined && <View style={styles.body}>{children}</View>}
    </View>
  )
}

const createStyles = (params: { theme: ThemePalette }) => {
  const { theme } = params
  return StyleSheet.create({
    body: {
      paddingLeft: 10,
    },
    chevronExpanded: {
      transform: [{ rotate: '180deg' }],
    },
    group: {
      gap: 12,
    },
    heading: {
      flex: 1,
      gap: 3,
    },
    hostChip: {
      alignItems: 'center',
      backgroundColor: theme.track,
      borderRadius: 999,
      flexDirection: 'row',
      flexShrink: 1,
      gap: 4,
      paddingHorizontal: 8,
      paddingVertical: 2,
    },
    hostText: {
      color: theme.muted,
      flexShrink: 1,
      fontSize: 11,
    },
    path: {
      color: theme.muted,
      fontSize: 11,
    },
    summary: {
      color: theme.muted,
      fontSize: 12,
    },
    title: {
      color: theme.text,
      flexShrink: 1,
      fontSize: 13,
      fontWeight: '600',
    },
    titleRow: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: 8,
    },
    toggle: {
      alignItems: 'center',
      borderColor: theme.hairline,
      borderLeftWidth: constant.sessionCard.borderLeftWidthPx,
      borderRadius: 8,
      borderWidth: 1,
      flexDirection: 'row',
      gap: 10,
      paddingHorizontal: 10,
      paddingVertical: 8,
    },
    togglePressed: {
      opacity: 0.75,
    },
  })
}
