import * as Notifications from 'expo-notifications'
import { vi } from 'vitest'

import { notificationResponseUtil } from '@/business/util/notification-response-util'

vi.mock('expo-notifications', () => {
  return {
    DEFAULT_ACTION_IDENTIFIER: 'expo.modules.notifications.actions.DEFAULT',
  }
})

const categoryActionIdentifier = 'mark-read'

export const notificationResponseUtilContractHarness = {
  resolveRelayLink: (params: { data?: Record<string, unknown>; isDefaultAction: boolean }): string | undefined => {
    return notificationResponseUtil.resolveRelayLink({
      response: {
        actionIdentifier: params.isDefaultAction ? Notifications.DEFAULT_ACTION_IDENTIFIER : categoryActionIdentifier,
        notification: {
          date: 1700000000000,
          request: {
            content: {
              body: 'fix-login (bug)\n/home/milos/code/usage-pulse',
              categoryIdentifier: null,
              data: params.data,
              sound: 'custom',
              subtitle: null,
              title: '✅ Finished',
            },
            identifier: 'session-session-1',
            trigger: null,
          },
        },
      },
    })
  },
}
