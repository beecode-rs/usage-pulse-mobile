import {
  mobileHealthResponseSchema,
  mobileStateResponseSchema,
  mobileWsMessageSchema,
  trackerHistoryResponseSchema,
} from '@/business/schema/mobile-api-schema'

const resolveSortedValue = (value: unknown): unknown => {
  if (Array.isArray(value)) {
    return value.map((item) => {
      return resolveSortedValue(item)
    })
  }

  if (value === null || typeof value !== 'object') {
    return value
  }

  const record = value as Record<string, unknown>

  return Object.keys(record)
    .sort()
    .reduce<Record<string, unknown>>((accumulator, key) => {
      return { ...accumulator, [key]: resolveSortedValue(record[key]) }
    }, {})
}

const stringifySorted = (value: unknown): string => {
  return JSON.stringify(resolveSortedValue(value))
}

export const mobileApiSchemaContractHarness = {
  parseHealthResponse: (params: { response: unknown }) => {
    const { response } = params
    const parsed = mobileHealthResponseSchema.safeParse(response)

    if (parsed.success) {
      return { data: parsed.data, success: true }
    }

    return { success: false }
  },
  parseStateResponse: (params: { response: unknown }) => {
    const { response } = params
    const parsed = mobileStateResponseSchema.safeParse(response)

    if (parsed.success) {
      return { data: parsed.data, success: true }
    }

    return { success: false }
  },
  parseStateResponseJson: (params: { response: unknown }) => {
    const { response } = params
    const parsed = mobileStateResponseSchema.safeParse(response)

    if (parsed.success) {
      return { dataJson: stringifySorted(parsed.data), success: true }
    }

    return { success: false }
  },
  parseTrackerHistoryResponse: (params: { response: unknown }) => {
    const { response } = params
    const parsed = trackerHistoryResponseSchema.safeParse(response)

    if (parsed.success) {
      return { data: parsed.data, success: true }
    }

    return { success: false }
  },
  parseTrackerHistoryResponseJson: (params: { response: unknown }) => {
    const { response } = params
    const parsed = trackerHistoryResponseSchema.safeParse(response)

    if (parsed.success) {
      return { dataJson: stringifySorted(parsed.data), success: true }
    }

    return { success: false }
  },
  parseWsMessage: (params: { message: unknown }) => {
    const { message } = params
    const parsed = mobileWsMessageSchema.safeParse(message)

    if (parsed.success) {
      return { data: parsed.data, success: true }
    }

    return { success: false }
  },
  parseWsMessageJson: (params: { message: unknown }) => {
    const { message } = params
    const parsed = mobileWsMessageSchema.safeParse(message)

    if (parsed.success) {
      return { dataJson: stringifySorted(parsed.data), success: true }
    }

    return { success: false }
  },
}
