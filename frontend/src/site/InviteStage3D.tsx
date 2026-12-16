import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { ContactShadows } from '@react-three/drei'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { paintCardBack, paintCardFace } from './cardTexture'
import type { SampleInvite } from './siteData'

const CARD_W = 2
const CARD_H = 2.8
const CARD_D = 0.03

interface Slot {
  position: [number, number, number]
  rotation: [number, number, number]
  delay: number
}

// Lead card centred and forward; supporting cards fanned behind it.
const SLOTS: Slot[] = [
  { position: [0.1, 0.05, 0.5], rotation: [0, -0.1, 0.015], delay: 0.15 },
  { position: [-1.25, -0.05, -0.55], rotation: [0, 0.3, 0.07], delay: 0.32 },
  { position: [1.35, -0.1, -0.7], rotation: [0, -0.38, -0.06], delay: 0.42 },
]

function useCardMaterials(sample: SampleInvite) {
  const [mats, setMats] = useState<THREE.Material[] | null>(null)
  const gl = useThree((s) => s.gl)

  useEffect(() => {
    let alive = true
    const edge = new THREE.MeshStandardMaterial({ color: '#c9a063', metalness: 1, roughness: 0.32 })
    void Promise.all([paintCardFace(sample), paintCardBack(sample)]).then(([face, back]) => {
      if (!alive) return
      const toTex = (c: HTMLCanvasElement) => {
        const t = new THREE.CanvasTexture(c)
        t.colorSpace = THREE.SRGBColorSpace
        t.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy())
        return t
      }
      const front = new THREE.MeshStandardMaterial({ map: toTex(face), roughness: 0.62, metalness: 0.02 })
      const rear = new THREE.MeshStandardMaterial({ map: toTex(back), roughness: 0.7 })
      // Box face order: +x, -x, +y, -y, +z (front), -z (back)
      setMats([edge, edge, edge, edge, front, rear])
    })
    return () => {
      alive = false
    }
  }, [sample, gl])

  useEffect(
    () => () => {
      mats?.forEach((m) => {
        const mm = m as THREE.MeshStandardMaterial
        mm.map?.dispose()
        mm.dispose()
      })
    },
    [mats],
  )

  return mats
}

function Card({ sample, slot, startedAt }: { sample: SampleInvite; slot: Slot; startedAt: React.MutableRefObject<number> }) {
  const ref = useRef<THREE.Mesh>(null)
  const mats = useCardMaterials(sample)
  const geometry = useMemo(() => new THREE.BoxGeometry(CARD_W, CARD_H, CARD_D), [])

  useEffect(() => () => geometry.dispose(), [geometry])

  useFrame((state, delta) => {
    const mesh = ref.current
    if (!mesh || !mats) return
    const t = state.clock.elapsedTime - startedAt.current - slot.delay
    const arrived = t > 0
    const [px, py, pz] = slot.position
    const [rx, ry, rz] = slot.rotation
    const idle = arrived ? Math.sin(state.clock.elapsedTime * 0.55 + slot.delay * 8) * 0.035 : 0
    const k = arrived ? 3.2 : 0
    mesh.position.x = THREE.MathUtils.damp(mesh.position.x, px, k, delta)
    mesh.position.y = THREE.MathUtils.damp(mesh.position.y, py + idle, k, delta)
    mesh.position.z = THREE.MathUtils.damp(mesh.position.z, pz, k, delta)
    mesh.rotation.x = THREE.MathUtils.damp(mesh.rotation.x, rx, k, delta)
    mesh.rotation.y = THREE.MathUtils.damp(mesh.rotation.y, ry, k, delta)
    mesh.rotation.z = THREE.MathUtils.damp(mesh.rotation.z, rz, k, delta)
  })

  if (!mats) return null

  return (
    <mesh
      ref={ref}
      geometry={geometry}
      material={mats}
      castShadow
      position={[slot.position[0] * 0.4, -3.6, slot.position[2] - 0.6]}
      rotation={[0.9, slot.rotation[1] * 2, slot.rotation[2] * 3]}
    />
  )
}

function Rig({ samples }: { samples: SampleInvite[] }) {
  const group = useRef<THREE.Group>(null)
  const light = useRef<THREE.PointLight>(null)
  const startedAt = useRef(0)
  const { pointer, clock, camera, size, gl } = useThree()

  useEffect(() => {
    startedAt.current = clock.elapsedTime
  }, [clock])

  // Portrait stages frame the lead card tighter and let the fan bleed off the edges.
  useEffect(() => {
    camera.position.z = size.width / size.height < 0.85 ? 9.2 : 10.5
    camera.updateProjectionMatrix()
  }, [camera, size.width, size.height])

  useFrame((_, delta) => {
    const g = group.current
    if (!g) return
    // Measured from the stage itself so stacked layouts start level when the stage scrolls into view.
    const rect = gl.domElement.getBoundingClientRect()
    const scroll = THREE.MathUtils.clamp(-rect.top / Math.max(1, rect.height), 0, 1)
    g.rotation.y = THREE.MathUtils.damp(g.rotation.y, pointer.x * 0.22 + scroll * 0.35, 2.4, delta)
    g.rotation.x = THREE.MathUtils.damp(g.rotation.x, -pointer.y * 0.1 + scroll * 0.12, 2.4, delta)
    g.position.y = THREE.MathUtils.damp(g.position.y, scroll * 0.6, 3, delta)
    if (light.current) {
      light.current.position.x = THREE.MathUtils.damp(light.current.position.x, pointer.x * 3.2, 3, delta)
      light.current.position.y = THREE.MathUtils.damp(light.current.position.y, 1.2 + pointer.y * 2, 3, delta)
    }
  })

  return (
    <>
      <ambientLight intensity={0.55} color="#f5e6d3" />
      <directionalLight position={[-3, 4, 5]} intensity={1.6} color="#ffe7c4" castShadow />
      <directionalLight position={[4, -1, 2]} intensity={0.35} color="#c9a6ff" />
      <pointLight ref={light} position={[0, 1.2, 2.6]} intensity={6} distance={7} color="#ffd9a0" />
      <group ref={group}>
        {samples.slice(0, SLOTS.length).map((s, i) => (
          <Card key={s.id} sample={s} slot={SLOTS[i]} startedAt={startedAt} />
        ))}
      </group>
      <ContactShadows position={[0, -1.75, 0]} opacity={0.55} scale={9} blur={2.6} far={3.2} color="#000000" />
    </>
  )
}

export default function InviteStage3D({ samples, onReady }: { samples: SampleInvite[]; onReady?: () => void }) {
  const host = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(true)

  useEffect(() => {
    const el = host.current
    if (!el) return
    const io = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { rootMargin: '120px' })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  return (
    <div ref={host} className="stage3d" aria-hidden="true">
      <Canvas
        frameloop={visible ? 'always' : 'never'}
        dpr={[1, 1.6]}
        camera={{ position: [0, 0, 10.5], fov: 30 }}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
        onCreated={({ gl }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping
          gl.toneMappingExposure = 1.05
          onReady?.()
        }}
      >
        <Rig samples={samples} />
      </Canvas>
    </div>
  )
}
