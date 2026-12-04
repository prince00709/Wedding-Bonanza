import { useEffect, useRef, useState } from 'react'
import { useInvitationStore } from '../../store/invitationStore'
import { useSceneStore } from '../../store/sceneStore'

export function AmbientAudio() {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const invitation = useInvitationStore((s) => s.invitation)
  const phase = useSceneStore((s) => s.phase)
  const [playing, setPlaying] = useState(false)

  useEffect(() => {
    const enabled = invitation?.music_enabled !== false
    const url = invitation?.music_url
    if (!enabled || !url) return

    const audio = new Audio(url)
    audio.loop = true
    audio.volume = 0.32
    audioRef.current = audio

    return () => {
      audio.pause()
      audio.src = ''
      audioRef.current = null
    }
  }, [invitation?.music_url, invitation?.music_enabled])

  useEffect(() => {
    if (phase === 'CALL_INCOMING') return
    void audioRef.current
      ?.play()
      .then(() => setPlaying(true))
      .catch(() => setPlaying(false))
  }, [phase])

  const toggle = () => {
    const audio = audioRef.current
    if (!audio) return
    if (audio.paused) {
      void audio.play().then(() => setPlaying(true)).catch(() => undefined)
    } else {
      audio.pause()
      setPlaying(false)
    }
  }

  if (phase === 'CALL_INCOMING') return null

  return (
    <button
      type="button"
      className={`royal-audio-fab ${playing ? 'is-playing' : ''}`}
      onClick={toggle}
      aria-label={playing ? 'Mute music' : 'Play music'}
    >
      <span />
      <span />
      <span />
      <span />
    </button>
  )
}
