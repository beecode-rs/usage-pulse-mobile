import { vi } from 'vitest'

import { type RelayLinkOutcomeMapper } from '@/business/enum/relay-link-outcome-mapper-enum'
import { RelayLinkService } from '@/business/service/relay-link-service'

const linkingMock = vi.hoisted(() => {
  return {
    canOpenURL: vi.fn<(url: string) => Promise<boolean>>(),
    openURL: vi.fn<(url: string) => Promise<boolean>>(),
  }
})

vi.mock('expo-linking', () => {
  return {
    canOpenURL: linkingMock.canOpenURL,
    openURL: linkingMock.openURL,
  }
})

const relayLinkWithCwd = 'relay://?hostname=mbp.local&pid=4242&cwd=%2Fhome%2Fmilos%2Fmy%20app'
const relayLinkWithoutCwd = 'relay://?hostname=mbp.local&pid=4242'

const openRelayLink = async (params: {
  relayLink: string
}): Promise<{
  canOpenUrlCalls: string[]
  openUrlCalls: string[]
  outcome: RelayLinkOutcomeMapper
}> => {
  const { relayLink } = params

  vi.useFakeTimers({ toFake: ['Date'] })
  try {
    vi.setSystemTime(1_700_000_000_000)
    const outcome = await new RelayLinkService().openRelayLink({ url: relayLink })

    return {
      canOpenUrlCalls: linkingMock.canOpenURL.mock.calls.map(([url]) => {
        return url
      }),
      openUrlCalls: linkingMock.openURL.mock.calls.map(([url]) => {
        return url
      }),
      outcome,
    }
  } finally {
    vi.useRealTimers()
  }
}

export const relayLinkServiceContractHarness = {
  openWhenCanOpenRejects: async () => {
    linkingMock.canOpenURL.mockRejectedValue(new Error('Could not check'))
    linkingMock.openURL.mockResolvedValue(true)

    return await openRelayLink({ relayLink: relayLinkWithoutCwd })
  },

  openWhenCanOpenRejectsAndOpenRejects: async () => {
    linkingMock.canOpenURL.mockRejectedValue(new Error('Could not check'))
    linkingMock.openURL.mockRejectedValue(new Error('No application can handle the URL'))

    return await openRelayLink({ relayLink: relayLinkWithoutCwd })
  },

  openWhenInstalled: async () => {
    linkingMock.canOpenURL.mockResolvedValue(true)
    linkingMock.openURL.mockResolvedValue(true)

    return await openRelayLink({ relayLink: relayLinkWithoutCwd })
  },

  openWhenInstalledWithCwd: async () => {
    linkingMock.canOpenURL.mockResolvedValue(true)
    linkingMock.openURL.mockResolvedValue(true)

    return await openRelayLink({ relayLink: relayLinkWithCwd })
  },

  openWhenNotInstalled: async () => {
    linkingMock.canOpenURL.mockResolvedValue(false)
    linkingMock.openURL.mockResolvedValue(true)

    return await openRelayLink({ relayLink: relayLinkWithoutCwd })
  },

  openWhenOpenRejects: async () => {
    linkingMock.canOpenURL.mockResolvedValue(true)
    linkingMock.openURL.mockRejectedValue(new Error('No application can handle the URL'))

    return await openRelayLink({ relayLink: relayLinkWithoutCwd })
  },
}
