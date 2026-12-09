/** Regras de anexos — espelham api/_lib/attachments.mjs. */
export const MAX_ATTACHMENT_BYTES = 4 * 1024 * 1024
export const MAX_ATTACHMENTS_PER_TASK = 10

export const ALLOWED_ATTACHMENT_TYPES = [
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
  'application/pdf',
  'text/plain',
  'text/csv',
  'application/zip',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
]

/** Valor para o atributo `accept` do input de arquivo. */
export const ATTACHMENT_ACCEPT = [
  ...ALLOWED_ATTACHMENT_TYPES,
  '.png',
  '.jpg',
  '.jpeg',
  '.gif',
  '.webp',
  '.pdf',
  '.txt',
  '.csv',
  '.zip',
  '.docx',
  '.xlsx',
].join(',')

export function isImageType(mime: string) {
  return mime.startsWith('image/')
}

export function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`
}

/** Prints colados chegam como "image.png"; dá um nome mais útil com data/hora. */
export function namePastedFile(file: File, index = 0): File {
  const generic = !file.name || /^image\.(png|jpe?g|gif|webp)$/i.test(file.name)
  if (!generic) return file
  const ext = (file.type.split('/')[1] || 'png').replace('jpeg', 'jpg')
  const stamp = new Date().toISOString().slice(0, 19).replace('T', '_').replace(/:/g, '-')
  const suffix = index ? `-${index + 1}` : ''
  return new File([file], `print_${stamp}${suffix}.${ext}`, { type: file.type })
}

/**
 * Valida uma lista de novos arquivos contra os limites.
 * Devolve os aceitos e uma mensagem de erro (se algum foi recusado).
 */
export function validateAttachmentFiles(
  incoming: File[],
  alreadyCount: number,
): { accepted: File[]; error: string } {
  const accepted: File[] = []
  const problems: string[] = []
  for (const file of incoming) {
    if (alreadyCount + accepted.length >= MAX_ATTACHMENTS_PER_TASK) {
      problems.push(`limite de ${MAX_ATTACHMENTS_PER_TASK} anexos por tarefa`)
      break
    }
    if (!ALLOWED_ATTACHMENT_TYPES.includes(file.type)) {
      problems.push(`"${file.name}" tem um tipo não permitido`)
      continue
    }
    if (file.size > MAX_ATTACHMENT_BYTES) {
      problems.push(`"${file.name}" passa de 4 MB`)
      continue
    }
    if (file.size === 0) {
      problems.push(`"${file.name}" está vazio`)
      continue
    }
    accepted.push(file)
  }
  return {
    accepted,
    error: problems.length ? `Não anexado: ${problems.join('; ')}.` : '',
  }
}

/** Extrai arquivos de um evento de colar (Ctrl+V). */
export function filesFromClipboard(data: DataTransfer | null): File[] {
  if (!data) return []
  const files: File[] = []
  for (const item of Array.from(data.items ?? [])) {
    if (item.kind === 'file') {
      const f = item.getAsFile()
      if (f) files.push(f)
    }
  }
  if (!files.length && data.files?.length) files.push(...Array.from(data.files))
  return files.map((f, i) => namePastedFile(f, i))
}
