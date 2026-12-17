import { useEffect, useState } from 'react'
import { getLenis } from '../../site/useSmoothScroll'

const LABELS: Record<string, string> = {
  meet: 'The couple',
  story: 'Our story',
  date: 'The date',
  photos: 'Memories',
  events: 'Celebrations',
  venue: 'The venue',
  details: 'Details',
  family: 'Family',
  contacts: 'Contacts',
  rsvp: 'RSVP',
  close: 'Thank you',
}

/** Tracks the chapter under the fold and jumps via Lenis when it is running. */
export function useRoyalFilmDirector(enabled: boolean) {
  const [chapter, setChapter] = useState('meet')

  useEffect(() => {
    if (!enabled) return
    let frame = 0
    const read = () => {
      const mid = window.innerHeight * 0.38
      let current = 'meet'
      document.querySelectorAll<HTMLElement>('[data-chapter]').forEach((el) => {
        const r = el.getBoundingClientRect()
        if (r.top <= mid && r.bottom > 80) current = el.dataset.chapter || current
      })
      setChapter((prev) => (prev === current ? prev : current))
    }
    const onScroll = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(read)
    }
    read()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [enabled])

  const go = (id: string) => {
    const el = document.querySelector<HTMLElement>(`[data-chapter="${id}"]`)
    if (!el) return
    const y = el.getBoundingClientRect().top + window.scrollY
    const lenis = getLenis()
    if (lenis) lenis.scrollTo(y, { duration: 1.05 })
    else window.scrollTo({ top: y, behavior: 'smooth' })
  }

  return { chapter, label: LABELS[chapter] || chapter, go }
}
