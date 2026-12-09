import { useEffect, useRef } from 'react'
import { filesFromClipboard } from '../utils/attachments'

/**
 * Enquanto `enabled`, captura Ctrl+V / Cmd+V de arquivos (ex.: print da tela)
 * em qualquer lugar da página. Texto colado segue normal.
 */
export function usePasteFiles(enabled: boolean, onFiles: (files: File[]) => void) {
  const cb = useRef(onFiles)
  useEffect(() => {
    cb.current = onFiles
  }, [onFiles])

  useEffect(() => {
    if (!enabled) return
    function onPaste(event: ClipboardEvent) {
      const files = filesFromClipboard(event.clipboardData)
      if (!files.length) return
      event.preventDefault()
      cb.current(files)
    }
    document.addEventListener('paste', onPaste)
    return () => document.removeEventListener('paste', onPaste)
  }, [enabled])
}
