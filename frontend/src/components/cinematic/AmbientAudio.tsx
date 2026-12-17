import { useEffect, useRef, useState } from 'react'
import { useInvitationStore } from '../../store/invitationStore'
import { useSceneStore } from '../../store/sceneStore'

const DEFAULT_TRACK = '/invitation/royal/royal-theme.wav'
const MUTE_KEY = 'wb_royal_mute'

function trackFor(invitation: ReturnType<typeof useInvitationStore.getState>['invitation']) {
  if (!invitation || invitation.music_enabled === false || invitation.theme?.enable_audio === false) return null
  const custom = invitation.music_url || invitation.theme_catalog?.art?.audio
  if (custom) return custom
  const slug = invitation.theme_slug || 'royal'
  return slug === 'royal' || slug === 'night' ? DEFAULT_TRACK : null
}

/** Theme soundtrack. Bars follow the music; mute is the red crossed icon. */
export function AmbientAudio() {
  const invitation = useInvitationStore((s) => s.invitation)
  const phase = useSceneStore((s) => s.phase)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const barsRef = useRef<HTMLElement[]>([])
  const analyserRef = useRef<AnalyserNode | null>(null)
  const ctxRef = useRef<AudioContext | null>(null)
  const [muted, setMuted] = useState(() => sessionStorage.getItem(MUTE_KEY) === '1')
  const [live, setLive] = useState(false)
  const url = trackFor(invitation)

  useEffect(() => {
    if (!url) return
    const audio = new Audio(url)
    audio.loop = true
    audio.preload = 'auto'
    audio.volume = 0.55
    audioRef.current = audio
    return () => {
      audio.pause()
      audio.src = ''
      audioRef.current = null
      analyserRef.current = null
      analysed.current = false
      void ctxRef.current?.close()
      ctxRef.current = null
    }
  }, [url])

  const analysed = useRef(false)

  const wire = () => {
    const audio = audioRef.current
    if (!audio || analyserRef.current || analysed.current) return
    let src = audio.currentSrc || audio.src
    try {
      if (new URL(src, window.location.href).origin !== window.location.origin) return
    } catch {
      return
    }
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AC) return
    try {
      const ctx = ctxRef.current ?? new AC()
      ctxRef.current = ctx
      const source = ctx.createMediaElementSource(audio)
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 64
      source.connect(analyser)
      analyser.connect(ctx.destination)
      analyserRef.current = analyser
      analysed.current = true
    } catch {
      analysed.current = false
    }
  }

  const play = () => {
    const audio = audioRef.current
    if (!audio || sessionStorage.getItem(MUTE_KEY) === '1') return
    wire()
    void ctxRef.current?.resume()
    void audio.play().then(() => setLive(true)).catch(() => setLive(false))
  }

  useEffect(() => {
    const onAnswer = () => play()
    window.addEventListener('wb-royal-answer', onAnswer)
    return () => window.removeEventListener('wb-royal-answer', onAnswer)
    // play reads the latest audio element; the listener stays for the visit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url])

  useEffect(() => {
    if (phase === 'CALL_INCOMING' || muted) return
    play()
  }, [phase, muted, url])

  useEffect(() => {
    if (!live) return
    let frame = 0
    const data = new Uint8Array(32)
    const tick = () => {
      const analyser = analyserRef.current
      const [a, b, c] = barsRef.current
      if (analyser && a && b && c) {
        analyser.getByteFrequencyData(data)
        const band = (from: number, to: number) => {
          let sum = 0
          for (let i = from; i <= to; i++) sum += data[i] || 0
          return sum / (to - from + 1) / 255
        }
        const scales = [0.35 + band(1, 3) * 0.9, 0.4 + band(4, 8) * 1.05, 0.35 + band(9, 14) * 0.95]
        ;[a, b, c].forEach((el, i) => {
          el.style.transform = `scaleY(${scales[i].toFixed(3)})`
        })
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [live])

  useEffect(() => {
    const onVis = () => {
      const audio = audioRef.current
      if (!audio) return
      if (document.hidden) {
        audio.pause()
        setLive(false)
      } else if (sessionStorage.getItem(MUTE_KEY) !== '1' && phase !== 'CALL_INCOMING') {
        void audio.play().then(() => setLive(true)).catch(() => undefined)
      }
    }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [phase])

  const toggle = () => {
    const audio = audioRef.current
    if (!audio) return
    if (muted || audio.paused) {
      sessionStorage.removeItem(MUTE_KEY)
      setMuted(false)
      wire()
      void ctxRef.current?.resume()
      void audio.play().then(() => setLive(true)).catch(() => setLive(false))
    } else {
      audio.pause()
      sessionStorage.setItem(MUTE_KEY, '1')
      setMuted(true)
      setLive(false)
    }
  }

  if (!url || phase === 'CALL_INCOMING') return null

  return (
    <button
      type="button"
      className={`royal-audio-fab${muted ? ' is-muted' : ''}${live ? ' is-playing' : ''}${analyserRef.current ? ' is-analysed' : ''}`}
      onClick={toggle}
      aria-pressed={!muted}
      aria-label={muted ? 'Play music' : 'Mute music'}
    >
      <span className="royal-audio-fab__bars" aria-hidden>
        {[0, 1, 2].map((i) => (
          <i
            key={i}
            ref={(node) => {
              if (node) barsRef.current[i] = node
            }}
          />
        ))}
      </span>
      {muted && <span className="royal-audio-fab__slash" />}
    </button>
  )
}
