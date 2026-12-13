import { type ReactElement } from 'react'
import Svg, { Path } from 'react-native-svg'

import { constant } from '@/util/constant'

export const LayersIcon = (props: { color: string; size?: number }): ReactElement => {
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
      <Path d="m12 3 9 5-9 5-9-5Z" />
      <Path d="m3 12 9 5 9-5" />
      <Path d="m3 16 9 5 9-5" />
    </Svg>
  )
}
