import { ProviderIdMapper } from '@/business/enum/provider-id-mapper-enum'
import { SoundNameMapper } from '@/business/enum/sound-name-mapper-enum'
import { ThemeModeMapper } from '@/business/enum/theme-mode-mapper-enum'
import { UsageWindowKindMapper } from '@/business/enum/usage-window-kind-mapper-enum'

export const constant = {
  about: {
    beecodeUrl: 'https://beecode.rs',
    githubUrl: 'https://github.com/beecode-rs/usage-pulse-mobile',
    providerCatalog: [
      {
        description: 'Usage limits from your Claude coding plan',
        id: ProviderIdMapper.CLAUDE,
        name: 'Claude',
      },
      {
        description: 'Usage limits from your GLM coding plan',
        id: ProviderIdMapper.ZAI,
        name: 'z.ai',
      },
    ],
  },
  apiClient: {
    sessionInterruptTimeoutMs: 25_000,
    sessionRefreshTimeoutMs: 40_000,
    timeoutMs: 5000,
    trailingSlashRegex: /\/+$/,
    urlSchemeRegex: /^https?:\/\//,
  },
  backgroundConnection: {
    taskDesc: 'Watching your sessions for finished and waiting updates',
    taskIconName: 'ic_launcher',
    taskIconType: 'mipmap',
    taskName: 'usage-pulse-background-connection',
    taskTitle: 'Usage Pulse is connected',
  },
  connectionConfig: {
    storageKey: 'usage-pulse-mobile.connection-config',
  },
  connectionForm: {
    defaultPort: 8787,
    maxPort: 65535,
    minPort: 1024,
    portDigitsRegex: /^\d+$/,
  },
  dashboardIdleGroup: {
    defaultMs: 10 * 60_000,
  },
  icon: {
    defaultSizePx: 15,
    historySizePx: 12,
    subagentToggleSizePx: 14,
  },
  notification: {
    androidChannelId: 'usage-pulse-alerts',
    sessionIdentifierPrefix: 'session-',
    waitingAccentColor: '#a78bfa',
    androidChannelName: 'Usage Pulse alerts',
  },
  notificationSound: {
    androidChannelIdPrefix: 'usage-pulse-session-sound-',
    androidChannelNamePrefix: 'Session alerts · ',
    defaultConfig: {
      sessionFinishedSoundId: SoundNameMapper.SUCCESS,
      waitingSoundId: SoundNameMapper.CHIME,
    },
    fileExtension: '.wav',
    dropdownItemHeight: 44,
    optionCatalog: [
      { label: 'System default', soundId: SoundNameMapper.SYSTEM_DEFAULT },
      { label: 'None', soundId: SoundNameMapper.NONE },
      { label: 'Beep', soundId: SoundNameMapper.BEEP },
      { label: 'Chime', soundId: SoundNameMapper.CHIME },
      { label: 'Ding', soundId: SoundNameMapper.DING },
      { label: 'Fanfare', soundId: SoundNameMapper.FANFARE },
      { label: 'Ping', soundId: SoundNameMapper.PING },
      { label: 'Success', soundId: SoundNameMapper.SUCCESS },
    ],
    storageKey: 'usage-pulse-mobile.notification-sound-config',
    systemDefaultAndroidUri: 'content://settings/system/notification_sound',
    usageResetSoundId: SoundNameMapper.FANFARE,
  },
  relay: {
    arrivalParam: 'at',
    cwdParam: 'cwd',
    hostnameParam: 'hostname',
    installUrl: 'https://github.com/beecode-rs/relay/releases',
    pidParam: 'pid',
    scheme: 'relay',
  },
  serverList: {
    storageKey: 'usage-pulse-mobile.server-list',
  },
  sessionCard: {
    borderLeftWidthPx: 3,
    borderRadiusPx: 12,
    borderWidthPx: 1,
  },
  sessionPulse: {
    busyDotDurationMs: 1_600,
    busyDotMinOpacity: 0.35,
    finishedDefaultMs: 30_000,
    tickIntervalMs: 30_000,
    waveDurationMs: 1_200,
  },
  sessionRefresh: {
    spinDegrees: 360,
    spinDurationMs: 900,
  },
  sessionStack: {
    collapsedLayerOffsetPx: -6,
    depthOnePaddingPx: 6,
    depthTwoPaddingPx: 12,
    layerHeightPx: 24,
    layerOneInsetPx: 6,
    layerTwoInsetPx: 12,
    transitionDurationMs: 150,
  },
  sessionStuck: {
    minInactivityMs: 30 * 60 * 1000,
  },
  themeConfig: {
    defaultMode: ThemeModeMapper.AUTO,
    storageKey: 'usage-pulse-mobile.theme-mode',
  },
  updateCheck: {
    apkAssetNameRegex: /\.apk$/,
    latestReleaseUrl: 'https://api.github.com/repos/beecode-rs/usage-pulse-mobile/releases/latest',
    rateLimitRemainingHeader: 'x-ratelimit-remaining',
    rateLimitResetHeader: 'x-ratelimit-reset',
    timeoutMs: 10_000,
    versionTagPrefixRegex: /^v/,
  },
  usageHistory: {
    chart: {
      gridLabelGutterPx: 34,
      heightPx: 136,
      hoveredPointRadiusPx: 3,
      hoverHitRadiusPx: 7,
      imaginaryPointMinGapPx: 4,
      lineToneMaxBadAngleDegrees: 30,
      lineToneMaxNeutralAngleDegrees: 60,
      maxUsedPercent: 100,
      paddingPx: 4,
      pointRadiusPx: 2,
      popup: {
        charWidthPx: 6,
        cornerRadiusPx: 4,
        fallbackWidthPx: 48,
        heightPx: 30,
        offsetPx: 6,
        paddingPx: 6,
        percentLineYPx: 10,
        timeLineYPx: 20,
        timeMarkHeightPx: 20,
        timeMarkLineYPx: 10,
      },
      timeMarkDayStepMs: 24 * 60 * 60 * 1000,
      timeMarkHourStepMaxFrameMs: 2 * 24 * 60 * 60 * 1000,
      timeMarkHourStepMs: 60 * 60 * 1000,
      timeMarkLabelHeightPx: 12,
      timeMarkLabelMinSpacingPx: 12,
      timeMarkLengthPx: 4,
      widthPx: 360,
    },
  },
  usageMeter: {
    fiveHourWindowMs: 5 * 60 * 60 * 1000,
    paceOnPaceBandPercent: 5,
    paceStepMaxCount: 5,
    paceStepPercent: 20,
    quotaWindowLabels: ['MCP quota', 'Weekly'],
    sessionPaneLabelText: '5h',
    staleLabelText: 'Stale',
  },
  usageSeverityThresholds: {
    fillingUpPercent: 70,
    highUsagePercent: 85,
    limitReachedPercent: 95,
  },
  usageTrackerCard: {
    borderRadiusPx: 12,
    borderWidthPx: 1,
    refreshProgressBarHeightPx: 2,
    refreshProgressBarMinTickMs: 1000,
    refreshProgressBarStepPercent: 1,
  },
  usageWindowKind: {
    labels: {
      [UsageWindowKindMapper.FIVE_HOUR_WINDOW]: '5-hour window',
      [UsageWindowKindMapper.MCP_QUOTA]: 'MCP quota',
      [UsageWindowKindMapper.WEEKLY_LIMIT]: 'Weekly',
    },
  },
  wsClient: {
    maxReconnectDelayMs: 30000,
    reconnectBaseDelayMs: 1000,
    resumeStaleAfterMs: 35_000,
    watchdogTimeoutMs: 75000,
  },
  zaiPeak: {
    minuteOfDay: {
      end: 18 * 60,
      start: 14 * 60,
    },
    utcOffsetMinutes: 8 * 60,
    weekday: {
      first: 1,
      last: 5,
    },
  },
}
