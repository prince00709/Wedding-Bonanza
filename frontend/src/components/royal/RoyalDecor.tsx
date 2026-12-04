const R = '/invitation/royal'

export function SkyLanterns({ count = 8 }: { count?: number }) {
  return (
    <div className="royal-sky-lanterns" aria-hidden>
      {Array.from({ length: count }).map((_, i) => (
        <img
          key={i}
          className="royal-sky-lantern"
          src={`${R}/lantern.webp`}
          alt=""
          style={{
            left: `${6 + ((i * 13) % 88)}%`,
            bottom: `${-8 + (i % 5) * 6}%`,
            width: `${42 + (i % 4) * 18}px`,
            animationDuration: `${14 + (i % 5) * 3}s`,
            animationDelay: `${-i * 2.2}s`,
            opacity: 0.28 + (i % 4) * 0.08,
          }}
        />
      ))}
    </div>
  )
}

export function SectionLanterns() {
  return (
    <>
      <img className="royal-hang-lamp royal-hang-lamp--left" src={`${R}/lamp.webp`} alt="" aria-hidden />
      <img className="royal-hang-lamp royal-hang-lamp--right" src={`${R}/lamp.webp`} alt="" aria-hidden />
    </>
  )
}

export function FloralTop() {
  return (
    <img
      className="royal-floral-top"
      src={`${R}/Watercolor_Pink_Floral_Garland_Divider-removebg-preview.png`}
      alt=""
      aria-hidden
    />
  )
}

export function FloralCorners() {
  return (
    <>
      <img
        className="royal-floral-corner royal-floral-corner--bl"
        src={`${R}/Watercolor-Pink-Floral-Corner-Garland.webp`}
        alt=""
        aria-hidden
      />
      <img
        className="royal-floral-corner royal-floral-corner--br"
        src={`${R}/Watercolor-Pink-Floral-Corner-Garland.webp`}
        alt=""
        aria-hidden
      />
    </>
  )
}

export function FloralDivider() {
  return (
    <div className="royal-floral-divider" aria-hidden>
      <img src={`${R}/Watercolor_Pink_Floral_Garland_Divider-removebg-preview.png`} alt="" />
      <SectionLanterns />
    </div>
  )
}
