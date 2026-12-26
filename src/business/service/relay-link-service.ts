import * as Linking from 'expo-linking'

import { RelayLinkOutcomeMapper } from '@/business/enum/relay-link-outcome-mapper-enum'
import { relayLinkUtil } from '@/util/relay-link-util'

export class RelayLinkService {
  async openRelayLink(params: { url: string }): Promise<RelayLinkOutcomeMapper> {
    const { url } = params

    const arrivalUrl = relayLinkUtil.resolveArrivalUrl({ nowMs: Date.now(), url })
    const isKnownToBeMissing = await this._isKnownToBeMissing({ url: arrivalUrl })
    if (isKnownToBeMissing) {
      return RelayLinkOutcomeMapper.NOT_INSTALLED
    }

    try {
      await Linking.openURL(arrivalUrl)
      return RelayLinkOutcomeMapper.OPENED
    } catch {
      return RelayLinkOutcomeMapper.FAILED
    }
  }

  protected async _isKnownToBeMissing(params: { url: string }): Promise<boolean> {
    const { url } = params

    try {
      const isOpenable = await Linking.canOpenURL(url)
      return !isOpenable
    } catch {
      return false
    }
  }
}
