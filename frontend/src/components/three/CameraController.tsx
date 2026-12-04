import { useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import { useSceneStore } from '../../store/sceneStore'

export function CameraController() {
  const { camera } = useThree()
  const phase = useSceneStore((s) => s.phase)
  const timeline = useRef<gsap.core.Timeline | null>(null)
  const hallStarted = useRef(false)

  useEffect(() => {
    if (phase === 'INITIAL') {
      hallStarted.current = false
      timeline.current?.kill()
      gsap.set(camera.position, { x: 0, y: 0.9, z: 3.2 })
      camera.lookAt(0, 0.2, 0)
      return
    }

    if (phase === 'RING_SELECTED') {
      timeline.current?.kill()
      const tl = gsap.timeline()
      timeline.current = tl
      tl.to(camera.position, {
        x: 0,
        y: 0.7,
        z: 1.8,
        duration: 1.2,
        ease: 'power2.inOut',
        onUpdate: () => camera.lookAt(0, 0.15, 0),
      })
      return () => {
        tl.kill()
      }
    }

    if ((phase === 'CARD_SELECTED' || phase === 'HALL_ENTERING') && !hallStarted.current) {
      hallStarted.current = true
      timeline.current?.kill()
      const tl = gsap.timeline()
      timeline.current = tl
      tl.to(camera.position, {
        x: 0,
        y: 1.4,
        z: -2,
        duration: 1.6,
        ease: 'power2.inOut',
        onUpdate: () => camera.lookAt(0, 1.2, -10),
      })
      tl.to(camera.position, {
        x: 0,
        y: 1.6,
        z: -22,
        duration: 4.5,
        ease: 'power1.inOut',
        onUpdate: () => camera.lookAt(0, 1.4, -34),
      })
      tl.to(camera.position, {
        x: 0,
        y: 1.8,
        z: -29.5,
        duration: 2.2,
        ease: 'power2.out',
        onUpdate: () => camera.lookAt(0, 1.8, -34),
      })
      return () => {
        // Keep hall camera timeline alive across CARD_SELECTED -> HALL_ENTERING
      }
    }

    return () => undefined
  }, [phase, camera])

  return null
}
