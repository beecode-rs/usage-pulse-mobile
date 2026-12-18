import { type ReactElement } from 'react'
import Svg, { Path } from 'react-native-svg'

import { constant } from '@/util/constant'

export const ZapIcon = (props: { color: string; size?: number }): ReactElement => {
  const { color, size } = props
  const iconSize = size ?? constant.icon.defaultSizePx

  return (
    <Svg
      fill="none"
      height={iconSize}
      stroke={color}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
      viewBox="0 0 24 24"
      width={iconSize}
    >
      <Path d="M13 2 3 14 12 14 11 22 21 10 12 10 13 2z" />
    </Svg>
  )
}
