import { useEffect } from 'react'
import Lenis from 'lenis'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { IncomingCall } from '../../components/cinematic/IncomingCall'
import { PalaceHero } from '../../components/cinematic/PalaceHero'
import { FallingPetals } from '../../components/cinematic/FallingPetals'
import { FloatingFanush } from '../../components/cinematic/FloatingFanush'
import { AmbientAudio } from '../../components/cinematic/AmbientAudio'
import { ScrollSections } from '../../components/sections/ScrollSections'
import { useSceneStore } from '../../store/sceneStore'
import type { Invitation } from '../../types/invitation'
import type { SectionInstance, ThemeTokens } from '../types'
import { tokensToCssVars } from '../types'

gsap.registerPlugin(ScrollTrigger)

interface Props {
  invitation: Invitation
  slug: string
  tokens: ThemeTokens
  sections?: SectionInstance[]
  /** Midnight Palace reuses the palace journey with a night grade. */
  variant?: 'night'
}

function sectionEnabled(sections: SectionInstance[] | undefined, type: string, fallback = true) {
  if (!sections?.length) return fallback
  const hit = sections.find((s) => s.theme_section_type === type)
  return hit ? hit.enabled : fallback
}

export function RoyalExperience({ invitation, slug, tokens, sections, variant }: Props) {
  const phase = useSceneStore((s) => s.phase)
  const showScroll = useSceneStore((s) => s.showScroll)
  const cssVars = tokensToCssVars(tokens)

  useEffect(() => {
    if (!showScroll) return
    const coarse = window.matchMedia('(pointer: coarse)').matches
    if (coarse) {
      ScrollTrigger.refresh()
      const onResize = () => ScrollTrigger.refresh()
      window.addEventListener('resize', onResize)
      return () => window.removeEventListener('resize', onResize)
    }

    const lenis = new Lenis({ duration: 1.15, smoothWheel: true })
    lenis.on('scroll', ScrollTrigger.update)
    const raf = (time: number) => {
      lenis.raf(time)
      requestAnimationFrame(raf)
    }
    const id = requestAnimationFrame(raf)
    const refresh = () => {
      lenis.resize()
      ScrollTrigger.refresh()
    }
    window.addEventListener('resize', refresh)
    window.addEventListener('load', refresh)
    const t = window.setTimeout(refresh, 400)

    return () => {
      cancelAnimationFrame(id)
      window.clearTimeout(t)
      window.removeEventListener('resize', refresh)
      window.removeEventListener('load', refresh)
      lenis.destroy()
    }
  }, [showScroll])

  const showCall = sectionEnabled(sections, 'incoming_call') && phase === 'CALL_INCOMING'
  const showHero = phase !== 'CALL_INCOMING' && sectionEnabled(sections, 'palace_hero')
  const showOverlays = sectionEnabled(sections, 'overlays')
  const primary = invitation.primary_color || tokens.color.brand
  const accent = invitation.accent_color || tokens.color.accent

  return (
    <div
      className={`guest-experience guest-experience--royal${variant ? ` guest-experience--${variant}` : ''}`}
      data-theme="royal"
      style={
        {
          ...cssVars,
          '--theme-brand': primary,
          '--theme-accent': accent,
        } as React.CSSProperties
      }
    >
      <AmbientAudio />
      {showCall && <IncomingCall />}
      {showHero && (
        <>
          {showOverlays && (
            <>
              <FallingPetals />
              <FloatingFanush />
            </>
          )}
          <PalaceHero />
          {showScroll && <ScrollSections slug={slug} sections={sections} />}
        </>
      )}
    </div>
  )
}
