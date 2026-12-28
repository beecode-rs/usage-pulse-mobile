import { type ReactElement } from 'react'
import { StyleSheet, Text, View } from 'react-native'

import { useTheme } from '@/business/hook/use-theme'
import { type ThemePalette } from '@/business/model/theme-model'

export const CommonEmptyBox = (props: { label: string }): ReactElement => {
  const { label } = props
  const theme = useTheme()
  const styles = createStyles({ theme })

  return (
    <View style={styles.box}>
      <Text style={styles.label}>{label}</Text>
    </View>
  )
}

const createStyles = (params: { theme: ThemePalette }) => {
  const { theme } = params
  return StyleSheet.create({
    box: {
      alignItems: 'center',
      backgroundColor: theme.card,
      borderColor: theme.hairline,
      borderRadius: 12,
      borderWidth: 1,
      gap: 8,
      padding: 24,
    },
    label: {
      color: theme.muted,
      fontSize: 13,
      textAlign: 'center',
    },
  })
}
