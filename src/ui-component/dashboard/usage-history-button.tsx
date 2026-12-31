import { type ReactElement } from 'react'
import { Pressable, StyleSheet } from 'react-native'

import { useTheme } from '@/business/hook/use-theme'
import { type ThemePalette } from '@/business/model/theme-model'
import { ChartIcon } from '@/ui-component/icon/chart-icon'
import { constant } from '@/util/constant'

export const UsageHistoryButton = (props: { label: string; onPress: () => void }): ReactElement => {
  const { label, onPress } = props
  const theme = useTheme()
  const styles = createStyles({ theme })

  return (
    <Pressable
      accessibilityLabel={`Show ${label} history`}
      accessibilityRole="button"
      hitSlop={8}
      onPress={onPress}
      style={styles.button}
    >
      <ChartIcon color={theme.muted} size={constant.icon.historySizePx} />
    </Pressable>
  )
}

const createStyles = (params: { theme: ThemePalette }) => {
  const { theme } = params
  return StyleSheet.create({
    button: {
      alignItems: 'center',
      backgroundColor: theme.subtleTint,
      borderRadius: 6,
      justifyContent: 'center',
      padding: 4,
    },
  })
}
