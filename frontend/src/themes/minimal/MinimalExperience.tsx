import { useEffect } from 'react'
import { AmbientAudio } from '../../components/cinematic/AmbientAudio'
import { ScrollSections } from '../../components/sections/ScrollSections'
import { useSceneStore } from '../../store/sceneStore'
import type { Invitation } from '../../types/invitation'
import type { SectionInstance, ThemeTokens } from '../types'
import { tokensToCssVars } from '../types'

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

export function MinimalExperience({ invitation, slug, tokens, sections }: Props) {
  const advanceToHero = useSceneStore((s) => s.advanceToHero)
  const showScroll = useSceneStore((s) => s.showScroll)
  const cssVars = tokensToCssVars(tokens)
  const couple = invitation.couple

  useEffect(() => {
    advanceToHero()
    useSceneStore.getState().revealScroll()
  }, [advanceToHero])

  return (
    <div
      className="guest-experience guest-experience--minimal"
      data-theme="minimal"
      style={cssVars as React.CSSProperties}
    >
      {invitation.music_enabled && <AmbientAudio />}
      {enabled(sections, 'palace_hero') && (
        <header className="minimal-hero">
          <p className="minimal-hero__kicker">Together with their families</p>
          <h1 className="minimal-hero__names">
            {couple?.bride_full_name || 'Bride'}
            <em>and</em>
            {couple?.groom_full_name || 'Groom'}
          </h1>
          <p className="minimal-hero__meta">
            {[invitation.wedding_date, invitation.wedding_time].filter(Boolean).join(' · ') || 'Wedding celebration'}
          </p>
        </header>
      )}
      {showScroll && <ScrollSections slug={slug} sections={sections} variant="minimal" />}
    </div>
  )
}
