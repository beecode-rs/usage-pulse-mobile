import { useIsFocused, useRouter } from 'expo-router'
import { type ReactElement, useState } from 'react'
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { SessionStatusMapper } from '@/business/enum/session-status-mapper-enum'
import { WsConnectionStatus } from '@/business/enum/ws-connection-status-enum'
import { useNowMs } from '@/business/hook/use-now-ms'
import { useSessionRows } from '@/business/hook/use-session-rows'
import { useTheme } from '@/business/hook/use-theme'
import { type SessionInfo } from '@/business/model/session-model'
import { type ThemePalette } from '@/business/model/theme-model'
import { type ProviderSnapshot } from '@/business/model/usage-model'
import { type UsageHistoryTargetModel } from '@/business/model/usage-history-model'
import { sessionLayoutService } from '@/business/service/session-layout-service'
import { stateSyncServiceSingleton } from '@/business/service/state-sync-service'
import { useAppActivityStore } from '@/business/store/app-activity-store'
import { useAppStateStore } from '@/business/store/app-state-store'
import { constant } from '@/util/constant'
import { CommonEmptyBox } from '@/ui-component/common/empty-box'
import { SessionsSummaryLine } from '@/ui-component/dashboard/sessions-summary-line'
import { UnreachableHostsNote } from '@/ui-component/dashboard/unreachable-hosts-note'
import { UsageTrackerCard } from '@/ui-component/dashboard/usage-tracker-card'
import { HeaderMenu } from '@/ui-component/header/header-menu'
import { SessionsSessionGroup } from '@/ui-component/sessions/session-group'
import { SessionsSessionRowList } from '@/ui-component/sessions/session-row-list'

const resolveConnectionBanner = (params: {
  status: WsConnectionStatus
  theme: ThemePalette
}): { color: string; label: string } => {
  const { status, theme } = params
  switch (status) {
    case WsConnectionStatus.CLOSED: {
      return { color: theme.critical, label: 'Offline' }
    }
    case WsConnectionStatus.CONNECTING: {
      return { color: theme.warning, label: 'Connecting…' }
    }
    case WsConnectionStatus.OPEN: {
      return { color: theme.good, label: 'Connected' }
    }
    default: {
      return { color: theme.muted, label: 'Not connected' }
    }
  }
}

export default function DashboardScreen(): ReactElement {
  const connectionStatus = useAppStateStore((state) => {
    return state.connectionStatus
  })
  const idleGroupAfterMs = useAppStateStore((state) => {
    return state.dashboardIdleGroupAfterMs ?? constant.dashboardIdleGroup.defaultMs
  })
  const sessions = useAppStateStore((state) => {
    return state.sessions
  })
  const usage = useAppStateStore((state) => {
    return state.usage
  })
  const [isIdleGroupExpanded, setIsIdleGroupExpanded] = useState(false)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const sessionRows = useSessionRows()
  const theme = useTheme()
  const insets = useSafeAreaInsets()
  const router = useRouter()
  const isFocused = useIsFocused()
  const isAppActive = useAppActivityStore((state) => {
    return state.isAppActive
  })
  const isActive = isFocused && isAppActive
  const nowMs = useNowMs({ isActive, tickIntervalMs: constant.sessionPulse.tickIntervalMs })
  const banner = resolveConnectionBanner({ status: connectionStatus, theme })
  const isDisconnected = connectionStatus === WsConnectionStatus.IDLE
  const styles = createStyles({ theme })

  const handleRefresh = (): void => {
    setIsRefreshing(true)
    void stateSyncServiceSingleton()
      .refreshState()
      .finally(() => {
        setIsRefreshing(false)
      })
  }

  const handleRetry = (): void => {
    void stateSyncServiceSingleton().syncBySavedConfig()
  }

  const handleConnectPress = (): void => {
    void stateSyncServiceSingleton().syncBySavedConfig()
  }

  const handleDisconnectPress = (): void => {
    stateSyncServiceSingleton().disconnect()
  }

  const handleSettingsPress = (): void => {
    router.push('/settings')
  }

  const handleServersPress = (): void => {
    router.push('/')
  }

  const handleSessionsPress = (): void => {
    router.push('/sessions')
  }

  const handleAboutPress = (): void => {
    router.push('/about')
  }

  const handleHistoryPress = (target: UsageHistoryTargetModel): void => {
    router.push({
      pathname: '/history',
      params: { trackerId: target.trackerId, trackerName: target.trackerName, windowKind: target.windowKind },
    })
  }

  const renderTrackerCard = (providerSnapshot: ProviderSnapshot): ReactElement => {
    return (
      <UsageTrackerCard
        isActive={isActive}
        key={providerSnapshot.trackerId}
        nowMs={nowMs}
        onHistoryPress={handleHistoryPress}
        providerSnapshot={providerSnapshot}
      />
    )
  }

  const renderUsage = (): ReactElement => {
    if (usage === undefined) {
      return <CommonEmptyBox label="Waiting for the first sync…" />
    }

    if (usage.providers.length === 0) {
      return <CommonEmptyBox label="No trackers configured on the desktop" />
    }

    return <View style={styles.cardList}>{usage.providers.map(renderTrackerCard)}</View>
  }

  const handleToggleIdleGroup = (): void => {
    setIsIdleGroupExpanded((isPreviouslyExpanded) => {
      return !isPreviouslyExpanded
    })
  }

  const renderSessionRowList = (params: { sessions: SessionInfo[] }): ReactElement => {
    const { sessions: listedSessions } = params

    return (
      <SessionsSessionRowList isActive={isActive} nowMs={nowMs} sessionRows={sessionRows} sessions={listedSessions} />
    )
  }

  const renderSessionsBody = (): ReactElement => {
    if (sessions === undefined) {
      return <CommonEmptyBox label="Waiting for the first poll…" />
    }

    if (sessions.sessions.length === 0) {
      return <CommonEmptyBox label="No running sessions" />
    }

    const layout = sessionLayoutService.resolveDashboardLayout({ idleGroupAfterMs, nowMs, sessions: sessions.sessions })

    return (
      <View style={styles.cardList}>
        {layout.sessions.length > 0 && renderSessionRowList({ sessions: layout.sessions })}
        {layout.idleGroupSessions.length > 0 && (
          <SessionsSessionGroup
            isActive={isActive}
            isExpanded={isIdleGroupExpanded}
            onToggle={handleToggleIdleGroup}
            status={SessionStatusMapper.IDLE}
            summaryLabel={sessionLayoutService.resolveDashboardIdleGroupSummary({
              count: layout.idleGroupSessions.length,
              idleGroupAfterMs,
            })}
            title="Idle sessions"
          >
            {isIdleGroupExpanded ? renderSessionRowList({ sessions: layout.idleGroupSessions }) : undefined}
          </SessionsSessionGroup>
        )}
      </View>
    )
  }

  const renderSessions = (): ReactElement => {
    return (
      <View style={styles.sessionsSection}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Sessions</Text>
          <Pressable
            accessibilityLabel="Show sessions by project"
            accessibilityRole="button"
            hitSlop={8}
            onPress={handleSessionsPress}
          >
            <Text style={styles.sectionLink}>By project</Text>
          </Pressable>
        </View>
        {sessions !== undefined && <SessionsSummaryLine sessions={sessions.sessions} />}
        {sessions !== undefined && <UnreachableHostsNote unreachableHosts={sessions.unreachableHosts} />}
        {renderSessionsBody()}
      </View>
    )
  }

  return (
    <View style={styles.screen}>
      <View style={[styles.banner, { paddingTop: insets.top + 10 }]}>
        <View style={styles.bannerState}>
          <View style={[styles.bannerDot, { backgroundColor: banner.color }]} />
          <Text style={styles.bannerText}>{banner.label}</Text>
        </View>
        <HeaderMenu
          dropdownTopOffset={insets.top + 52}
          isDisconnected={isDisconnected}
          onAboutPress={handleAboutPress}
          onConnectPress={handleConnectPress}
          onDisconnectPress={handleDisconnectPress}
          onRetryConnectPress={handleRetry}
          onServersPress={handleServersPress}
          onSettingsPress={handleSettingsPress}
        />
      </View>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            colors={[theme.accent]}
            onRefresh={handleRefresh}
            refreshing={isRefreshing}
            tintColor={theme.accent}
          />
        }
      >
        <Text style={styles.title}>Usage Pulse</Text>
        {renderUsage()}
        {renderSessions()}
      </ScrollView>
    </View>
  )
}

const createStyles = (params: { theme: ThemePalette }) => {
  const { theme } = params
  return StyleSheet.create({
    banner: {
      alignItems: 'center',
      backgroundColor: theme.background,
      borderBottomColor: theme.hairline,
      borderBottomWidth: 1,
      flexDirection: 'row',
      gap: 10,
      justifyContent: 'space-between',
      paddingBottom: 10,
      paddingHorizontal: 16,
    },
    bannerDot: {
      borderRadius: 4,
      height: 8,
      width: 8,
    },
    bannerState: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: 8,
    },
    bannerText: {
      color: theme.text,
      fontSize: 13,
      fontWeight: '500',
    },
    cardList: {
      gap: 12,
    },
    content: {
      flexGrow: 1,
      gap: 12,
      padding: 16,
    },
    screen: {
      backgroundColor: theme.background,
      flex: 1,
    },
    sectionHeader: {
      alignItems: 'center',
      flexDirection: 'row',
      justifyContent: 'space-between',
    },
    sectionLink: {
      color: theme.accent,
      fontSize: 13,
      fontWeight: '600',
    },
    sectionTitle: {
      color: theme.text,
      fontSize: 16,
      fontWeight: '600',
    },
    sessionsSection: {
      gap: 8,
    },
    title: {
      color: theme.text,
      fontSize: 20,
      fontWeight: '600',
    },
  })
}
