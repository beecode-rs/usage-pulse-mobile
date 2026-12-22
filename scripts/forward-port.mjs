import { connect, createServer } from 'node:net'
import { networkInterfaces } from 'node:os'

const listenHost = '0.0.0.0'

const [targetHost, portArgument] = process.argv.slice(2)
const port = Number(portArgument)

if (!targetHost || !Number.isInteger(port) || port < 1 || port > 65535) {
  console.error('Usage: node ./scripts/forward-port.mjs <target-host> <port>')
  process.exit(1)
}

const listOwnAddresses = () => {
  return Object.values(networkInterfaces())
    .flat()
    .filter((entry) => {
      return entry.family === 'IPv4'
    })
    .map((entry) => {
      return entry.address
    })
}

const forwardConnection = (client) => {
  if (!listOwnAddresses().includes(client.remoteAddress)) {
    console.error(`rejected ${client.remoteAddress}: only this machine and its emulators may connect`)
    client.destroy()
    return
  }

  const upstream = connect({ host: targetHost, port })

  client.on('error', () => {
    upstream.destroy()
  })
  client.on('close', () => {
    upstream.destroy()
  })
  upstream.on('error', (error) => {
    console.error(`cannot reach ${targetHost}:${port}: ${error.message}`)
    client.destroy()
  })
  upstream.on('close', () => {
    client.destroy()
  })

  client.pipe(upstream)
  upstream.pipe(client)
}

const server = createServer(forwardConnection)

server.on('error', (error) => {
  console.error(`cannot listen on ${listenHost}:${port}: ${error.message}`)
  process.exit(1)
})

server.listen({ host: listenHost, port }, () => {
  console.log(`forwarding ${listenHost}:${port} to ${targetHost}:${port}`)
  for (const address of listOwnAddresses()) {
    console.log(`listening on ${address}:${port}`)
  }
})
