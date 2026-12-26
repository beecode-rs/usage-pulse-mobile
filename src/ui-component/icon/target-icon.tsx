import { type ReactElement } from 'react'
import Svg, { Circle, Path } from 'react-native-svg'

import { constant } from '@/util/constant'

export const TargetIcon = (props: { color: string; size?: number }): ReactElement => {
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
      <Circle cx="12" cy="12" r="3" />
      <Path d="M3 7V5a2 2 0 0 1 2-2h2" />
      <Path d="M17 3h2a2 2 0 0 1 2 2v2" />
      <Path d="M21 17v2a2 2 0 0 1-2 2h-2" />
      <Path d="M7 21H5a2 2 0 0 1-2-2v-2" />
    </Svg>
  )
}
