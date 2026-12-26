import { type ReactElement, useEffect, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'

import { SessionStatusMapper } from '@/business/enum/session-status-mapper-enum'
import { useTheme } from '@/business/hook/use-theme'
import { type SessionInfo } from '@/business/model/session-model'
import { type ThemePalette } from '@/business/model/theme-model'
import { SessionFinishedPulse } from '@/ui-component/dashboard/session-finished-pulse'
import { SessionFocusButton } from '@/ui-component/dashboard/session-focus-button'
import { SessionOriginIcon } from '@/ui-component/dashboard/session-origin-icon'
import { SessionProviderBadge } from '@/ui-component/dashboard/session-provider-badge'
import { SessionRefreshButton } from '@/ui-component/dashboard/session-refresh-button'
import { SessionStack } from '@/ui-component/dashboard/session-stack'
import { SessionStatusDot } from '@/ui-component/dashboard/session-status-dot'
import { SessionSubagentsSection } from '@/ui-component/dashboard/session-subagents-section'
import { SessionWaitingPulse } from '@/ui-component/dashboard/session-waiting-pulse'
import { constant } from '@/util/constant'
import { relayLinkUtil } from '@/util/relay-link-util'
import { sessionFinishedPulseUtil } from '@/util/session-finished-pulse-util'
import { sessionPresentationUtil } from '@/util/session-presentation-util'

const resolveStatusText = (status: SessionStatusMapper): string => {
  switch (status) {
    case SessionStatusMapper.BUSY: {
      return 'Working'
    }
    case SessionStatusMapper.IDLE: {
      return 'Idle'
    }
    case SessionStatusMapper.WAITING: {
      return 'Waiting'
    }
    default: {
      return 'Unknown'
    }
  }
}

export const SessionRow = (props: {
  finishedAtMs?: number
  isActive: boolean
  isRefreshing: boolean
  isSubagentsExpanded: boolean
  nowMs: number
  onFocus: (params: { relayLink: string | undefined }) => void
  onRefresh: () => void
  onToggleSubagents: () => void
  pulseMs: number
  session: SessionInfo
}): ReactElement => {
  const {
    finishedAtMs,
    isActive,
    isRefreshing,
    isSubagentsExpanded,
    nowMs,
    onFocus,
    onRefresh,
    onToggleSubagents,
    pulseMs,
    session,
  } = props
  const theme = useTheme()
  const styles = createStyles({ theme })
  const subagents = session.subagents ?? []
  const sessionTitle = sessionPresentationUtil.resolveSessionTitle({ session })
  const sessionTitleParts = sessionPresentationUtil.resolveSessionTitleParts({ title: sessionTitle })
  const [pulseEndedAtMs, setPulseEndedAtMs] = useState<number>()
  const effectiveNowMs = Math.max(nowMs, pulseEndedAtMs ?? 0)

  useEffect(() => {
    if (!isActive || finishedAtMs === undefined || pulseMs <= 0) {
      return
    }

    const pulseEndsAtMs = finishedAtMs + pulseMs
    const timeoutId = setTimeout(
      () => {
        setPulseEndedAtMs(pulseEndsAtMs)
      },
      Math.max(pulseEndsAtMs - Date.now(), 0),
    )

    return () => {
      clearTimeout(timeoutId)
    }
  }, [finishedAtMs, isActive, pulseMs])

  const isFinished = sessionFinishedPulseUtil.isPulsing({ finishedAtMs, nowMs: effectiveNowMs, pulseMs })
  const statusColor = sessionPresentationUtil.resolveStatusColor({ isFinished, status: session.status, theme })
  const relayLink = relayLinkUtil.resolveRelayLink({
    cwd: session.cwd,
    machineHostname: session.machineHostname,
    pid: session.pid,
  })

  const renderMeta = (): ReactElement | null => {
    if (session.transcript === undefined) {
      return null
    }
    const metaParts = [
      sessionPresentationUtil.resolveModelLabel({ model: session.transcript.model }),
      session.transcript.gitBranch,
      sessionPresentationUtil.resolveLastActivityLabel({
        lastActivityAt: session.transcript.lastActivityAt,
        nowMs: effectiveNowMs,
      }),
    ].filter((part) => {
      return part !== ''
    })
    if (metaParts.length === 0) {
      return null
    }
    return (
      <Text numberOfLines={1} style={styles.meta}>
        {metaParts.join(' · ')}
      </Text>
    )
  }

  return (
    <SessionStack isExpanded={isSubagentsExpanded} onToggle={onToggleSubagents} session={session}>
      <View style={[styles.row, { borderLeftColor: statusColor }]}>
        <SessionFinishedPulse
          finishedAtMs={finishedAtMs}
          isActive={isActive}
          nowMs={effectiveNowMs}
          pulseMs={pulseMs}
        />
        <SessionWaitingPulse isActive={isActive} isWaiting={session.status === SessionStatusMapper.WAITING} />
        <View style={styles.rowHeader}>
          <View style={styles.titleWrap}>
            <SessionOriginIcon isRemote={session.hostId !== undefined} />
            <Text numberOfLines={1} style={styles.title}>
              {sessionTitleParts.name}
              {sessionTitleParts.suffix !== undefined && (
                <Text style={styles.titleSuffix}> ({sessionTitleParts.suffix})</Text>
              )}
            </Text>
            {session.hostId !== undefined && session.hostLabel !== undefined && (
              <View style={styles.hostWrap}>
                <Text style={styles.host}>{session.hostLabel}</Text>
              </View>
            )}
          </View>
          <View style={styles.actionsWrap}>
            <SessionRefreshButton
              isRefreshing={isRefreshing}
              label={`Refresh ${sessionPresentationUtil.resolveSessionTitleLabel({ session })}`}
              onPress={onRefresh}
            />
            <SessionFocusButton
              label={`Open ${sessionPresentationUtil.resolveSessionTitleLabel({ session })} in Relay`}
              onPress={() => {
                onFocus({ relayLink })
              }}
            />
          </View>
        </View>
        <View style={styles.metaRow}>
          <SessionProviderBadge provider={session.provider} />
          <View style={styles.chip}>
            <SessionStatusDot
              isActive={isActive}
              isFinished={isFinished}
              isPulsing={session.status === SessionStatusMapper.BUSY}
              status={session.status}
            />
            <Text style={[styles.chipText, { color: statusColor }]}>{resolveStatusText(session.status)}</Text>
          </View>
          {renderMeta()}
        </View>
        {subagents.length > 0 && (
          <SessionSubagentsSection
            isActive={isActive}
            isExpanded={isSubagentsExpanded}
            nowMs={effectiveNowMs}
            onToggle={onToggleSubagents}
            ownStatus={session.ownStatus}
            subagents={subagents}
          />
        )}
      </View>
    </SessionStack>
  )
}

const createStyles = (params: { theme: ThemePalette }) => {
  const { theme } = params
  return StyleSheet.create({
    actionsWrap: {
      alignItems: 'center',
      flexDirection: 'row',
      flexShrink: 0,
      gap: 8,
    },
    chip: {
      alignItems: 'center',
      backgroundColor: theme.track,
      borderRadius: 999,
      flexDirection: 'row',
      flexShrink: 0,
      gap: 6,
      paddingHorizontal: 8,
      paddingVertical: 3,
    },
    chipText: {
      fontSize: 11,
      fontWeight: '600',
    },
    host: {
      color: theme.muted,
      flexShrink: 0,
      fontSize: 11,
    },
    hostWrap: {
      flexShrink: 0,
    },
    meta: {
      color: theme.muted,
      flexShrink: 1,
      fontSize: 12,
    },
    metaRow: {
      alignItems: 'center',
      flexDirection: 'row',
      flexShrink: 1,
      gap: 6,
    },
    row: {
      backgroundColor: theme.card,
      borderColor: theme.hairline,
      borderRadius: constant.sessionCard.borderRadiusPx,
      borderLeftWidth: constant.sessionCard.borderLeftWidthPx,
      borderWidth: constant.sessionCard.borderWidthPx,
      gap: 8,
      padding: 12,
    },
    rowHeader: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: 8,
      justifyContent: 'space-between',
    },
    title: {
      color: theme.text,
      flexShrink: 1,
      fontSize: 14,
      fontWeight: '600',
    },
    titleSuffix: {
      color: theme.muted,
      fontWeight: '400',
    },
    titleWrap: {
      alignItems: 'center',
      flexDirection: 'row',
      flexShrink: 1,
      gap: 6,
    },
  })
}
