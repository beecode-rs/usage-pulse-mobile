import { type ReactElement, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'

import { UsageActivityStatus } from '@/business/enum/usage-activity-status-enum'
import { useTheme } from '@/business/hook/use-theme'
import { type UsageHistoryTargetModel } from '@/business/model/usage-history-model'
import { type ProviderSnapshot, type UsageWindow } from '@/business/model/usage-model'
import { type ThemePalette } from '@/business/model/theme-model'
import { stateSyncServiceSingleton } from '@/business/service/state-sync-service'
import { usageWindowKindService } from '@/business/service/usage-window-kind-service'
import { UsageStalenessUtil } from '@/business/util/usage-staleness-util'
import { ZaiPeakUtil } from '@/business/util/zai-peak-util'
import { constant } from '@/util/constant'
import { usageMeterUtil } from '@/util/usage-meter-util'
import { UsageRefreshProgressBar } from '@/ui-component/dashboard/usage-refresh-progress-bar'
import { UsageStalePill } from '@/ui-component/dashboard/usage-stale-pill'
import { UsageTrackerMenu } from '@/ui-component/dashboard/usage-tracker-menu'
import { UsageWindowMeter } from '@/ui-component/dashboard/usage-window-meter'
import { UsageWindowToggle } from '@/ui-component/dashboard/usage-window-toggle'
import { ZaiPeakBanner } from '@/ui-component/dashboard/zai-peak-banner'
import { ProviderIcon } from '@/ui-component/provider/provider-icon'

const usageStalenessUtil = new UsageStalenessUtil()
const zaiPeakUtil = new ZaiPeakUtil()

const resolveStatusColor = (params: {
  isAutoRefreshPaused: boolean
  status: UsageActivityStatus
  theme: ThemePalette
}): string => {
  const { isAutoRefreshPaused, status, theme } = params

  if (isAutoRefreshPaused && status === UsageActivityStatus.OK) {
    return theme.muted
  }

  switch (status) {
    case UsageActivityStatus.ERROR: {
      return theme.critical
    }
    case UsageActivityStatus.OK: {
      return theme.good
    }
    case UsageActivityStatus.PENDING: {
      return theme.warning
    }
    default: {
      return theme.muted
    }
  }
}

const resolveStatusMessage = (params: { providerSnapshot: ProviderSnapshot }): string => {
  const { providerSnapshot } = params
  switch (providerSnapshot.status) {
    case UsageActivityStatus.ERROR: {
      return providerSnapshot.errorMessage ?? 'Error'
    }
    case UsageActivityStatus.PENDING: {
      if (providerSnapshot.isAutoRefreshPaused) {
        return 'Auto-refresh is paused. Refresh to load usage.'
      }

      return 'Loading usage…'
    }
    case UsageActivityStatus.UNCONFIGURED: {
      return 'Add an access token to track usage.'
    }
    default: {
      return 'No usage windows returned.'
    }
  }
}

const resolveStatusText = (params: { isAutoRefreshPaused: boolean; status: UsageActivityStatus }): string => {
  const { isAutoRefreshPaused, status } = params

  if (isAutoRefreshPaused && status === UsageActivityStatus.OK) {
    return 'Paused'
  }

  switch (status) {
    case UsageActivityStatus.ERROR: {
      return 'Error'
    }
    case UsageActivityStatus.OK: {
      return 'Live'
    }
    case UsageActivityStatus.PENDING: {
      return 'Loading'
    }
    default: {
      return 'No token'
    }
  }
}

const resolveMessageColor = (params: { status: UsageActivityStatus; theme: ThemePalette }): string => {
  const { status, theme } = params
  if (status === UsageActivityStatus.ERROR) {
    return theme.critical
  }
  return theme.muted
}

const resolveQuotaWindows = (usageWindows: UsageWindow[]): UsageWindow[] => {
  return usageWindows.filter((usageWindow) => {
    return usageMeterUtil.isQuotaWindow({ label: usageWindow.label })
  })
}

const resolveSessionWindows = (usageWindows: UsageWindow[]): UsageWindow[] => {
  return usageWindows.filter((usageWindow) => {
    return !usageMeterUtil.isQuotaWindow({ label: usageWindow.label })
  })
}

const resolveVisibleWindows = (params: {
  isQuotaSelected: boolean
  quotaWindows: UsageWindow[]
  sessionWindows: UsageWindow[]
}): UsageWindow[] => {
  const { isQuotaSelected, quotaWindows, sessionWindows } = params

  if (isQuotaSelected && quotaWindows.length > 0) {
    return quotaWindows
  }

  if (sessionWindows.length > 0) {
    return sessionWindows
  }

  return quotaWindows
}

export const UsageTrackerCard = (props: {
  isActive: boolean
  nowMs: number
  onHistoryPress: (target: UsageHistoryTargetModel) => void
  providerSnapshot: ProviderSnapshot
}): ReactElement => {
  const { isActive, nowMs, onHistoryPress, providerSnapshot } = props
  const [isQuotaSelected, setIsQuotaSelected] = useState(false)
  const theme = useTheme()
  const styles = createStyles({ theme })

  const peakInfo = zaiPeakUtil.resolvePeakInfo({ nowMs, providerId: providerSnapshot.providerId })
  const isAutoRefreshPaused = providerSnapshot.isAutoRefreshPaused ?? false
  const isPeakHour = peakInfo?.isPeakHour ?? false
  const isSnapshotStale =
    !isAutoRefreshPaused &&
    usageStalenessUtil.isSnapshotStale({
      nowMs,
      providerSnapshot,
      refreshIntervalMs: providerSnapshot.refreshIntervalMs,
    })

  const usageWindows = providerSnapshot.usage ?? []
  const hasUsageWindows = providerSnapshot.status === UsageActivityStatus.OK && usageWindows.length > 0
  const quotaWindows = resolveQuotaWindows(usageWindows)
  const sessionWindows = resolveSessionWindows(usageWindows)
  const hasBothPanes = sessionWindows.length > 0 && quotaWindows.length > 0
  const visibleWindows = resolveVisibleWindows({ isQuotaSelected, quotaWindows, sessionWindows })

  const renderWindowMeter = (usageWindow: UsageWindow): ReactElement => {
    const windowKind = usageWindowKindService.resolveKind({ label: usageWindow.label })

    return (
      <UsageWindowMeter
        key={usageWindow.label}
        nowMs={nowMs}
        onHistoryPress={
          windowKind === undefined
            ? undefined
            : () => {
                onHistoryPress({
                  trackerId: providerSnapshot.trackerId,
                  trackerName: providerSnapshot.trackerName,
                  windowKind,
                })
              }
        }
        usageWindow={usageWindow}
      />
    )
  }

  const handleRefreshPress = (): void => {
    void stateSyncServiceSingleton().refreshTracker({ trackerId: providerSnapshot.trackerId })
  }

  const handlePauseResumePress = (): void => {
    void stateSyncServiceSingleton().setTrackerPaused({
      isAutoRefreshPaused: !isAutoRefreshPaused,
      trackerId: providerSnapshot.trackerId,
    })
  }

  const renderBody = (): ReactElement => {
    if (!hasUsageWindows) {
      return (
        <Text style={[styles.message, { color: resolveMessageColor({ status: providerSnapshot.status, theme }) }]}>
          {resolveStatusMessage({ providerSnapshot })}
        </Text>
      )
    }

    return <View style={styles.windows}>{visibleWindows.map(renderWindowMeter)}</View>
  }

  return (
    <View style={styles.cardWrap}>
      <ZaiPeakBanner nowMs={nowMs} providerId={providerSnapshot.providerId} />
      <View style={[styles.card, isPeakHour && styles.cardPeakActive, isSnapshotStale && styles.cardStale]}>
        <View style={styles.cardHeader}>
          <View style={styles.cardHeading}>
            <ProviderIcon providerId={providerSnapshot.providerId} />
            <Text numberOfLines={1} style={styles.title}>
              {providerSnapshot.trackerName}
            </Text>
          </View>
          <View style={styles.cardActions}>
            {hasBothPanes && (
              <UsageWindowToggle
                isQuotaSelected={isQuotaSelected}
                onQuotaSelectedChange={setIsQuotaSelected}
                quotaOptionLabel={quotaWindows[0].label}
                sessionOptionLabel={constant.usageMeter.sessionPaneLabelText}
              />
            )}
            {isSnapshotStale && <UsageStalePill fetchedAt={providerSnapshot.fetchedAt} />}
            <Text
              style={[
                styles.statusText,
                {
                  color: resolveStatusColor({
                    isAutoRefreshPaused,
                    status: providerSnapshot.status,
                    theme,
                  }),
                },
              ]}
            >
              {resolveStatusText({ isAutoRefreshPaused, status: providerSnapshot.status })}
            </Text>
            <UsageTrackerMenu
              isPaused={isAutoRefreshPaused}
              onPauseResumePress={handlePauseResumePress}
              onRefreshPress={handleRefreshPress}
              onTriggerPress={() => {
                void stateSyncServiceSingleton().triggerTracker({ trackerId: providerSnapshot.trackerId })
              }}
            />
          </View>
        </View>
        {providerSnapshot.isTriggering && (
          <Text numberOfLines={1} style={[styles.triggerMessage, { color: theme.accent }]}>
            Sending trigger prompt…
          </Text>
        )}
        {providerSnapshot.triggerErrorMessage !== undefined && (
          <Text numberOfLines={3} style={[styles.triggerMessage, { color: theme.critical }]}>
            {providerSnapshot.triggerErrorMessage}
          </Text>
        )}
        {renderBody()}
        <UsageRefreshProgressBar
          isActive={isActive}
          isAutoRefreshPaused={isAutoRefreshPaused}
          key={providerSnapshot.nextRefreshAt}
          nextRefreshAt={providerSnapshot.nextRefreshAt}
          nowMs={nowMs}
          refreshIntervalMs={providerSnapshot.refreshIntervalMs}
        />
      </View>
    </View>
  )
}

const createStyles = (params: { theme: ThemePalette }) => {
  const { theme } = params
  return StyleSheet.create({
    card: {
      backgroundColor: theme.card,
      borderColor: theme.hairline,
      borderRadius: constant.usageTrackerCard.borderRadiusPx,
      borderWidth: constant.usageTrackerCard.borderWidthPx,
      gap: 12,
      padding: 14,
    },
    cardActions: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: 8,
    },
    cardHeader: {
      alignItems: 'center',
      flexDirection: 'row',
      justifyContent: 'space-between',
    },
    cardHeading: {
      alignItems: 'center',
      flexShrink: 1,
      flexDirection: 'row',
      gap: 8,
    },
    cardPeakActive: {
      borderColor: theme.warningBorder,
    },
    cardStale: {
      borderColor: theme.warning,
    },
    cardWrap: {},
    message: {
      fontSize: 13,
    },
    statusText: {
      fontSize: 12,
      fontWeight: '600',
    },
    title: {
      color: theme.text,
      flexShrink: 1,
      fontSize: 16,
      fontWeight: '600',
    },
    triggerMessage: {
      fontSize: 12,
    },
    windows: {
      gap: 12,
    },
  })
}
