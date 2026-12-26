import * as Notifications from 'expo-notifications'

export const notificationResponseUtil = {
  resolveRelayLink: (params: { response: Notifications.NotificationResponse }): string | undefined => {
    const { response } = params
    const { actionIdentifier, notification } = response

    if (actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) {
      return undefined
    }

    const relayLink = notification.request.content.data?.relayLink
    if (typeof relayLink !== 'string' || relayLink === '') {
      return undefined
    }
    return relayLink
  },
}
