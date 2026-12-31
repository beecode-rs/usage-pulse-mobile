import { UsageWindowKindMapper } from '@/business/enum/usage-window-kind-mapper-enum'
import { constant } from '@/util/constant'

export const usageWindowKindService = {
  resolveKind: (params: { label: string }): UsageWindowKindMapper | undefined => {
    const { label } = params

    return Object.values(UsageWindowKindMapper).find((windowKind) => {
      return constant.usageWindowKind.labels[windowKind] === label
    })
  },

  resolveKindByValue: (params: { value: string }): UsageWindowKindMapper | undefined => {
    const { value } = params

    return Object.values(UsageWindowKindMapper).find((windowKind) => {
      return windowKind === value
    })
  },

  resolveLabel: (params: { windowKind: UsageWindowKindMapper }): string => {
    const { windowKind } = params

    return constant.usageWindowKind.labels[windowKind]
  },
}
