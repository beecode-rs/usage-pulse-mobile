import { type NetInfoState } from '@react-native-community/netinfo'
import { vi } from 'vitest'

import { type NetworkSnapshot } from '@/business/model/network-change-model'
import { NetworkChangeService } from '@/business/service/network-change-service'

const netInfoMocks = vi.hoisted(() => {
  return {
    isReachabilityRun: undefined as boolean | undefined,
    listeners: [] as ((state: unknown) => void)[],
    unsubscribeCount: 0,
  }
})

vi.mock('@react-native-community/netinfo', () => {
  return {
    default: {
      addEventListener: (listener: (state: unknown) => void) => {
        netInfoMocks.listeners.push(listener)

        return () => {
          netInfoMocks.unsubscribeCount += 1
        }
      },
      configure: (configuration: { reachabilityShouldRun: () => boolean }) => {
        netInfoMocks.isReachabilityRun = configuration.reachabilityShouldRun()
      },
    },
  }
})

export const networkChangeServiceContractHarness = {
  isNetworkChanged: (params: { current: NetworkSnapshot; previous?: NetworkSnapshot }) => {
    const { current, previous } = params

    return new NetworkChangeService().isNetworkChanged({ current, previous })
  },

  onNetworkChange: (params: { states: NetInfoState[] }) => {
    const { states } = params
    netInfoMocks.isReachabilityRun = undefined
    netInfoMocks.listeners = []
    netInfoMocks.unsubscribeCount = 0
    const notifiedAtIndexes: number[] = []
    const indexes: number[] = []
    const { unsubscribe } = new NetworkChangeService().onNetworkChange({
      listener: () => {
        notifiedAtIndexes.push(indexes.length - 1)
      },
    })
    states.forEach((state, index) => {
      indexes.push(index)
      netInfoMocks.listeners.forEach((listener) => {
        listener(state)
      })
    })
    unsubscribe()

    return {
      isReachabilityRun: netInfoMocks.isReachabilityRun,
      notifiedAtIndexes,
      unsubscribeCount: netInfoMocks.unsubscribeCount,
    }
  },
}
