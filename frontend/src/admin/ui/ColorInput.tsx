import { useEffect, useState } from 'react'
import { Input } from './kit'

export const HEX = /^#[0-9a-f]{6}$/i

/** Swatch + hex field; the hex text commits on blur so typing never pushes half a colour. */
export function ColorInput({
  label,
  hint,
  value,
  fallback,
  optional,
  error,
  onChange,
}: {
  label: string
  hint?: string
  value: string
  fallback: string
  optional?: boolean
  error?: string
  onChange: (v: string) => void
}) {
  const [text, setText] = useState(value)
  useEffect(() => setText(value), [value])
  const swatch = HEX.test(value) ? value : fallback
  return (
    <div className={`a-token${error ? ' has-error' : ''}`}>
      <input type="color" value={swatch} aria-label={`${label} colour picker`} onChange={(e) => onChange(e.target.value.toUpperCase())} />
      <span>
        <strong>{label}</strong>
        <small>{error || hint || (optional && !value ? 'Not set' : '')}</small>
      </span>
      <Input
        className="a-token__hex"
        value={text}
        placeholder={optional ? 'Auto' : undefined}
        aria-label={`${label} hex value`}
        maxLength={7}
        spellCheck={false}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => {
          const v = text.trim()
          const hex = /^#?[0-9a-f]{6}$/i.test(v) ? `#${v.replace('#', '').toUpperCase()}` : null
          if (hex) onChange(hex)
          else if (!v && optional) onChange('')
          else setText(value)
        }}
      />
    </div>
  )
}
