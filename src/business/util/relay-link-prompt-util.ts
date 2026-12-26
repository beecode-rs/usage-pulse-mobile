import * as Linking from 'expo-linking'
import { Alert } from 'react-native'

import { RelayLinkOutcomeMapper } from '@/business/enum/relay-link-outcome-mapper-enum'
import { constant } from '@/util/constant'

export const relayLinkPromptUtil = {
  presentOpenFailure: (params: { outcome: RelayLinkOutcomeMapper }): void => {
    const { outcome } = params

    switch (outcome) {
      case RelayLinkOutcomeMapper.FAILED: {
        Alert.alert('Could not open Relay', 'Relay could not be opened. Try again.', [{ text: 'OK' }])
        return
      }
      case RelayLinkOutcomeMapper.NOT_INSTALLED: {
        Alert.alert('Relay is not installed', 'Install Relay to open the session in its terminal.', [
          { style: 'cancel', text: 'Cancel' },
          {
            onPress: () => {
              void Linking.openURL(constant.relay.installUrl).catch(() => {
                return undefined
              })
            },
            text: 'Install',
          },
        ])
        return
      }
      case RelayLinkOutcomeMapper.OPENED: {
        return
      }
      default: {
        throw new Error('unsupported relay link outcome')
      }
    }
  },
}
