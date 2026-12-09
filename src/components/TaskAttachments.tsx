import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent, type ReactNode } from 'react'
import { usePasteFiles } from '../hooks/usePasteFiles'
import { AttachmentLightbox, type LightboxImage } from './AttachmentLightbox'
import {
  deleteTaskAttachment,
  fetchTaskAttachmentBlob,
  fetchTaskAttachments,
  uploadTaskAttachment,
} from '../services/apiData'
import type { TaskAttachment } from '../types'
import {
  ATTACHMENT_ACCEPT,
  MAX_ATTACHMENTS_PER_TASK,
  formatBytes,
  isImageType,
  validateAttachmentFiles,
} from '../utils/attachments'

function PaperclipIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path
        d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function FileIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" strokeLinejoin="round" />
      <path d="M14 2v6h6" strokeLinejoin="round" />
    </svg>
  )
}

/** Área para escolher, arrastar ou colar arquivos. */
export function AttachmentDropArea({
  onFiles,
  disabled = false,
  busyLabel,
  count,
}: {
  onFiles: (files: File[]) => void
  disabled?: boolean
  busyLabel?: string
  count: number
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragOver, setDragOver] = useState(false)

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    setDragOver(false)
    if (disabled) return
    const files = Array.from(event.dataTransfer.files ?? [])
    if (files.length) onFiles(files)
  }

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault()
        if (!disabled) setDragOver(true)
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={onDrop}
      className={`flex flex-col items-start gap-2 rounded-card border border-dashed px-3 py-3 text-sm transition sm:flex-row sm:items-center ${
        dragOver ? 'border-focus bg-sunken' : 'border-line-strong bg-canvas'
      }`}
    >
      <button
        type="button"
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
        className="inline-flex shrink-0 items-center gap-1.5 rounded-control border border-line-strong bg-surface px-3 py-1.5 font-medium text-ink transition hover:bg-sunken disabled:opacity-60"
      >
        <PaperclipIcon />
        Anexar arquivo
      </button>
      <p className="text-xs text-ink-subtle">
        {busyLabel ?? (
          <>
            ou cole um print com <kbd className="rounded border border-line px-1 font-sans">Ctrl+V</kbd>, ou
            arraste aqui. Imagens, PDF, TXT, CSV, ZIP, DOCX, XLSX — até 4 MB ({count}/{MAX_ATTACHMENTS_PER_TASK}).
          </>
        )}
      </p>
      <input
        ref={inputRef}
        type="file"
        multiple
        accept={ATTACHMENT_ACCEPT}
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? [])
          e.target.value = ''
          if (files.length) onFiles(files)
        }}
      />
    </div>
  )
}

function Tile({
  name,
  meta,
  previewUrl,
  onOpen,
  onRemove,
  removeLabel,
  disabled,
}: {
  name: string
  meta: string
  previewUrl?: string
  onOpen?: () => void
  onRemove?: () => void
  removeLabel: string
  disabled?: boolean
}) {
  return (
    <li className="group relative w-28 shrink-0 overflow-hidden rounded-card border border-line bg-surface">
      <button
        type="button"
        onClick={onOpen}
        disabled={!onOpen}
        title={onOpen ? `Abrir ${name}` : name}
        className="block w-full text-left disabled:cursor-default"
      >
        <span className="grid h-20 w-full place-items-center overflow-hidden bg-sunken text-ink-subtle">
          {previewUrl ? (
            <img src={previewUrl} alt={name} className="h-full w-full object-cover" />
          ) : (
            <FileIcon />
          )}
        </span>
        <span className="block truncate px-2 pt-1.5 text-xs font-medium text-ink">{name}</span>
        <span className="block px-2 pb-1.5 text-[11px] text-ink-subtle">{meta}</span>
      </button>
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          disabled={disabled}
          aria-label={removeLabel}
          title={removeLabel}
          className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-full bg-black/60 text-white transition hover:bg-black/80 disabled:opacity-50"
        >
          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
            <path d="M18 6 6 18M6 6l12 12" strokeLinecap="round" />
          </svg>
        </button>
      )}
    </li>
  )
}

/**
 * Anexos ainda não enviados (formulário de nova tarefa).
 * O pai guarda os `File` e envia depois que a tarefa é criada.
 */
export function PendingAttachments({
  files,
  onChange,
  enabled,
  disabled = false,
}: {
  files: File[]
  onChange: (files: File[]) => void
  /** Liga o Ctrl+V global (só com o modal aberto). */
  enabled: boolean
  disabled?: boolean
}) {
  const [error, setError] = useState('')
  const previews = useMemo(
    () => files.map((f) => (isImageType(f.type) ? URL.createObjectURL(f) : undefined)),
    [files],
  )
  useEffect(() => () => previews.forEach((u) => u && URL.revokeObjectURL(u)), [previews])

  const add = useCallback(
    (incoming: File[]) => {
      const { accepted, error: err } = validateAttachmentFiles(incoming, files.length)
      setError(err)
      if (accepted.length) onChange([...files, ...accepted])
    },
    [files, onChange],
  )
  usePasteFiles(enabled && !disabled, add)

  return (
    <div className="space-y-2">
      <AttachmentDropArea onFiles={add} disabled={disabled} count={files.length} />
      {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
      {files.length > 0 && (
        <ul className="flex gap-2 overflow-x-auto pb-1" aria-label="Anexos a enviar">
          {files.map((file, i) => (
            <Tile
              key={`${file.name}-${i}`}
              name={file.name}
              meta={formatBytes(file.size)}
              previewUrl={previews[i]}
              disabled={disabled}
              removeLabel={`Remover ${file.name}`}
              onRemove={() => onChange(files.filter((_, j) => j !== i))}
            />
          ))}
        </ul>
      )}
    </div>
  )
}

/** Abre/baixa um anexo que não é imagem (PDF numa aba nova; o resto, download). */
async function openNonImage(taskId: string, attachment: TaskAttachment) {
  // Abre a aba já (evita bloqueio de pop-up) e preenche quando o arquivo chegar.
  const isPdf = attachment.mimeType === 'application/pdf'
  const win = isPdf ? window.open('', '_blank') : null
  try {
    const blob = await fetchTaskAttachmentBlob(taskId, attachment.id)
    const blobUrl = URL.createObjectURL(blob)
    if (isPdf) {
      if (win) win.location.href = blobUrl
      else window.location.href = blobUrl
    } else {
      const a = document.createElement('a')
      a.href = blobUrl
      a.download = attachment.fileName
      a.click()
    }
    setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000)
  } catch {
    win?.close()
  }
}

function SavedTile({
  attachment,
  previewUrl,
  canRemove,
  onOpen,
  onRemove,
}: {
  attachment: TaskAttachment
  previewUrl?: string
  canRemove: boolean
  onOpen: () => void
  onRemove: () => Promise<void>
}) {
  const [removing, setRemoving] = useState(false)
  return (
    <Tile
      name={attachment.fileName}
      meta={formatBytes(attachment.sizeBytes)}
      previewUrl={previewUrl}
      onOpen={onOpen}
      disabled={removing}
      removeLabel={`Excluir ${attachment.fileName}`}
      onRemove={
        canRemove
          ? async () => {
              if (!window.confirm(`Excluir o anexo "${attachment.fileName}"?`)) return
              setRemoving(true)
              try {
                await onRemove()
              } finally {
                setRemoving(false)
              }
            }
          : undefined
      }
    />
  )
}

/** Card grande da galeria (modo leitura, ex.: modal de anotações). */
function GalleryItem({
  attachment,
  previewUrl,
  onOpen,
}: {
  attachment: TaskAttachment
  previewUrl?: string
  onOpen: () => void
}) {
  const isImage = isImageType(attachment.mimeType)
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        title={isImage ? `Ampliar ${attachment.fileName}` : `Abrir ${attachment.fileName}`}
        className="group block w-full overflow-hidden rounded-card border border-line bg-surface text-left transition hover:border-line-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
      >
        <span className="relative grid aspect-[4/3] w-full place-items-center overflow-hidden bg-sunken text-ink-subtle">
          {isImage ? (
            previewUrl ? (
              <img
                src={previewUrl}
                alt={attachment.fileName}
                className="h-full w-full object-cover transition duration-200 group-hover:scale-[1.03]"
              />
            ) : (
              <span className="h-full w-full animate-pulse bg-sunken" aria-hidden="true" />
            )
          ) : (
            <FileIcon />
          )}
          {isImage && (
            <span className="absolute bottom-1.5 right-1.5 grid h-7 w-7 place-items-center rounded-full bg-black/55 text-white opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
          )}
        </span>
        <span className="block truncate px-2 pt-1.5 text-xs font-medium text-ink">{attachment.fileName}</span>
        <span className="block px-2 pb-1.5 text-[11px] text-ink-subtle">{formatBytes(attachment.sizeBytes)}</span>
      </button>
    </li>
  )
}

/**
 * Anexos de uma tarefa existente.
 * - padrão: lista com envio (botão/arrastar/Ctrl+V) e exclusão;
 * - `readOnly`: galeria só para ver (não aparece nada se a tarefa não tiver anexos).
 * Clicar numa imagem abre o visualizador em tela cheia.
 */
export function TaskAttachmentsPanel({
  taskId,
  enabled,
  currentUserId,
  isOwner,
  onCountChange,
  readOnly = false,
  heading,
}: {
  taskId: string
  enabled: boolean
  currentUserId?: string
  isOwner: boolean
  onCountChange?: (count: number) => void
  readOnly?: boolean
  /** Título mostrado acima da galeria no modo leitura. */
  heading?: ReactNode
}) {
  const [items, setItems] = useState<TaskAttachment[]>([])
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState('')
  const [error, setError] = useState('')
  const [urls, setUrls] = useState<Record<string, string>>({})
  const [viewerIndex, setViewerIndex] = useState<number | null>(null)
  const countCb = useRef(onCountChange)
  const urlsRef = useRef<Record<string, string>>({})
  const requested = useRef(new Set<string>())
  useEffect(() => {
    countCb.current = onCountChange
  }, [onCountChange])

  useEffect(() => {
    let alive = true
    setLoading(true)
    setError('')
    fetchTaskAttachments(taskId)
      .then((list) => alive && setItems(list))
      .catch((e) => alive && setError(e instanceof Error ? e.message : 'Falha ao carregar anexos.'))
      .finally(() => alive && setLoading(false))
    return () => {
      alive = false
    }
  }, [taskId])

  // Baixa cada imagem uma vez (a rota exige o token) e reaproveita na miniatura e no visualizador.
  useEffect(() => {
    for (const att of items) {
      if (!isImageType(att.mimeType) || requested.current.has(att.id)) continue
      requested.current.add(att.id)
      fetchTaskAttachmentBlob(taskId, att.id)
        .then((blob) => {
          const url = URL.createObjectURL(blob)
          urlsRef.current[att.id] = url
          setUrls((prev) => ({ ...prev, [att.id]: url }))
        })
        .catch(() => requested.current.delete(att.id))
    }
  }, [items, taskId])

  useEffect(
    () => () => {
      Object.values(urlsRef.current).forEach((u) => URL.revokeObjectURL(u))
    },
    [],
  )

  const update = useCallback((next: TaskAttachment[]) => {
    setItems(next)
    countCb.current?.(next.length)
  }, [])

  const add = useCallback(
    async (incoming: File[]) => {
      const { accepted, error: err } = validateAttachmentFiles(incoming, items.length)
      setError(err)
      let next = items
      for (const [i, file] of accepted.entries()) {
        setUploading(`Enviando ${i + 1} de ${accepted.length}...`)
        try {
          const saved = await uploadTaskAttachment(taskId, file)
          next = [...next, saved]
          update(next)
        } catch (e) {
          setError(e instanceof Error ? e.message : `Falha ao enviar "${file.name}".`)
        }
      }
      setUploading('')
    },
    [items, taskId, update],
  )
  usePasteFiles(!readOnly && enabled && !uploading && viewerIndex === null, (files) => void add(files))

  const images: LightboxImage[] = items
    .filter((a) => isImageType(a.mimeType) && urls[a.id])
    .map((a) => ({ id: a.id, url: urls[a.id], fileName: a.fileName }))

  function open(att: TaskAttachment) {
    if (isImageType(att.mimeType)) {
      const idx = images.findIndex((img) => img.id === att.id)
      if (idx >= 0) setViewerIndex(idx)
      return
    }
    void openNonImage(taskId, att)
  }

  async function remove(att: TaskAttachment) {
    await deleteTaskAttachment(taskId, att.id)
    const url = urlsRef.current[att.id]
    if (url) {
      URL.revokeObjectURL(url)
      delete urlsRef.current[att.id]
    }
    update(items.filter((x) => x.id !== att.id))
  }

  const viewer =
    viewerIndex !== null && images[viewerIndex] ? (
      <AttachmentLightbox
        images={images}
        index={viewerIndex}
        onIndexChange={setViewerIndex}
        onClose={() => setViewerIndex(null)}
      />
    ) : null

  if (readOnly) {
    if (loading || items.length === 0) return error ? <p className="text-xs text-red-600 dark:text-red-400">{error}</p> : null
    return (
      <div>
        {heading}
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3" aria-label="Anexos da tarefa">
          {items.map((att) => (
            <GalleryItem key={att.id} attachment={att} previewUrl={urls[att.id]} onOpen={() => open(att)} />
          ))}
        </ul>
        {viewer}
      </div>
    )
  }

  return (
    <div className="space-y-2">
      <AttachmentDropArea
        onFiles={(files) => void add(files)}
        disabled={Boolean(uploading)}
        busyLabel={uploading || undefined}
        count={items.length}
      />
      {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
      {loading ? (
        <p className="text-xs text-ink-subtle">Carregando anexos...</p>
      ) : (
        items.length > 0 && (
          <ul className="flex gap-2 overflow-x-auto pb-1" aria-label="Anexos da tarefa">
            {items.map((att) => (
              <SavedTile
                key={att.id}
                attachment={att}
                previewUrl={urls[att.id]}
                canRemove={isOwner || att.uploadedBy === currentUserId}
                onOpen={() => open(att)}
                onRemove={() => remove(att)}
              />
            ))}
          </ul>
        )
      )}
      {viewer}
    </div>
  )
}

export { PaperclipIcon }
