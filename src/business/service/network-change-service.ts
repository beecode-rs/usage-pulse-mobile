import NetInfo, { type NetInfoState } from '@react-native-community/netinfo'

import { type NetworkChangeListener, type NetworkSnapshot } from '@/business/model/network-change-model'

export class NetworkChangeService {
  protected _previousSnapshot: NetworkSnapshot | undefined

  isNetworkChanged(params: { current: NetworkSnapshot; previous?: NetworkSnapshot }): boolean {
    const { current, previous } = params
    if (previous === undefined || current.identity === undefined) {
      return false
    }

    return current.identity !== previous.identity
  }

  onNetworkChange(params: { listener: NetworkChangeListener }): { unsubscribe: () => void } {
    const { listener } = params
    this._previousSnapshot = undefined
    NetInfo.configure({
      reachabilityShouldRun: () => {
        return false
      },
    })
    const unsubscribe = NetInfo.addEventListener((state) => {
      const current = this._resolveSnapshot({ state })
      const previous = this._previousSnapshot
      this._previousSnapshot = current
      if (this.isNetworkChanged({ current, previous })) {
        listener()
      }
    })

    return { unsubscribe }
  }

  protected _resolveIpAddress(params: { state: NetInfoState }): string | undefined {
    const { state } = params
    const { details } = state
    if (!details || !('ipAddress' in details) || typeof details.ipAddress !== 'string') {
      return undefined
    }

    return details.ipAddress
  }

  protected _resolveSnapshot(params: { state: NetInfoState }): NetworkSnapshot {
    const { state } = params
    if (state.isConnected === false) {
      return {}
    }

    return { identity: [state.type, this._resolveIpAddress({ state })].join('|') }
  }
}
