import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronDown, Languages, X } from 'lucide-react'

const LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'es', label: 'Español' },
]

export default function LanguagePicker({ value, onChange }) {
  const [open, setOpen] = useState(false)
  const [mounted, setMounted] = useState(false)
  const overlayRef = useRef(null)

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const selected = LANGUAGES.find((lang) => lang.code === value) || LANGUAGES[0]

  const selectLanguage = (code) => {
    onChange(code)
    setOpen(false)
  }

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 text-[12px] transition-colors"
        style={{ color: 'var(--sidebar-text)' }}
        title="Seleccionar idioma"
      >
        <span className="font-medium">{selected.label}</span>
        <ChevronDown size={13} style={{ color: 'var(--sidebar-muted)' }} />
      </button>

      {open && mounted && createPortal((
        <div
          ref={overlayRef}
          className="fixed inset-0 z-[110] flex items-center justify-center p-4"
          style={{ background: 'rgba(0,0,0,0.7)' }}
          onClick={(e) => {
            if (e.target === overlayRef.current) setOpen(false)
          }}
        >
          <div
            className="w-full max-w-[320px] rounded-2xl overflow-hidden shadow-2xl"
            style={{
              background: 'var(--sidebar-bg)',
              border: '1px solid var(--sidebar-border)',
            }}
          >
            <div
              className="flex items-center justify-between px-4 py-3"
              style={{ borderBottom: '1px solid var(--sidebar-border)' }}
            >
              <div className="flex items-center gap-2">
                <Languages size={16} style={{ color: 'var(--sidebar-accent)' }} />
                <span className="text-[14px] font-semibold" style={{ color: 'var(--sidebar-text)' }}>
                  Seleccionar idioma
                </span>
              </div>
              <button
                onClick={() => setOpen(false)}
                className="w-7 h-7 rounded-lg flex items-center justify-center transition-colors"
                style={{ color: 'var(--sidebar-muted)', background: 'rgba(247,225,192,0.08)' }}
              >
                <X size={14} />
              </button>
            </div>

            <div className="py-1.5">
              {LANGUAGES.map((lang) => {
                const isSelected = lang.code === value
                return (
                  <button
                    key={lang.code}
                    onClick={() => selectLanguage(lang.code)}
                    className="w-full flex items-center justify-between px-4 py-2.5 text-left transition-colors"
                    style={{
                      background: isSelected ? 'rgba(247,225,192,0.1)' : 'transparent',
                      color: 'var(--sidebar-text)',
                    }}
                    onMouseEnter={(e) => {
                      if (!isSelected) e.currentTarget.style.background = 'rgba(247,225,192,0.05)'
                    }}
                    onMouseLeave={(e) => {
                      if (!isSelected) e.currentTarget.style.background = 'transparent'
                    }}
                  >
                    <span className="text-[13px]">{lang.label}</span>
                    {isSelected && <Check size={14} style={{ color: 'var(--sidebar-accent)' }} />}
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      ), document.body)}
    </>
  )
}
