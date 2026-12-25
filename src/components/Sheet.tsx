import { X } from 'lucide-react'
import { type ReactNode, useEffect, useRef } from 'react'

export function Sheet({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    if (!dialog.open) dialog.showModal()
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = ''
    }
  }, [])
  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-label={label}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && ref.current.close()}
    >
      <div className="sheet-body">
        <button type="button" className="icon-button sheet-close" aria-label="Close" onClick={() => ref.current?.close()}>
          <X size={20} />
        </button>
        {children}
      </div>
    </dialog>
  )
}
