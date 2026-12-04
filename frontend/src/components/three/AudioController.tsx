import { useEffect, useRef } from 'react'
import { useInvitationStore } from '../../store/invitationStore'
import { useSceneStore } from '../../store/sceneStore'

export function AudioController() {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const invitation = useInvitationStore((s) => s.invitation)
  const phase = useSceneStore((s) => s.phase)

  useEffect(() => {
    const enabled = invitation?.theme?.enable_audio && invitation?.music_enabled && invitation?.music_url
    if (!enabled || !invitation?.music_url) return

    const audio = new Audio(invitation.music_url)
    audio.loop = true
    audio.volume = 0.35
    audioRef.current = audio

    if (phase !== 'INITIAL') {
      void audio.play().catch(() => {
        /* autoplay may be blocked until user gesture */
      })
    }

    return () => {
      audio.pause()
      audio.src = ''
      audioRef.current = null
    }
  }, [invitation?.music_url, invitation?.music_enabled, invitation?.theme?.enable_audio, phase])

  useEffect(() => {
    if (phase === 'RING_SELECTED' || phase === 'CARD_SELECTED') {
      void audioRef.current?.play().catch(() => undefined)
    }
  }, [phase])

  return null
}
