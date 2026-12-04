import { useEffect, useRef } from 'react'
import gsap from 'gsap'

const FANUSH_SRC = '/invitation/royal/fanush-lantern.png'

type FloatingFanushProps = {
  count?: number
}

/** Sky lanterns that drift upward and fade out — call screen + invite pages */
export function FloatingFanush({ count = 7 }: FloatingFanushProps) {
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    const lamps = root.querySelectorAll<HTMLElement>('.floating-fanush')
    if (!lamps.length) return

    const tweens = [...lamps].map((lamp, i) => {
      const run = () => {
        const size = gsap.utils.random(44, 92)
        gsap.set(lamp, {
          left: `${gsap.utils.random(3, 86)}%`,
          top: '104%',
          width: size,
          opacity: 0,
          scale: gsap.utils.random(0.88, 1.08),
          rotate: gsap.utils.random(-10, 10),
          x: 0,
          y: 0,
        })

        const drift = gsap.utils.random(-90, 90)
        const duration = gsap.utils.random(12, 19)

        return gsap
          .timeline({
            delay: i * 1.15 + gsap.utils.random(0, 3),
            onComplete: run,
          })
          .to(lamp, {
            opacity: gsap.utils.random(0.6, 0.95),
            duration: 1.4,
            ease: 'power1.out',
          })
          .to(
            lamp,
            {
              top: '-18%',
              x: drift,
              rotate: gsap.utils.random(-18, 18),
              duration,
              ease: 'none',
            },
            0.15,
          )
          .to(
            lamp,
            {
              opacity: 0,
              duration: 2.8,
              ease: 'power1.in',
            },
            duration - 2.2,
          )
      }

      return run()
    })

    return () => tweens.forEach((t) => t.kill())
  }, [count])

  return (
    <div className="floating-fanush-layer" ref={rootRef} aria-hidden>
      {Array.from({ length: count }).map((_, i) => (
        <img key={i} className="floating-fanush" src={FANUSH_SRC} alt="" draggable={false} />
      ))}
    </div>
  )
}
