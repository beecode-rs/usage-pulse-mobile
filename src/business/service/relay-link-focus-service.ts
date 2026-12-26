import { Alert } from 'react-native'

import { RelayLinkService } from '@/business/service/relay-link-service'
import { relayLinkPromptUtil } from '@/business/util/relay-link-prompt-util'

export const relayLinkFocusService = {
  openSessionInRelay: async (params: { relayLink: string | undefined }): Promise<void> => {
    const { relayLink } = params

    if (relayLink === undefined) {
      Alert.alert(
        'Cannot open Relay',
        'Relay cannot locate this session yet. It needs the machine it runs on, which an up-to-date Usage Pulse desktop app reports.',
        [{ text: 'OK' }],
      )
      return
    }

    const outcome = await new RelayLinkService().openRelayLink({ url: relayLink })
    relayLinkPromptUtil.presentOpenFailure({ outcome })
  },
}
