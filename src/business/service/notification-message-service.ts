import { type MobileWsMessage } from '@/business/model/mobile-api-model'
import { type WsNotificationMessage } from '@/business/model/ws-client-model'

export const notificationMessageService = {
  resolveNotificationMessageIfExists: (params: { message: MobileWsMessage }): WsNotificationMessage | undefined => {
    const { message } = params

    switch (message.type) {
      case 'session-finished': {
        return message
      }
      case 'session-waiting': {
        return message
      }
      case 'usage-warning': {
        return message
      }
      default: {
        return undefined
      }
    }
  },
}
