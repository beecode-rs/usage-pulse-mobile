import { type AlertButton } from 'react-native'
import { vi } from 'vitest'

import { type RelayLinkOutcomeMapper } from '@/business/enum/relay-link-outcome-mapper-enum'
import { relayLinkPromptUtil } from '@/business/util/relay-link-prompt-util'

const { alertMock, openUrlMock } = vi.hoisted(() => {
  return {
    alertMock: vi.fn<(title: string, message?: string, buttons?: AlertButton[]) => void>(),
    openUrlMock: vi.fn<(url: string) => Promise<boolean>>(),
  }
})

vi.mock('expo-linking', () => {
  return {
    openURL: openUrlMock,
  }
})

vi.mock('react-native', () => {
  return {
    Alert: { alert: alertMock },
  }
})

export const relayLinkPromptUtilContractHarness = {
  presentOpenFailure: (params: { outcome: RelayLinkOutcomeMapper }) => {
    openUrlMock.mockResolvedValue(true)
    relayLinkPromptUtil.presentOpenFailure(params)

    const [alert] = alertMock.mock.calls
    const buttons = alert?.[2] ?? []

    return {
      alertCount: alertMock.mock.calls.length,
      alertMessage: alert?.[1] ?? null,
      alertTitle: alert?.[0] ?? null,
      buttonOpenedUrls: buttons.map((button) => {
        openUrlMock.mockClear()
        button.onPress?.()

        return openUrlMock.mock.calls.map(([url]) => {
          return url
        })
      }),
      buttonStyles: buttons.map((button) => {
        return button.style ?? null
      }),
      buttonTexts: buttons.map((button) => {
        return button.text
      }),
    }
  },
}
