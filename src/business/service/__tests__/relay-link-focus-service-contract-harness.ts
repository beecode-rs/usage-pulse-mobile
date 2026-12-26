import { type AlertButton } from 'react-native'
import { vi } from 'vitest'

import { relayLinkFocusService } from '@/business/service/relay-link-focus-service'

const { alertMock, linkingMock } = vi.hoisted(() => {
  return {
    alertMock: vi.fn<(title: string, message?: string, buttons?: AlertButton[]) => void>(),
    linkingMock: {
      canOpenURL: vi.fn<(url: string) => Promise<boolean>>(),
      openURL: vi.fn<(url: string) => Promise<boolean>>(),
    },
  }
})

vi.mock('expo-linking', () => {
  return {
    canOpenURL: linkingMock.canOpenURL,
    openURL: linkingMock.openURL,
  }
})

vi.mock('react-native', () => {
  return {
    Alert: { alert: alertMock },
  }
})

const observeOpenSession = async (params: {
  relayLink: string | undefined
}): Promise<{
  alertCount: number
  alertMessage: string | null
  alertTitle: string | null
  buttonTexts: (string | undefined)[]
  canOpenUrlCalls: string[]
  openUrlCalls: string[]
}> => {
  vi.useFakeTimers({ toFake: ['Date'] })
  try {
    vi.setSystemTime(1_700_000_000_000)
    await relayLinkFocusService.openSessionInRelay(params)
  } finally {
    vi.useRealTimers()
  }

  const [alert] = alertMock.mock.calls
  const buttons = alert?.[2] ?? []

  return {
    alertCount: alertMock.mock.calls.length,
    alertMessage: alert?.[1] ?? null,
    alertTitle: alert?.[0] ?? null,
    buttonTexts: buttons.map((button) => {
      return button.text
    }),
    canOpenUrlCalls: linkingMock.canOpenURL.mock.calls.map(([url]) => {
      return url
    }),
    openUrlCalls: linkingMock.openURL.mock.calls.map(([url]) => {
      return url
    }),
  }
}

export const relayLinkFocusServiceContractHarness = {
  openWhenInstalled: (params: { relayLink: string | undefined }) => {
    linkingMock.canOpenURL.mockResolvedValue(true)
    linkingMock.openURL.mockResolvedValue(true)

    return observeOpenSession(params)
  },

  openWhenNotInstalled: (params: { relayLink: string | undefined }) => {
    linkingMock.canOpenURL.mockResolvedValue(false)
    linkingMock.openURL.mockResolvedValue(true)

    return observeOpenSession(params)
  },

  openWhenOpenRejects: (params: { relayLink: string | undefined }) => {
    linkingMock.canOpenURL.mockResolvedValue(true)
    linkingMock.openURL.mockRejectedValue(new Error('No application can handle the URL'))

    return observeOpenSession(params)
  },
}
