export const deepEqualUtil = {
  isEqual(params: { left: unknown; right: unknown }): boolean {
    const { left, right } = params

    if (Object.is(left, right)) {
      return true
    }

    if (!(left instanceof Object) || !(right instanceof Object) || Array.isArray(left) !== Array.isArray(right)) {
      return false
    }

    const leftRecord = left as Record<string, unknown>
    const rightRecord = right as Record<string, unknown>
    const keys = [...new Set([...Object.keys(leftRecord), ...Object.keys(rightRecord)])]

    if (Array.isArray(left) && leftRecord.length !== rightRecord.length) {
      return false
    }

    return keys.every((key) => {
      return deepEqualUtil.isEqual({ left: leftRecord[key], right: rightRecord[key] })
    })
  },
}
