import { type ReactElement, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { useTheme } from '@/business/hook/use-theme'
import { useUsageHistory } from '@/business/hook/use-usage-history'
import { type UsageHistoryTargetModel } from '@/business/model/usage-history-model'
import { type ThemePalette } from '@/business/model/theme-model'
import { usageWindowKindService } from '@/business/service/usage-window-kind-service'
import { HistoryChart } from '@/ui-component/history/chart'
import { TimeOfDayUtil } from '@/util/time-of-day-util'
import { usageHistoryViewUtil } from '@/util/usage-history-view-util'

const timeOfDayUtil = new TimeOfDayUtil()

export const HistoryScreen = (props: { onBackPress: () => void; target: UsageHistoryTargetModel }): ReactElement => {
  const { onBackPress, target } = props
  const theme = useTheme()
  const insets = useSafeAreaInsets()
  const styles = createStyles({ theme })
  const [groupIndex, setGroupIndex] = useState(0)
  const { detail, errorMessage, isLoading } = useUsageHistory({ groupIndex, target })
  const windowLabel = usageWindowKindService.resolveLabel({ windowKind: target.windowKind })
  const body = usageHistoryViewUtil.resolveBody({ detail, errorMessage, groupIndex, isLoading })

  const renderHeader = (): ReactElement => {
    return (
      <View style={styles.header}>
        <Pressable accessibilityRole="button" hitSlop={8} onPress={onBackPress} style={styles.backButton}>
          <Text style={styles.backButtonText}>Back</Text>
        </Pressable>
        <Text numberOfLines={1} style={styles.title}>
          {target.trackerName} {windowLabel}
        </Text>
      </View>
    )
  }

  const renderNavButton = (params: { disabled: boolean; label: string; onPress: () => void }): ReactElement => {
    const { disabled, label, onPress } = params

    return (
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={onPress}
        style={[styles.navButton, disabled && styles.navButtonDisabled]}
      >
        <Text style={styles.navButtonText}>{label}</Text>
      </Pressable>
    )
  }

  const renderChartBody = (): ReactElement => {
    const frameText = timeOfDayUtil.formatDateRange({ endAtMs: body.frameEndAt, startAtMs: body.frameStartAt })

    return (
      <View style={styles.body}>
        <View style={styles.nav}>
          {renderNavButton({
            disabled: body.isOlderDisabled,
            label: 'Older',
            onPress: () => {
              setGroupIndex(groupIndex + 1)
            },
          })}
          <Text style={styles.navLabel}>{body.groupLabel}</Text>
          {renderNavButton({
            disabled: body.isNewerDisabled,
            label: 'Newer',
            onPress: () => {
              setGroupIndex(groupIndex - 1)
            },
          })}
        </View>
        <HistoryChart samples={detail?.samples ?? []} windowEndAt={body.frameEndAt} windowStartAt={body.frameStartAt} />
        <Text style={styles.frame}>{frameText}</Text>
        <Text style={styles.stats}>{body.statsText}</Text>
      </View>
    )
  }

  const renderBody = (): ReactElement => {
    switch (body.bodyKind) {
      case 'chart': {
        return renderChartBody()
      }
      case 'empty':
      case 'loading': {
        return <Text style={styles.message}>{body.messageText}</Text>
      }
      case 'error': {
        return <Text style={styles.errorMessage}>{body.messageText}</Text>
      }
      default: {
        throw new Error(`unsupported body kind [bodyKind: ${String(body.bodyKind)}]`)
      }
    }
  }

  return (
    <View style={[styles.screen, { paddingBottom: insets.bottom + 16, paddingTop: insets.top + 16 }]}>
      {renderHeader()}
      {renderBody()}
    </View>
  )
}

const createStyles = (params: { theme: ThemePalette }) => {
  const { theme } = params
  return StyleSheet.create({
    backButton: {
      padding: 4,
    },
    backButtonText: {
      color: theme.accent,
      fontSize: 14,
      fontWeight: '600',
    },
    body: {
      flex: 1,
      gap: 12,
    },
    errorMessage: {
      color: theme.critical,
      fontSize: 13,
    },
    frame: {
      color: theme.muted,
      fontSize: 12,
    },
    header: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: 12,
    },
    message: {
      color: theme.muted,
      fontSize: 13,
    },
    nav: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: 12,
    },
    navButton: {
      backgroundColor: theme.subtleTint,
      borderRadius: 6,
      paddingHorizontal: 12,
      paddingVertical: 6,
    },
    navButtonDisabled: {
      opacity: 0.4,
    },
    navButtonText: {
      color: theme.text,
      fontSize: 13,
      fontWeight: '600',
    },
    navLabel: {
      color: theme.muted,
      fontSize: 13,
    },
    screen: {
      flex: 1,
      gap: 16,
      paddingHorizontal: 16,
    },
    stats: {
      color: theme.text,
      fontSize: 13,
    },
    title: {
      color: theme.text,
      flex: 1,
      fontSize: 16,
      fontWeight: '600',
    },
  })
}
