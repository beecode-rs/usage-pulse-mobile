import * as Notifications from 'expo-notifications'
import { useEffect, useRef } from 'react'

import { RelayLinkOutcomeMapper } from '@/business/enum/relay-link-outcome-mapper-enum'
import { RelayLinkService } from '@/business/service/relay-link-service'
import { notificationResponseUtil } from '@/business/util/notification-response-util'
import { relayLinkPromptUtil } from '@/business/util/relay-link-prompt-util'

export const useNotificationResponseBootstrap = (): void => {
  const response = Notifications.useLastNotificationResponse()
  const handledResponseRef = useRef<Notifications.NotificationResponse | undefined>(undefined)

  useEffect(() => {
    if (response === undefined || response === null) {
      return
    }
    if (handledResponseRef.current === response) {
      return
    }
    handledResponseRef.current = response

    const relayLink = notificationResponseUtil.resolveRelayLink({ response })
    if (relayLink === undefined) {
      Notifications.clearLastNotificationResponse()
      return
    }

    void new RelayLinkService()
      .openRelayLink({ url: relayLink })
      .then((outcome) => {
        if (outcome !== RelayLinkOutcomeMapper.OPENED) {
          relayLinkPromptUtil.presentOpenFailure({ outcome })
        }
      })
      .catch(() => {
        return undefined
      })
      .finally(() => {
        Notifications.clearLastNotificationResponse()
      })
  }, [response])
}
