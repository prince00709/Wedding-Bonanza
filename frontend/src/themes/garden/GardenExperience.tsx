import { useEffect } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { FallingPetals } from '../../components/cinematic/FallingPetals'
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
}

function enabled(sections: SectionInstance[] | undefined, type: string, fallback = true) {
  if (!sections?.length) return fallback
  const hit = sections.find((s) => s.theme_section_type === type)
  return hit ? hit.enabled : fallback
}

export function GardenExperience({ invitation, slug, tokens, sections }: Props) {
  const advanceToHero = useSceneStore((s) => s.advanceToHero)
  const showScroll = useSceneStore((s) => s.showScroll)
  const cssVars = tokensToCssVars(tokens)
  const couple = invitation.couple

  useEffect(() => {
    advanceToHero()
  }, [advanceToHero])

  useEffect(() => {
    ScrollTrigger.refresh()
  }, [showScroll])

  return (
    <div
      className="guest-experience guest-experience--garden"
      data-theme="garden"
      style={cssVars as React.CSSProperties}
    >
      <AmbientAudio />
      {enabled(sections, 'overlays') && <FallingPetals />}
      {enabled(sections, 'palace_hero') && (
        <header className="garden-hero">
          <div className="garden-hero__veil" />
          <p className="garden-hero__eyebrow">Garden Soirée</p>
          <h1 className="garden-hero__names">
            {couple?.groom_full_name || 'Groom'}
            <span>&</span>
            {couple?.bride_full_name || 'Bride'}
          </h1>
          <p className="garden-hero__date">
            {invitation.wedding_date
              ? new Date(invitation.wedding_date).toLocaleDateString(undefined, {
                  weekday: 'long',
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric',
                })
              : 'Save the date'}
          </p>
          <button type="button" className="garden-hero__cta" onClick={() => useSceneStore.getState().revealScroll()}>
            Enter the garden
          </button>
        </header>
      )}
      {showScroll && <ScrollSections slug={slug} sections={sections} variant="garden" />}
    </div>
  )
}
