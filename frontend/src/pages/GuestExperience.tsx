import { useEffect } from 'react'
import { useParams } from 'react-router-dom'
import Lenis from 'lenis'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { IncomingCall } from '../components/cinematic/IncomingCall'
import { PalaceHero } from '../components/cinematic/PalaceHero'
import { FallingPetals } from '../components/cinematic/FallingPetals'
import { FloatingFanush } from '../components/cinematic/FloatingFanush'
import { AmbientAudio } from '../components/cinematic/AmbientAudio'
import { ScrollSections } from '../components/sections/ScrollSections'
import { useInvitationStore } from '../store/invitationStore'
import { useSceneStore } from '../store/sceneStore'

gsap.registerPlugin(ScrollTrigger)

export function GuestExperience() {
  const { slug = 'demo' } = useParams()
  const { invitation, loading, error, load, clear } = useInvitationStore()
  const phase = useSceneStore((s) => s.phase)
  const showScroll = useSceneStore((s) => s.showScroll)
  const resetScene = useSceneStore((s) => s.resetScene)

  useEffect(() => {
    resetScene()
    void load(slug)
    return () => {
      clear()
      resetScene()
    }
  }, [slug, load, clear, resetScene])

  useEffect(() => {
    if (!showScroll) return

    // Touch/mobile: native scroll — Lenis often can't reach the true bottom on phones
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

  if (loading) {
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
        <h1>Invitation unavailable</h1>
        <p>{error || 'This invitation could not be found.'}</p>
      </div>
    )
  }

  const showHero = phase !== 'CALL_INCOMING'

  return (
    <div className="guest-experience guest-experience--royal">
      <AmbientAudio />

      {phase === 'CALL_INCOMING' && <IncomingCall />}

      {showHero && (
        <>
          <FallingPetals />
          <FloatingFanush />
          <PalaceHero />
          {showScroll && <ScrollSections slug={slug} />}
        </>
      )}
    </div>
  )
}
