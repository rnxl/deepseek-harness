import { access, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { constants } from 'node:fs'

const contextWindow = 16384

async function ollama(endpoint, options) {
  const response = await fetch(endpoint, {
    ...options,
    redirect: 'error',
    signal: AbortSignal.timeout(10_000),
  })
  if (!response.ok) throw new Error(`Ollama returned HTTP ${response.status} for ${endpoint.pathname}`)
  return response.json()
}

async function discoverModels(host) {
  const listing = await ollama(new URL('/api/tags', host))
  if (!Array.isArray(listing?.models)) throw new Error('Ollama returned an invalid model list')
  const names = new Set(listing.models.map(model => model?.name))
  const models = []
  for (const id of names) {
    if (typeof id !== 'string' || id.length === 0) throw new Error('Ollama returned an invalid model name')
    const details = await ollama(new URL('/api/show', host), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ model: id }),
    })
    const capabilities = details?.capabilities
    if (!Array.isArray(capabilities)) {
      throw new Error(`Ollama did not report capabilities for ${id}. Update Ollama and retry.`)
    }
    if (!capabilities.includes('tools')) continue
    // Cloud aliases run outside the local Ollama host.
    if (details.remote_host || details.remote_model || id.endsWith(':cloud')) continue
    const contextOverride = typeof details.parameters === 'string'
      ? details.parameters.match(/^num_ctx\s+(\d+)[ \t]*$/m)?.[1]
      : undefined
    if (contextOverride !== undefined && Number(contextOverride) < contextWindow) {
      console.warn(`${id} sets num_ctx to ${contextOverride}. Use a larger-context Ollama tag for Harness tasks.`)
    }
    models.push({ id, input: capabilities.includes('vision') ? ['text', 'image'] : ['text'] })
  }
  if (models.length === 0) throw new Error('No installed local Ollama models advertise tool calling')
  return models
}

async function main() {
  const [output, executable, ...extra] = process.argv.slice(2)
  if (!output || !executable || extra.length > 0) {
    throw new Error('Usage: node generate.mjs <patch.yml> <path-to-open-computer-use-executable>')
  }
  const command = resolve(executable)
  await access(command, process.platform === 'win32' ? constants.F_OK : constants.X_OK)

  const address = process.env.OLLAMA_HOST ?? '127.0.0.1:11434'
  const host = new URL(address.includes('://') ? address : `http://${address}`)
  if (host.protocol !== 'http:' || !['127.0.0.1', '[::1]', 'localhost'].includes(host.hostname)
    || host.username || host.password || host.pathname !== '/' || host.search || host.hash) {
    throw new Error('OLLAMA_HOST must be a loopback HTTP origin such as http://127.0.0.1:11434')
  }
  const models = await discoverModels(host)
  const patch = [{
    insert: [
      {
        id: 'ollama-local',
        name: '@deepseek-ai/dsh-llm-pi-ai/provider',
        config: {
          provider: 'ollama-local',
          displayName: 'Ollama (local)',
          api: 'openai-completions',
          baseURL: new URL('/v1', host).href,
          headers: { Authorization: 'Bearer ollama' },
          defaultContextWindow: contextWindow,
          defaultMaxTokens: 4096,
          compat: {
            supportsStore: false,
            supportsDeveloperRole: false,
            supportsUsageInStreaming: false,
          },
          models,
        },
      },
      {
        id: 'mcp-open-computer-use',
        name: '@deepseek-ai/dsh-mcp-manager/server',
        config: {
          serverName: 'open_computer_use',
          transport: 'stdio',
          command,
          args: ['mcp'],
        },
      },
    ],
  }]
  // Cordis reads JSON as YAML. Exclusive creation protects existing profile patches.
  await writeFile(output, `${JSON.stringify(patch, null, 2)}\n`, { flag: 'wx' })
  console.log(`Found ${models.length} local tool-capable model(s). Wrote ${resolve(output)}`)
}

main().catch(error => {
  console.error(`Ollama computer use setup: ${error.message}`)
  process.exitCode = 1
})
