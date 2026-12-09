import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

export type LightboxImage = {
  id: string
  url: string
  fileName: string
}

type Props = {
  images: LightboxImage[]
  index: number
  onIndexChange: (index: number) => void
  onClose: () => void
}

function IconButton({
  label,
  onClick,
  children,
  className = '',
}: {
  label: string
  onClick: () => void
  children: React.ReactNode
  className?: string
}) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation()
        onClick()
      }}
      aria-label={label}
      title={label}
      className={`grid h-10 w-10 shrink-0 place-items-center rounded-full bg-black/60 text-white ring-1 ring-white/25 transition hover:bg-black/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 ${className}`}
    >
      {children}
    </button>
  )
}

/**
 * Visualizador de imagens em tela cheia (por cima de qualquer modal).
 * Setas/teclado/arrastar navegam, clique na imagem alterna o zoom, Esc fecha.
 */
export function AttachmentLightbox({ images, index, onIndexChange, onClose }: Props) {
  const [zoomed, setZoomed] = useState(false)
  const touchStartX = useRef<number | null>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const current = images[index]
  const many = images.length > 1

  const go = (delta: number) => {
    if (!many) return
    setZoomed(false)
    onIndexChange((index + delta + images.length) % images.length)
  }
  const goRef = useRef(go)
  const closeCb = useRef(onClose)
  useEffect(() => {
    goRef.current = go
    closeCb.current = onClose
  })

  useEffect(() => {
    // Captura antes do modal de baixo: o Esc fecha só o visualizador.
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.stopPropagation()
        event.preventDefault()
        closeCb.current()
      } else if (event.key === 'ArrowRight') {
        event.stopPropagation()
        goRef.current(1)
      } else if (event.key === 'ArrowLeft') {
        event.stopPropagation()
        goRef.current(-1)
      }
    }
    window.addEventListener('keydown', onKey, true)
    const previouslyFocused = document.activeElement as HTMLElement | null
    closeRef.current?.focus()
    return () => {
      window.removeEventListener('keydown', onKey, true)
      previouslyFocused?.focus?.()
    }
  }, [])

  if (!current) return null

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Visualizar ${current.fileName}`}
      className="fixed inset-0 z-[70] flex flex-col bg-black/90 backdrop-blur-sm"
      onMouseDown={(e) => e.stopPropagation()}
      onClick={onClose}
      onTouchStart={(e) => {
        touchStartX.current = e.touches[0]?.clientX ?? null
      }}
      onTouchEnd={(e) => {
        const start = touchStartX.current
        touchStartX.current = null
        if (start === null || zoomed) return
        const dx = (e.changedTouches[0]?.clientX ?? start) - start
        if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1)
      }}
    >
      <div
        className="flex shrink-0 items-center gap-3 px-4 py-3 text-white"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{current.fileName}</p>
          {many && (
            <p className="text-xs text-white/60">
              {index + 1} de {images.length}
            </p>
          )}
        </div>
        <a
          href={current.url}
          download={current.fileName}
          onClick={(e) => e.stopPropagation()}
          aria-label="Baixar imagem"
          title="Baixar imagem"
          className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M12 3v12m0 0-4-4m4 4 4-4M5 21h14" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </a>
        <button
          ref={closeRef}
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onClose()
          }}
          aria-label="Fechar visualização"
          title="Fechar (Esc)"
          className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/10 text-white transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M18 6 6 18M6 6l12 12" strokeLinecap="round" />
          </svg>
        </button>
      </div>

      <div className={`relative flex min-h-0 flex-1 items-center justify-center px-2 pb-4 sm:px-16 ${zoomed ? 'overflow-auto' : ''}`}>
        <img
          key={current.id}
          src={current.url}
          alt={current.fileName}
          onClick={(e) => {
            e.stopPropagation()
            setZoomed((z) => !z)
          }}
          className={
            zoomed
              ? 'm-auto max-w-none cursor-zoom-out'
              : 'max-h-full max-w-full cursor-zoom-in rounded-md object-contain shadow-2xl'
          }
        />
        {many && (
          <>
            <IconButton label="Imagem anterior" onClick={() => go(-1)} className="absolute left-2 top-1/2 -translate-y-1/2 sm:left-4">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </IconButton>
            <IconButton label="Próxima imagem" onClick={() => go(1)} className="absolute right-2 top-1/2 -translate-y-1/2 sm:right-4">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M9 18l6-6-6-6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </IconButton>
          </>
        )}
      </div>
    </div>,
    document.body,
  )
}
