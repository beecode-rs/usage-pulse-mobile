import { useIsFocused, useRouter } from 'expo-router'
import { type ReactElement, useEffect, useState } from 'react'
import { Alert, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { WsConnectionStatus } from '@/business/enum/ws-connection-status-enum'
import { useNowMs } from '@/business/hook/use-now-ms'
import { useTheme } from '@/business/hook/use-theme'
import { type SessionInfo, type SessionSnapshot } from '@/business/model/session-model'
import { type ThemePalette } from '@/business/model/theme-model'
import { type ProviderSnapshot } from '@/business/model/usage-model'
import { relayLinkFocusService } from '@/business/service/relay-link-focus-service'
import { stateSyncServiceSingleton } from '@/business/service/state-sync-service'
import { useAppActivityStore } from '@/business/store/app-activity-store'
import { useAppStateStore } from '@/business/store/app-state-store'
import { SessionStuckUtil } from '@/business/util/session-stuck-util'
import { constant } from '@/util/constant'
import { sessionPresentationUtil } from '@/util/session-presentation-util'
import { SessionRow } from '@/ui-component/dashboard/session-row'
import { SessionsSummaryLine } from '@/ui-component/dashboard/sessions-summary-line'
import { UnreachableHostsNote } from '@/ui-component/dashboard/unreachable-hosts-note'
import { UsageTrackerCard } from '@/ui-component/dashboard/usage-tracker-card'
import { HeaderMenu } from '@/ui-component/header/header-menu'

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
  const finishedAtBySessionId = useAppStateStore((state) => {
    return state.finishedAtBySessionId
  })
  const sessions = useAppStateStore((state) => {
    return state.sessions
  })
  const usage = useAppStateStore((state) => {
    return state.usage
  })
  const [expandedSubagentSessionKeys, setExpandedSubagentSessionKeys] = useState<string[]>([])
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [refreshingSessionKeys, setRefreshingSessionKeys] = useState<string[]>([])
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

  useEffect(() => {
    return useAppStateStore.subscribe((nextState, previousState) => {
      if (nextState.sessions === previousState.sessions) {
        return
      }
      const nextSessions = nextState.sessions
      if (nextSessions === undefined) {
        setExpandedSubagentSessionKeys([])
        return
      }
      const hasSnapshotError = nextSessions.errorMessage !== undefined && nextSessions.errorMessage !== ''
      if (hasSnapshotError) {
        return
      }
      setExpandedSubagentSessionKeys((previousKeys) => {
        if (previousKeys.length === 0) {
          return previousKeys
        }
        const retainedKeys = sessionPresentationUtil.resolveRetainedSubagentKeys({
          expandedSubagentSessionKeys: previousKeys,
          sessions: nextSessions.sessions,
        })
        if (retainedKeys.length === previousKeys.length) {
          return previousKeys
        }
        return retainedKeys
      })
    })
  }, [])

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

  const handleAboutPress = (): void => {
    router.push('/about')
  }

  const renderTrackerCard = (providerSnapshot: ProviderSnapshot): ReactElement => {
    return (
      <UsageTrackerCard
        isActive={isActive}
        key={providerSnapshot.trackerId}
        nowMs={nowMs}
        providerSnapshot={providerSnapshot}
      />
    )
  }

  const renderUsage = (): ReactElement => {
    if (usage === undefined) {
      return (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>Waiting for the first sync…</Text>
        </View>
      )
    }

    if (usage.providers.length === 0) {
      return (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>No trackers configured on the desktop</Text>
        </View>
      )
    }

    return <View style={styles.cardList}>{usage.providers.map(renderTrackerCard)}</View>
  }

  const handleToggleSubagents = (params: { key: string }): void => {
    const { key } = params
    setExpandedSubagentSessionKeys((previousKeys) => {
      return sessionPresentationUtil.resolveToggledSessionKey({ key, keys: previousKeys })
    })
  }

  const setSessionKeyRefreshing = (params: { isRefreshing: boolean; sessionKey: string }): void => {
    const { isRefreshing, sessionKey } = params

    setRefreshingSessionKeys((currentKeys) => {
      if (isRefreshing) {
        return [...currentKeys, sessionKey]
      }

      return currentKeys.filter((currentKey) => {
        return currentKey !== sessionKey
      })
    })
  }

  const handleSessionRefresh = (params: { session: SessionInfo }): void => {
    const { session } = params
    const sessionKey = sessionPresentationUtil.resolveSessionKey({ session })

    setSessionKeyRefreshing({ isRefreshing: true, sessionKey })
    void stateSyncServiceSingleton()
      .refreshSessions()
      .then((snapshot) => {
        offerStuckSession({ nowMs: Date.now(), session, snapshot })
      })
      .finally(() => {
        setSessionKeyRefreshing({ isRefreshing: false, sessionKey })
      })
  }

  const handleStopSession = async (params: { session: SessionInfo }): Promise<void> => {
    const { session } = params
    const sessionKey = sessionPresentationUtil.resolveSessionKey({ session })

    setSessionKeyRefreshing({ isRefreshing: true, sessionKey })

    try {
      const isInterrupted = await stateSyncServiceSingleton().interruptSession({
        hostId: session.hostId,
        sessionId: session.sessionId,
      })

      if (!isInterrupted) {
        Alert.alert(
          'Could not stop the session',
          'The desktop could not stop it. Try again, or stop it from the desktop.',
          [{ text: 'OK' }],
        )

        return
      }

      await stateSyncServiceSingleton().refreshSessions()
    } finally {
      setSessionKeyRefreshing({ isRefreshing: false, sessionKey })
    }
  }

  const showStopSessionAlert = (params: { nowMs: number; session: SessionInfo }): void => {
    const { nowMs, session } = params

    Alert.alert('Stop this session?', new SessionStuckUtil().resolveStopPromptMessage({ nowMs, session }), [
      { style: 'cancel', text: 'Cancel' },
      {
        onPress: () => {
          void handleStopSession({ session })
        },
        style: 'destructive',
        text: 'Stop session',
      },
    ])
  }

  const offerStuckSession = (params: {
    nowMs: number
    session: SessionInfo
    snapshot: SessionSnapshot | undefined
  }): void => {
    const { nowMs, session, snapshot } = params
    const refreshedSession = sessionPresentationUtil.findSessionByKey({
      session,
      sessions: snapshot?.sessions ?? [],
    })
    const stuckSession = new SessionStuckUtil().resolveStuckSession({ nowMs, session: refreshedSession })

    if (stuckSession === undefined) {
      return
    }

    showStopSessionAlert({ nowMs, session: stuckSession })
  }

  const renderSessionRow = (session: SessionInfo): ReactElement => {
    const sessionKey = sessionPresentationUtil.resolveSessionKey({ session })

    return (
      <SessionRow
        finishedAtMs={finishedAtBySessionId[session.sessionId]}
        isActive={isActive}
        isRefreshing={refreshingSessionKeys.includes(sessionKey)}
        isSubagentsExpanded={expandedSubagentSessionKeys.includes(sessionKey)}
        key={sessionKey}
        nowMs={nowMs}
        onFocus={({ relayLink }) => {
          void relayLinkFocusService.openSessionInRelay({ relayLink })
        }}
        onRefresh={() => {
          handleSessionRefresh({ session })
        }}
        onToggleSubagents={() => {
          handleToggleSubagents({ key: sessionKey })
        }}
        pulseMs={constant.sessionPulse.finishedDefaultMs}
        session={session}
      />
    )
  }

  const renderSessionsBody = (): ReactElement => {
    if (sessions === undefined) {
      return (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>Waiting for the first poll…</Text>
        </View>
      )
    }

    if (sessions.sessions.length === 0) {
      return (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>No running sessions</Text>
        </View>
      )
    }

    return <View style={styles.cardList}>{sessions.sessions.map(renderSessionRow)}</View>
  }

  const renderSessions = (): ReactElement => {
    return (
      <View style={styles.sessionsSection}>
        <Text style={styles.sectionTitle}>Sessions</Text>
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
    emptyBox: {
      alignItems: 'center',
      backgroundColor: theme.card,
      borderColor: theme.hairline,
      borderRadius: 12,
      borderWidth: 1,
      gap: 8,
      padding: 24,
    },
    emptyText: {
      color: theme.muted,
      fontSize: 13,
      textAlign: 'center',
    },
    screen: {
      backgroundColor: theme.background,
      flex: 1,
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
