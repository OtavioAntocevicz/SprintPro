import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from 'react'
import { usePasteFiles } from '../hooks/usePasteFiles'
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

/** Miniatura que busca a imagem com o token (a rota exige Authorization). */
function SavedTile({
  taskId,
  attachment,
  canRemove,
  onRemove,
}: {
  taskId: string
  attachment: TaskAttachment
  canRemove: boolean
  onRemove: () => void
}) {
  const [url, setUrl] = useState<string>()
  const [removing, setRemoving] = useState(false)
  const isImage = isImageType(attachment.mimeType)

  useEffect(() => {
    if (!isImage) return
    let alive = true
    let objectUrl: string | undefined
    fetchTaskAttachmentBlob(taskId, attachment.id)
      .then((blob) => {
        objectUrl = URL.createObjectURL(blob)
        if (alive) setUrl(objectUrl)
        else URL.revokeObjectURL(objectUrl)
      })
      .catch(() => undefined)
    return () => {
      alive = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [taskId, attachment.id, isImage])

  async function open() {
    // Abre a aba já (evita bloqueio de pop-up) e preenche quando o arquivo chegar.
    const win = window.open('', '_blank')
    try {
      const blob = await fetchTaskAttachmentBlob(taskId, attachment.id)
      const blobUrl = URL.createObjectURL(blob)
      if (isImage || attachment.mimeType === 'application/pdf') {
        if (win) win.location.href = blobUrl
        else window.location.href = blobUrl
      } else {
        win?.close()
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

  return (
    <Tile
      name={attachment.fileName}
      meta={formatBytes(attachment.sizeBytes)}
      previewUrl={url}
      onOpen={() => void open()}
      disabled={removing}
      removeLabel={`Excluir ${attachment.fileName}`}
      onRemove={
        canRemove
          ? async () => {
              if (!window.confirm(`Excluir o anexo "${attachment.fileName}"?`)) return
              setRemoving(true)
              try {
                await deleteTaskAttachment(taskId, attachment.id)
                onRemove()
              } finally {
                setRemoving(false)
              }
            }
          : undefined
      }
    />
  )
}

/** Anexos de uma tarefa existente: lista, envia na hora e exclui. */
export function TaskAttachmentsPanel({
  taskId,
  enabled,
  currentUserId,
  isOwner,
  onCountChange,
}: {
  taskId: string
  enabled: boolean
  currentUserId?: string
  isOwner: boolean
  onCountChange?: (count: number) => void
}) {
  const [items, setItems] = useState<TaskAttachment[]>([])
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState('')
  const [error, setError] = useState('')
  const countCb = useRef(onCountChange)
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
  usePasteFiles(enabled && !uploading, (files) => void add(files))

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
                taskId={taskId}
                attachment={att}
                canRemove={isOwner || att.uploadedBy === currentUserId}
                onRemove={() => update(items.filter((x) => x.id !== att.id))}
              />
            ))}
          </ul>
        )
      )}
    </div>
  )
}

export { PaperclipIcon }
