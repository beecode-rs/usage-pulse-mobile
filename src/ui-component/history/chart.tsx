import { type ReactElement, useState } from 'react'
import { View } from 'react-native'
import Svg, { Circle, G, Line, Polyline, Rect, Text } from 'react-native-svg'

import { useTheme } from '@/business/hook/use-theme'
import { type UsageHistorySampleModel } from '@/business/model/usage-history-model'
import { constant } from '@/util/constant'
import { timeOfDayUtil } from '@/util/time-of-day-util'
import { UsageHistoryChartUtil } from '@/util/usage-history-chart-util'

const usageHistoryChartUtil = new UsageHistoryChartUtil()

export const HistoryChart = (props: {
  samples: UsageHistorySampleModel[]
  windowEndAt: number
  windowStartAt: number
}): ReactElement => {
  const { samples, windowEndAt, windowStartAt } = props
  const theme = useTheme()
  const [tappedSampleIndex, setTappedSampleIndex] = useState<number | undefined>(undefined)
  const { heightPx, hoveredPointRadiusPx, hoverHitRadiusPx, pointRadiusPx, popup, widthPx } =
    constant.usageHistory.chart
  const points = usageHistoryChartUtil.resolvePlotPoints({ samples, windowEndAt, windowStartAt })
  const gridLinePercents = usageHistoryChartUtil.resolveGridLinePercents()
  const gridLineXs = usageHistoryChartUtil.resolveGridLineXs()
  const gridLineYs = usageHistoryChartUtil.resolveGridLineYs()
  const popupPosition = usageHistoryChartUtil.resolvePopupPosition({ points, tappedSampleIndex })
  const tappedSample = samples[tappedSampleIndex ?? -1]

  return (
    <View>
      <Svg height={heightPx} viewBox={`0 0 ${String(widthPx)} ${String(heightPx)}`} width="100%">
        {gridLineYs.map((gridLineY, index) => {
          return (
            <G key={gridLinePercents[index]}>
              <Line stroke={theme.hairline} x1={gridLineXs.x1} x2={gridLineXs.x2} y1={gridLineY} y2={gridLineY} />
              <Text
                alignmentBaseline="middle"
                fill={theme.muted}
                fontSize={10}
                textAnchor="end"
                x={gridLineXs.labelX}
                y={gridLineY}
              >
                {`${String(gridLinePercents[index])}%`}
              </Text>
            </G>
          )
        })}
        <Polyline
          fill="none"
          points={usageHistoryChartUtil.resolvePointsAttribute({ points })}
          stroke={theme.accent}
          strokeWidth={2}
        />
        {points.map((point, index) => {
          const isTapped = index === tappedSampleIndex

          return (
            <G key={index}>
              <Circle
                cx={point.x}
                cy={point.y}
                fill={theme.accent}
                r={isTapped ? hoveredPointRadiusPx : pointRadiusPx}
              />
              <Circle
                cx={point.x}
                cy={point.y}
                fill="transparent"
                onPress={() => {
                  setTappedSampleIndex(index)
                }}
                r={hoverHitRadiusPx}
              />
            </G>
          )
        })}
        {popupPosition !== undefined && tappedSample !== undefined && (
          <G x={popupPosition.x} y={popupPosition.y}>
            <Rect
              fill={theme.card}
              height={popup.heightPx}
              rx={popup.cornerRadiusPx}
              stroke={theme.hairline}
              width={popup.widthPx}
            />
            <Text
              alignmentBaseline="middle"
              fill={theme.text}
              fontSize={10}
              fontWeight="600"
              x={popup.paddingPx}
              y={popup.percentLineYPx}
            >
              {`${String(tappedSample.usedPercent)}%`}
            </Text>
            <Text alignmentBaseline="middle" fill={theme.muted} fontSize={10} x={popup.paddingPx} y={popup.timeLineYPx}>
              {timeOfDayUtil.formatHourMinute({ atMs: tappedSample.fetchedAt })}
            </Text>
          </G>
        )}
      </Svg>
    </View>
  )
}
