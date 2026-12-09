import { AwsClient } from 'aws4fetch'

/**
 * Armazenamento dos anexos no Cloudflare R2 (API compatível com S3).
 *
 * Liga sozinho quando as variáveis abaixo existem; sem elas os anexos
 * continuam indo para o Postgres (coluna `data`), como antes.
 *   R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY
 *   R2_BUCKET   (padrão: sprintpro-anexos)
 *   R2_ENDPOINT (opcional; padrão https://<R2_ACCOUNT_ID>.r2.cloudflarestorage.com)
 */
function readConfig(env = process.env) {
  const accountId = env.R2_ACCOUNT_ID?.trim()
  const accessKeyId = env.R2_ACCESS_KEY_ID?.trim()
  const secretAccessKey = env.R2_SECRET_ACCESS_KEY?.trim()
  const endpoint =
    env.R2_ENDPOINT?.trim().replace(/\/$/, '') ||
    (accountId ? `https://${accountId}.r2.cloudflarestorage.com` : '')
  if (!endpoint || !accessKeyId || !secretAccessKey) return null
  return {
    endpoint,
    bucket: env.R2_BUCKET?.trim() || 'sprintpro-anexos',
    client: new AwsClient({ accessKeyId, secretAccessKey, service: 's3', region: 'auto' }),
  }
}

let cached
function config() {
  if (cached === undefined) cached = readConfig()
  return cached
}

/** Para testes: relê as variáveis de ambiente. */
export function resetStorageConfig() {
  cached = undefined
}

export function isR2Enabled() {
  return Boolean(config())
}

function objectUrl(key) {
  const c = config()
  const path = key.split('/').map(encodeURIComponent).join('/')
  return `${c.endpoint}/${encodeURIComponent(c.bucket)}/${path}`
}

async function r2Fetch(method, key, init = {}) {
  const c = config()
  if (!c) throw new Error('R2 não configurado.')
  return c.client.fetch(objectUrl(key), { method, ...init })
}

export async function putObject(key, body, contentType) {
  const res = await r2Fetch('PUT', key, {
    body,
    headers: { 'Content-Type': contentType, 'Content-Length': String(body.length) },
  })
  if (!res.ok) {
    throw new Error(`R2 PUT ${res.status}: ${(await res.text().catch(() => '')).slice(0, 200)}`)
  }
}

/** Devolve o conteúdo do objeto, ou null se ele não existir. */
export async function getObject(key) {
  const res = await r2Fetch('GET', key)
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`R2 GET ${res.status}`)
  return Buffer.from(await res.arrayBuffer())
}

export async function deleteObject(key) {
  const res = await r2Fetch('DELETE', key)
  if (!res.ok && res.status !== 404) throw new Error(`R2 DELETE ${res.status}`)
}

/** Apaga vários objetos sem derrubar a requisição (falha só vai para o log). */
export async function deleteObjectsQuietly(keys) {
  if (!keys.length || !isR2Enabled()) return
  await Promise.all(
    keys.map((key) =>
      deleteObject(key).catch((err) => console.error('[R2] Falha ao apagar', key, err?.message || err)),
    ),
  )
}
