import { useIsFocused, useRouter } from 'expo-router'
import { type ReactElement } from 'react'

import { SessionsScreen } from '@/ui-component/sessions/screen'

export default function SessionsRoute(): ReactElement {
  const router = useRouter()
  const isFocused = useIsFocused()

  const handleBackPress = (): void => {
    router.back()
  }

  return <SessionsScreen isFocused={isFocused} onBackPress={handleBackPress} />
}
