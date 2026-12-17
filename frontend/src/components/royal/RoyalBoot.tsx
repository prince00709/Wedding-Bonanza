/** Atmospheric load screen for Royal / Midnight before the call. */
export function RoyalBoot() {
  return (
    <div className="royal-boot" role="status" aria-live="polite">
      <div className="royal-boot__wash" aria-hidden />
      <div className="royal-boot__mark">
        <span>Wedding Bonanza</span>
        <strong>Preparing the terrace</strong>
        <i className="royal-boot__bar" />
      </div>
    </div>
  )
}
