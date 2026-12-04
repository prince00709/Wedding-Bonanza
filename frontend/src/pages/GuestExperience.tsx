import { useEffect } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import Lenis from 'lenis'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { IncomingCall } from '../components/cinematic/IncomingCall'
import { PalaceHero } from '../components/cinematic/PalaceHero'
import { AmbientAudio } from '../components/cinematic/AmbientAudio'
import { ScrollSections } from '../components/sections/ScrollSections'
import { LayoutEditorFab, LayoutEditorPanel } from '../components/editor/LayoutEditorPanel'
import { DevicePreviewFrame } from '../components/editor/DevicePreviewFrame'
import { useLayoutViewportSync } from '../components/editor/useLayoutViewportSync'
import { useInvitationStore } from '../store/invitationStore'
import { useSceneStore } from '../store/sceneStore'
import { useLayoutEditorStore } from '../store/layoutEditorStore'

gsap.registerPlugin(ScrollTrigger)

export function GuestExperience() {
  const { slug = 'demo' } = useParams()
  const [searchParams] = useSearchParams()
  const { invitation, loading, error, load, clear } = useInvitationStore()
  const phase = useSceneStore((s) => s.phase)
  const showScroll = useSceneStore((s) => s.showScroll)
  const resetScene = useSceneStore((s) => s.resetScene)
  const editorEnabled = useLayoutEditorStore((s) => s.enabled)
  const enableEditor = useLayoutEditorStore((s) => s.enable)
  const setPhase = useSceneStore((s) => s.setPhase)

  useLayoutViewportSync()

  useEffect(() => {
    resetScene()
    void load(slug)
    return () => {
      clear()
      resetScene()
    }
  }, [slug, load, clear, resetScene])

  // ?edit=1 opens layout studio and skips the call screen
  useEffect(() => {
    if (!searchParams.has('edit')) return
    enableEditor()
    setPhase('INITIAL')
  }, [searchParams, enableEditor, setPhase])

  // Opening the editor from the FAB also leaves the call screen
  useEffect(() => {
    if (editorEnabled && phase === 'CALL_INCOMING') setPhase('INITIAL')
  }, [editorEnabled, phase, setPhase])

  useEffect(() => {
    if (!showScroll || editorEnabled) return
    const lenis = new Lenis({ duration: 1.15, smoothWheel: true })
    lenis.on('scroll', ScrollTrigger.update)
    const raf = (time: number) => {
      lenis.raf(time)
      requestAnimationFrame(raf)
    }
    const id = requestAnimationFrame(raf)
    return () => {
      cancelAnimationFrame(id)
      lenis.destroy()
    }
  }, [showScroll, editorEnabled])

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

  const showHero = phase !== 'CALL_INCOMING' || editorEnabled

  return (
    <div className={`guest-experience guest-experience--royal${editorEnabled ? ' is-layout-editing' : ''}`}>
      <AmbientAudio />

      <DevicePreviewFrame>
        {phase === 'CALL_INCOMING' && !editorEnabled && <IncomingCall />}

        {showHero && (
          <>
            <PalaceHero />
            {showScroll && <ScrollSections slug={slug} />}
          </>
        )}
      </DevicePreviewFrame>

      <LayoutEditorFab />
      <LayoutEditorPanel />
    </div>
  )
}
