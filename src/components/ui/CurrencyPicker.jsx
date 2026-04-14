import { useState, useMemo, useEffect, useRef } from 'react'
import { Search, X, Check, Coins } from 'lucide-react'
import { createPortal } from 'react-dom'

const CURRENCIES = [
  { code: 'USD', name: 'Dólar', country: 'Estados Unidos', flag: '🇺🇸' },
  { code: 'EUR', name: 'Euro', country: 'Unión Europea', flag: '🇪🇺' },
  { code: 'GBP', name: 'Libra Esterlina', country: 'Reino Unido', flag: '🇬🇧' },
  { code: 'JPY', name: 'Yen', country: 'Japón', flag: '🇯🇵' },
  { code: 'AUD', name: 'Dólar Australiano', country: 'Australia', flag: '🇦🇺' },
  { code: 'CAD', name: 'Dólar Canadiense', country: 'Canadá', flag: '🇨🇦' },
  { code: 'CHF', name: 'Franco Suizo', country: 'Suiza', flag: '🇨🇭' },
  { code: 'CNY', name: 'Yuan Renminbi', country: 'China', flag: '🇨🇳' },
  { code: 'MXN', name: 'Peso Mexicano', country: 'México', flag: '🇲🇽' },
  { code: 'COP', name: 'Peso Colombiano', country: 'Colombia', flag: '🇨🇴' },
  { code: 'ARS', name: 'Peso Argentino', country: 'Argentina', flag: '🇦🇷' },
  { code: 'BRL', name: 'Real Brasileño', country: 'Brasil', flag: '🇧🇷' },
  { code: 'CLP', name: 'Peso Chileno', country: 'Chile', flag: '🇨🇱' },
  { code: 'PEN', name: 'Sol Peruano', country: 'Perú', flag: '🇵🇪' },
  { code: 'UYU', name: 'Peso Uruguayo', country: 'Uruguay', flag: '🇺🇾' },
  { code: 'PYG', name: 'Guaraní Paraguayo', country: 'Paraguay', flag: '🇵🇾' },
  { code: 'BOB', name: 'Boliviano', country: 'Bolivia', flag: '🇧🇴' },
  { code: 'VES', name: 'Bolívar Venezolano', country: 'Venezuela', flag: '🇻🇪' },
  { code: 'GTQ', name: 'Quetzal Guatemalteco', country: 'Guatemala', flag: '🇬🇹' },
  { code: 'HNL', name: 'Lempira Hondureño', country: 'Honduras', flag: '🇭🇳' },
  { code: 'NIO', name: 'Córdoba Nicaragüense', country: 'Nicaragua', flag: '🇳🇮' },
  { code: 'CRC', name: 'Colón Costarricense', country: 'Costa Rica', flag: '🇨🇷' },
  { code: 'PAB', name: 'Balboa Panameño', country: 'Panamá', flag: '🇵🇦' },
  { code: 'DOP', name: 'Peso Dominicano', country: 'República Dominicana', flag: '🇩🇴' },
  { code: 'CUP', name: 'Peso Cubano', country: 'Cuba', flag: '🇨🇺' },
  { code: 'HTG', name: 'Gourde Haitiano', country: 'Haití', flag: '🇭🇹' },
  { code: 'JMD', name: 'Dólar Jamaicano', country: 'Jamaica', flag: '🇯🇲' },
  { code: 'TTD', name: 'Dólar de Trinidad', country: 'Trinidad y Tobago', flag: '🇹🇹' },
  { code: 'SEK', name: 'Corona Sueca', country: 'Suecia', flag: '🇸🇪' },
  { code: 'NOK', name: 'Corona Noruega', country: 'Noruega', flag: '🇳🇴' },
  { code: 'DKK', name: 'Corona Danesa', country: 'Dinamarca', flag: '🇩🇰' },
  { code: 'PLN', name: 'Złoty Polaco', country: 'Polonia', flag: '🇵🇱' },
  { code: 'CZK', name: 'Corona Checa', country: 'República Checa', flag: '🇨🇿' },
  { code: 'HUF', name: 'Forinto Húngaro', country: 'Hungría', flag: '🇭🇺' },
  { code: 'RON', name: 'Leu Rumano', country: 'Rumania', flag: '🇷🇴' },
  { code: 'RUB', name: 'Rublo Ruso', country: 'Rusia', flag: '🇷🇺' },
  { code: 'TRY', name: 'Lira Turca', country: 'Turquía', flag: '🇹🇷' },
  { code: 'INR', name: 'Rupia India', country: 'India', flag: '🇮🇳' },
  { code: 'KRW', name: 'Won Surcoreano', country: 'Corea del Sur', flag: '🇰🇷' },
  { code: 'SGD', name: 'Dólar de Singapur', country: 'Singapur', flag: '🇸🇬' },
  { code: 'HKD', name: 'Dólar de Hong Kong', country: 'Hong Kong', flag: '🇭🇰' },
  { code: 'THB', name: 'Baht Tailandés', country: 'Tailandia', flag: '🇹🇭' },
  { code: 'MYR', name: 'Ringgit Malayo', country: 'Malasia', flag: '🇲🇾' },
  { code: 'IDR', name: 'Rupia Indonesia', country: 'Indonesia', flag: '🇮🇩' },
  { code: 'PHP', name: 'Peso Filipino', country: 'Filipinas', flag: '🇵🇭' },
  { code: 'ZAR', name: 'Rand Sudafricano', country: 'Sudáfrica', flag: '🇿🇦' },
  { code: 'NGN', name: 'Naira Nigeriana', country: 'Nigeria', flag: '🇳🇬' },
  { code: 'EGP', name: 'Libra Egipcia', country: 'Egipto', flag: '🇪🇬' },
  { code: 'SAR', name: 'Riyal Saudí', country: 'Arabia Saudita', flag: '🇸🇦' },
  { code: 'AED', name: 'Dírham Emiratí', country: 'Emiratos Árabes Unidos', flag: '🇦🇪' },
  { code: 'ILS', name: 'Nuevo Séquel', country: 'Israel', flag: '🇮🇱' },
  { code: 'NZD', name: 'Dólar Neozelandés', country: 'Nueva Zelanda', flag: '🇳🇿' },
]

export default function CurrencyPicker({ value, onChange }) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [mounted, setMounted] = useState(false)
  const inputRef = useRef(null)
  const overlayRef = useRef(null)

  const selected = CURRENCIES.find(c => c.code === value) || CURRENCIES[0]

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim()
    if (!q) return CURRENCIES
    return CURRENCIES.filter(c =>
      c.code.toLowerCase().includes(q) ||
      c.name.toLowerCase().includes(q) ||
      c.country.toLowerCase().includes(q)
    )
  }, [search])

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 50)
    } else {
      setSearch('')
    }
  }, [open])

  // Close on Escape
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    setMounted(true)
  }, [])

  const select = (code) => {
    onChange(code)
    setOpen(false)
  }

  return (
    <>
      {/* Trigger button */}
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-1 text-[12px] transition-colors"
        style={{ color: 'var(--sidebar-text)' }}
        title="Seleccionar moneda"
      >
        <span>{selected.flag}</span>
        <span className="font-medium">{selected.code}</span>
      </button>

      {/* Modal overlay */}
      {open && mounted && createPortal((
        <div
          ref={overlayRef}
          className="fixed inset-0 z-[100] flex items-center justify-center p-4"
          style={{ background: 'rgba(0,0,0,0.7)' }}
          onClick={(e) => { if (e.target === overlayRef.current) setOpen(false) }}
        >
          <div
            className="w-full max-w-sm rounded-2xl overflow-hidden shadow-2xl flex flex-col"
            style={{
              background: 'var(--sidebar-bg)',
              border: '1px solid var(--sidebar-border)',
              maxHeight: '70vh'
            }}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3"
              style={{ borderBottom: '1px solid var(--sidebar-border)' }}>
              <div className="flex items-center gap-2" style={{ color: 'var(--sidebar-accent)' }}>
                <Coins size={16} />
                <span className="font-semibold text-[14px]" style={{ color: 'var(--sidebar-text)' }}>
                  Seleccionar Moneda
                </span>
              </div>
              <button onClick={() => setOpen(false)}
                className="w-7 h-7 rounded-lg flex items-center justify-center transition-colors"
                style={{ color: 'var(--sidebar-muted)', background: 'rgba(247,225,192,0.08)' }}>
                <X size={14} />
              </button>
            </div>

            {/* Search */}
            <div className="px-3 py-2" style={{ borderBottom: '1px solid var(--sidebar-border)' }}>
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl"
                style={{ background: 'rgba(247,225,192,0.06)', border: '1px solid var(--sidebar-border)' }}>
                <Search size={14} style={{ color: 'var(--sidebar-muted)' }} />
                <input
                  ref={inputRef}
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder="Buscar moneda o país..."
                  className="flex-1 bg-transparent text-[13px] outline-none placeholder:opacity-40"
                  style={{ color: 'var(--sidebar-text)' }}
                />
                {search && (
                  <button onClick={() => setSearch('')} style={{ color: 'var(--sidebar-muted)' }}>
                    <X size={12} />
                  </button>
                )}
              </div>
            </div>

            {/* List */}
            <div className="overflow-y-auto flex-1">
              {filtered.length === 0 ? (
                <p className="text-center py-8 text-[13px]" style={{ color: 'var(--sidebar-muted)' }}>
                  Sin resultados para &ldquo;{search}&rdquo;
                </p>
              ) : (
                filtered.map(c => {
                  const isSelected = c.code === value
                  return (
                    <button
                      key={c.code}
                      onClick={() => select(c.code)}
                      className="w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors"
                      style={{
                        background: isSelected ? 'rgba(247,225,192,0.1)' : 'transparent',
                      }}
                      onMouseEnter={e => { if (!isSelected) e.currentTarget.style.background = 'rgba(247,225,192,0.05)' }}
                      onMouseLeave={e => { if (!isSelected) e.currentTarget.style.background = 'transparent' }}
                    >
                      <span className="text-[20px] leading-none flex-shrink-0">{c.flag}</span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-[13px] font-semibold" style={{ color: 'var(--sidebar-accent)' }}>{c.code}</span>
                          <span className="text-[12px] truncate" style={{ color: 'var(--sidebar-text)' }}>{c.name}</span>
                        </div>
                        <div className="text-[11px] truncate" style={{ color: 'var(--sidebar-muted)', opacity: 0.7 }}>{c.country}</div>
                      </div>
                      {isSelected && (
                        <Check size={14} style={{ color: 'var(--sidebar-accent)', flexShrink: 0 }} />
                      )}
                    </button>
                  )
                })
              )}
            </div>

            {/* Footer */}
            <div className="px-4 py-2 text-center text-[11px]"
              style={{ borderTop: '1px solid var(--sidebar-border)', color: 'var(--sidebar-muted)', opacity: 0.5 }}>
              {filtered.length} moneda{filtered.length !== 1 ? 's' : ''} disponible{filtered.length !== 1 ? 's' : ''}
            </div>
          </div>
        </div>
      ), document.body)}
    </>
  )
}
