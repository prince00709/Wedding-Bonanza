import { useEffect, useMemo } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { useInvitationStore } from '../store/invitationStore'
import { useSceneStore } from '../store/sceneStore'
import { getTheme, isThemeSlug } from '../themes/registry'
import { mergeTokens } from '../themes/types'
import { RoyalExperience } from '../themes/royal/RoyalExperience'
import { GardenExperience } from '../themes/garden/GardenExperience'
import { MinimalExperience } from '../themes/minimal/MinimalExperience'
import type { SectionInstance } from '../themes/types'
import { recordInvitationView } from '../lib/commerce'
import { RoyalBoot } from '../components/royal/RoyalBoot'

export function GuestExperience() {
  const { slug = 'demo' } = useParams()
  const [params] = useSearchParams()
  const preview = params.get('preview') === '1'
  const previewToken = params.get('token') || undefined
  const { invitation, loading, error, load, clear } = useInvitationStore()
  const resetScene = useSceneStore((s) => s.resetScene)

  useEffect(() => {
    resetScene()
    void load(slug, { preview, token: previewToken })
    return () => {
      clear()
      resetScene()
    }
  }, [slug, preview, previewToken, load, clear, resetScene])

  useEffect(() => {
    let robots = document.head.querySelector<HTMLMetaElement>('meta[name="robots"]')
    if (!robots) {
      robots = document.createElement('meta')
      robots.name = 'robots'
      document.head.appendChild(robots)
    }
    robots.content = 'noindex, nofollow'
  }, [])

  const loadedSlug = invitation?.slug
  useEffect(() => {
    if (!loadedSlug || preview || previewToken) return
    const key = `wb_viewed_${loadedSlug}`
    if (sessionStorage.getItem(key)) return
    sessionStorage.setItem(key, '1')
    void recordInvitationView(loadedSlug)
  }, [loadedSlug, preview, previewToken])

  const savedTheme = invitation?.theme_catalog?.slug || invitation?.theme_slug || 'royal'
  // The public demo can be previewed in any world from the Themes and Samples pages.
  const requestedTheme = params.get('theme')
  const themeOverride = slug === 'demo' && requestedTheme && isThemeSlug(requestedTheme) ? requestedTheme : null
  const themeSlug = themeOverride || savedTheme
  const themeDef = useMemo(() => getTheme(themeSlug), [themeSlug])
  const tokens = useMemo(
    () =>
      mergeTokens(
        themeDef.tokens,
        themeOverride && themeOverride !== savedTheme ? null : invitation?.theme_overrides?.tokens || null,
      ),
    [themeDef, themeOverride, savedTheme, invitation?.theme_overrides],
  )
  const sections = (invitation?.sections || undefined) as SectionInstance[] | undefined

  if (loading) {
    const requested = params.get('theme')
    const royalLoad = !requested || requested === 'royal' || requested === 'night'
    if (royalLoad) return <RoyalBoot />
    return (
      <div className="boot-screen boot-screen--soft">
        <div className="boot-orb" />
        <p>Preparing your invitation…</p>
      </div>
    )
  }

  if (error || !invitation) {
    return (
      <div className="boot-screen boot-screen--soft">
        <h1>This invitation isn't open right now</h1>
        <p>The couple may still be preparing it, or the link may have changed. Please check the link they sent you.</p>
        <p>
          <a href="/" style={{ color: 'inherit', textDecoration: 'underline', textUnderlineOffset: 3 }}>
            Wedding Bonanza
          </a>
        </p>
      </div>
    )
  }

  const shared = { invitation, slug, tokens, sections }

  if (themeDef.slug === 'garden') return <GardenExperience {...shared} />
  if (themeDef.slug === 'minimal') return <MinimalExperience {...shared} />
  if (themeDef.slug === 'night') return <RoyalExperience {...shared} variant="night" />
  return <RoyalExperience {...shared} />
}
