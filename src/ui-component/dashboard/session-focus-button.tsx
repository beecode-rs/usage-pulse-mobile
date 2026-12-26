import { type ReactElement } from 'react'
import { Pressable, StyleSheet } from 'react-native'

import { useTheme } from '@/business/hook/use-theme'
import { TargetIcon } from '@/ui-component/icon/target-icon'

export const SessionFocusButton = (props: { label: string; onPress: () => void }): ReactElement => {
  const { label, onPress } = props
  const theme = useTheme()

  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      hitSlop={8}
      onPress={onPress}
      style={styles.button}
    >
      <TargetIcon color={theme.muted} />
    </Pressable>
  )
}

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    flexShrink: 0,
    justifyContent: 'center',
    padding: 4,
  },
})
