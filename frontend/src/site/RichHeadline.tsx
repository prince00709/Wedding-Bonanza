import { Fragment, type ElementType } from 'react'

/** Renders CMS headline text: `\n` or `|` breaks lines, `*word*` sets italic gold emphasis. */
export function RichHeadline({
  text,
  as: Tag = 'h2',
  className,
  id,
}: {
  text: string
  as?: ElementType
  className?: string
  id?: string
}) {
  const lines = text
    .split(/\n|\|/)
    .map((l) => l.trim())
    .filter(Boolean)

  return (
    <Tag className={className} id={id}>
      {lines.map((line, i) => (
        <span className="line-mask" key={i}>
          <span>
            {line.split(/(\*[^*]+\*)/g).map((part, j) =>
              part.startsWith('*') && part.endsWith('*') ? (
                <em key={j}>{part.slice(1, -1)}</em>
              ) : (
                <Fragment key={j}>{part}</Fragment>
              ),
            )}
          </span>
        </span>
      ))}
    </Tag>
  )
}
