import { type ReactElement, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import Svg, { Circle, G, Line, Polyline, Rect, Text } from 'react-native-svg'

import { useTheme } from '@/business/hook/use-theme'
import { type UsageHistorySampleModel } from '@/business/model/usage-history-model'
import { constant } from '@/util/constant'
import { UsageHistoryChartUtil } from '@/util/usage-history-chart-util'

export const HistoryChart = (props: {
  samples: UsageHistorySampleModel[]
  windowEndAt: number
  windowStartAt: number
}): ReactElement => {
  const { samples, windowEndAt, windowStartAt } = props
  const theme = useTheme()
  const [area, setArea] = useState({ height: 0, width: 0 })
  const [tappedSampleIndex, setTappedSampleIndex] = useState<number | undefined>(undefined)
  const [tappedTimeMarkIndex, setTappedTimeMarkIndex] = useState<number | undefined>(undefined)
  const { hoveredPointRadiusPx, hoverHitRadiusPx, pointRadiusPx, popup, widthPx } = constant.usageHistory.chart
  const { plotHeightPx, transform, viewBox } = new UsageHistoryChartUtil().resolveRotatedFrame({
    areaHeightPx: area.height,
    areaWidthPx: area.width,
  })
  const usageHistoryChartUtil = new UsageHistoryChartUtil({ heightPx: plotHeightPx })
  const plot = usageHistoryChartUtil.resolvePlot({ samples, windowEndAt, windowStartAt })
  const points = plot.points
  const gridLinePercents = usageHistoryChartUtil.resolveGridLinePercents()
  const gridLineXs = usageHistoryChartUtil.resolveGridLineXs()
  const gridLineYs = usageHistoryChartUtil.resolveGridLineYs()
  const timeMarks = usageHistoryChartUtil.resolveTimeMarks({ windowEndAt, windowStartAt })
  const timeMarkSpacingPx = usageHistoryChartUtil.resolveTimeMarkSpacingPx({ windowEndAt, windowStartAt })
  const tappedSample = samples[tappedSampleIndex ?? -1]
  const tappedTimeMark = timeMarks[tappedTimeMarkIndex ?? -1]
  // The lines of the popups, empty while no popup shows.
  const percentText = tappedSample === undefined ? '' : `${String(tappedSample.usedPercent)}%`
  const sampleTimeText =
    tappedSample === undefined ? '' : usageHistoryChartUtil.resolvePopupTimeText({ sample: tappedSample, samples })
  const timeMarkText = tappedTimeMark?.popupText ?? ''
  const popupWidthPx = usageHistoryChartUtil.resolvePopupWidthPx({ texts: [percentText, sampleTimeText] })
  const popupPosition = usageHistoryChartUtil.resolvePopupPosition({ points, popupWidthPx, tappedSampleIndex })
  const timeMarkPopupWidthPx = usageHistoryChartUtil.resolvePopupWidthPx({ texts: [timeMarkText] })
  const timeMarkPopupPosition = usageHistoryChartUtil.resolveTimeMarkPopupPosition({
    popupWidthPx: timeMarkPopupWidthPx,
    tappedTimeMarkIndex,
    timeMarks,
  })

  // A tap on the plot picks a sample, a tap under it on the time axis picks a mark; never both at once.
  const handleSamplePress = (index: number): void => {
    setTappedTimeMarkIndex(undefined)
    setTappedSampleIndex(index)
  }

  const handleTimeMarkPress = (index: number): void => {
    setTappedSampleIndex(undefined)
    setTappedTimeMarkIndex(index)
  }

  const clearTap = (): void => {
    setTappedSampleIndex(undefined)
    setTappedTimeMarkIndex(undefined)
  }

  return (
    <View
      onLayout={(event) => {
        const { height, width } = event.nativeEvent.layout
        setArea({ height, width })
      }}
      style={styles.area}
    >
      <Svg height={area.height} viewBox={viewBox} width={area.width}>
        <G transform={transform}>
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
          {timeMarks.map((timeMark, index) => {
            // A tapped mark and its number stand out in the primary ink, like a hovered mark on the desktop.
            const markColor = index === tappedTimeMarkIndex ? theme.text : theme.muted

            return (
              <G key={index}>
                <Line stroke={markColor} x1={timeMark.x} x2={timeMark.x} y1={timeMark.y1} y2={timeMark.y2} />
                {timeMark.isLabelled && (
                  <Text
                    alignmentBaseline="middle"
                    fill={markColor}
                    fontSize={10}
                    textAnchor="middle"
                    x={timeMark.x}
                    y={timeMark.labelY}
                  >
                    {timeMark.label}
                  </Text>
                )}
              </G>
            )
          })}
          {plot.lines.map((line, index) => {
            return (
              <Polyline
                fill="none"
                key={index}
                points={usageHistoryChartUtil.resolvePointsAttribute({ points: line.points })}
                stroke={usageHistoryChartUtil.resolveLineStrokeColor({ theme, tone: line.tone })}
                strokeDasharray={line.isImaginary ? [2, 3] : undefined}
                strokeOpacity={line.isImaginary ? 0.6 : 1}
                strokeWidth={2}
              />
            )
          })}
          {points.map((point, index) => {
            const isTapped = index === tappedSampleIndex

            return (
              <Circle
                cx={point.x}
                cy={point.y}
                fill={isTapped ? theme.text : theme.accent}
                key={index}
                r={isTapped ? hoveredPointRadiusPx : pointRadiusPx}
              />
            )
          })}
          {plot.imaginaryPoints.map((point, index) => {
            return (
              <Circle
                cx={point.x}
                cy={point.y}
                fill={theme.background}
                key={index}
                r={pointRadiusPx}
                stroke={theme.accent}
                strokeWidth={1}
              />
            )
          })}
          {popupPosition !== undefined && tappedSample !== undefined && (
            <G x={popupPosition.x} y={popupPosition.y}>
              <Rect
                fill={theme.card}
                height={popup.heightPx}
                rx={popup.cornerRadiusPx}
                stroke={theme.hairline}
                width={popupWidthPx}
              />
              <Text
                alignmentBaseline="middle"
                fill={theme.text}
                fontSize={10}
                fontWeight="600"
                x={popup.paddingPx}
                y={popup.percentLineYPx}
              >
                {percentText}
              </Text>
              <Text
                alignmentBaseline="middle"
                fill={theme.muted}
                fontSize={10}
                x={popup.paddingPx}
                y={popup.timeLineYPx}
              >
                {sampleTimeText}
              </Text>
            </G>
          )}
          {timeMarkPopupPosition !== undefined && tappedTimeMark !== undefined && (
            <G x={timeMarkPopupPosition.x} y={timeMarkPopupPosition.y}>
              <Rect
                fill={theme.card}
                height={popup.timeMarkHeightPx}
                rx={popup.cornerRadiusPx}
                stroke={theme.hairline}
                width={timeMarkPopupWidthPx}
              />
              <Text
                alignmentBaseline="middle"
                fill={theme.muted}
                fontSize={10}
                x={popup.paddingPx}
                y={popup.timeMarkLineYPx}
              >
                {timeMarkText}
              </Text>
            </G>
          )}
          {/* The tap targets are drawn last: react-native-svg hit-tests its shapes in z-order, the last one wins. */}
          <Rect fill="transparent" height={plotHeightPx} onPress={clearTap} width={widthPx} x={0} y={0} />
          {points.map((point, index) => {
            return (
              <Circle
                cx={point.x}
                cy={point.y}
                fill="transparent"
                key={index}
                onPress={() => {
                  handleSamplePress(index)
                }}
                r={hoverHitRadiusPx}
              />
            )
          })}
          {timeMarks.map((timeMark, index) => {
            return (
              <Rect
                fill="transparent"
                height={plotHeightPx - timeMark.y1}
                key={index}
                onPress={() => {
                  handleTimeMarkPress(index)
                }}
                width={timeMarkSpacingPx}
                x={timeMark.x - timeMarkSpacingPx / 2}
                y={timeMark.y1}
              />
            )
          })}
        </G>
      </Svg>
    </View>
  )
}

const styles = StyleSheet.create({
  area: {
    flex: 1,
  },
})
