import { AndroidConfig, type ConfigPlugin, withAndroidManifest } from 'expo/config-plugins'

type ManifestQuery = AndroidConfig.Manifest.ManifestQuery
type ManifestQueryIntent = NonNullable<ManifestQuery['intent']>[number]
type ManifestQueryPackage = NonNullable<ManifestQuery['package']>[number]

const withRelayQueries: ConfigPlugin = (config) => {
  return withAndroidManifest(config, (manifestConfig) => {
    const androidManifest = manifestConfig.modResults
    const [firstQuery = {}, ...otherQueries] = androidManifest.manifest.queries ?? []
    const relayIntent: ManifestQueryIntent = {
      action: [{ $: { 'android:name': 'android.intent.action.VIEW' } }],
      data: [{ $: { 'android:scheme': 'relay' } }],
    }
    const relayPackages: ManifestQueryPackage[] = [
      { $: { 'android:name': 'com.milos.becode.rs.relay' } },
      { $: { 'android:name': 'com.milos.becode.rs.relay.dev' } },
    ]
    const serializedRelayEntries = [relayIntent, ...relayPackages].map((entry) => {
      return JSON.stringify(entry)
    })
    const otherIntents = (firstQuery.intent ?? []).filter((intent) => {
      return !serializedRelayEntries.includes(JSON.stringify(intent))
    })
    const otherPackages = (firstQuery.package ?? []).filter((queryPackage) => {
      return !serializedRelayEntries.includes(JSON.stringify(queryPackage))
    })
    const queriesWithRelay = [
      { ...firstQuery, intent: [...otherIntents, relayIntent], package: [...otherPackages, ...relayPackages] },
      ...otherQueries,
    ]
    return {
      ...manifestConfig,
      modResults: { ...androidManifest, manifest: { ...androidManifest.manifest, queries: queriesWithRelay } },
    }
  })
}

export default withRelayQueries
