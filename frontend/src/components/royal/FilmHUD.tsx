export function FilmHUD({
  label,
  onRsvp,
  onReplay,
}: {
  label: string
  onRsvp: () => void
  onReplay: () => void
}) {
  return (
    <div className="royal-film-hud">
      <p aria-live="polite">
        <span>Now</span> {label}
      </p>
      <button type="button" onClick={onRsvp}>
        RSVP
      </button>
      <button type="button" onClick={onReplay}>
        Replay
      </button>
    </div>
  )
}
