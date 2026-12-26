import { constant } from '@/util/constant'

export const relayLinkUtil = {
  resolveArrivalUrl: (params: { nowMs: number; url: string }): string => {
    const { nowMs, url } = params

    const arrivalQueryPart = `${constant.relay.arrivalParam}=${String(nowMs)}`
    const cwdQueryPart = `&${constant.relay.cwdParam}=`
    const cwdQueryPartIndex = url.indexOf(cwdQueryPart)

    if (cwdQueryPartIndex === -1) {
      return `${url}&${arrivalQueryPart}`
    }

    return `${url.slice(0, cwdQueryPartIndex)}&${arrivalQueryPart}${url.slice(cwdQueryPartIndex)}`
  },

  resolveRelayLink: (params: { cwd?: string; machineHostname?: string; pid?: number }): string | undefined => {
    const { cwd, machineHostname, pid } = params

    if (machineHostname === undefined || machineHostname === '') {
      return undefined
    }

    const isUsableCwd = cwd !== undefined && cwd !== ''
    const isUsablePid = pid !== undefined && Number.isInteger(pid) && pid > 0

    if (!isUsableCwd && !isUsablePid) {
      return undefined
    }

    const queryParts: string[] = []

    queryParts.push(`${constant.relay.hostnameParam}=${encodeURIComponent(machineHostname)}`)

    if (isUsablePid) {
      queryParts.push(`${constant.relay.pidParam}=${encodeURIComponent(String(pid))}`)
    }

    if (isUsableCwd) {
      queryParts.push(`${constant.relay.cwdParam}=${encodeURIComponent(cwd)}`)
    }

    return `${constant.relay.scheme}://?${queryParts.join('&')}`
  },
}
