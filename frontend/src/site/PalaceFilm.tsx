import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useTexture } from '@react-three/drei'
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, type MutableRefObject } from 'react'
import * as THREE from 'three'
import { paintCardBack, paintCardFace } from './cardTexture'
import type { SampleInvite } from './siteData'

const { clamp, lerp, damp, smoothstep } = THREE.MathUtils
const seg = (p: number, a: number, b: number) => clamp((p - a) / (b - a), 0, 1)
const inOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const out = (t: number) => 1 - Math.pow(1 - t, 3)

const R = '/invitation/royal/'
const URLS = {
  sky: R + 'Dreamy-Pink-Palace-Lake-Terrace.webp',
  floral: R + 'Gold-Floral-Arch.webp',
  palace: R + 'palace-arch.webp',
  fountain: R + 'Tiered-Fountain.webp',
  couple: '/invitation/couple-cutout.png',
  lamp: R + 'lamp.webp',
  lantern: R + 'lantern.webp',
  fanush: R + 'fanush-lantern.png',
  flower: R + 'flower.webp',
  garland: R + 'Watercolor-Pink-Floral-Corner-Garland.webp',
  birds: R + 'Pink-Birds.webp',
}

const NIGHT = new THREE.Color('#120a0d')
const DAWN = new THREE.Color('#ecc9c1')

/** Shared, per-frame film state. Written by Director, read by everything else. */
interface Film {
  p: number
  dawn: number
  portrait: boolean
}

/* ——— Small procedural textures ——— */

function canvasTexture(size: number, paint: (ctx: CanvasRenderingContext2D, s: number) => void, srgb = true) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  paint(c.getContext('2d')!, size)
  const t = new THREE.CanvasTexture(c)
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  return t
}

function useProceduralTextures(sample: SampleInvite) {
  const [seal, setSeal] = useState<THREE.Texture | null>(null)
  const tex = useMemo(
    () => ({
      glow: canvasTexture(128, (ctx, s) => {
        const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2)
        g.addColorStop(0, 'rgba(255,236,200,1)')
        g.addColorStop(0.25, 'rgba(255,196,120,0.55)')
        g.addColorStop(1, 'rgba(255,160,90,0)')
        ctx.fillStyle = g
        ctx.fillRect(0, 0, s, s)
      }),
      petal: canvasTexture(
        64,
        (ctx, s) => {
          const g = ctx.createRadialGradient(s * 0.45, s * 0.5, 0, s / 2, s / 2, s / 2)
          g.addColorStop(0, '#fff')
          g.addColorStop(0.75, '#fff')
          g.addColorStop(1, 'rgba(255,255,255,0)')
          ctx.fillStyle = g
          ctx.beginPath()
          ctx.ellipse(s / 2, s / 2, s * 0.48, s * 0.3, 0.3, 0, Math.PI * 2)
          ctx.fill()
        },
        false,
      ),
      liner: canvasTexture(512, (ctx, s) => {
        ctx.fillStyle = '#5a1826'
        ctx.fillRect(0, 0, s, s)
        ctx.strokeStyle = 'rgba(223,192,122,0.32)'
        ctx.lineWidth = 2
        const step = s / 8
        for (let i = -s; i < s * 2; i += step) {
          ctx.beginPath()
          ctx.moveTo(i, 0)
          ctx.lineTo(i + s, s)
          ctx.moveTo(i + s, 0)
          ctx.lineTo(i, s)
          ctx.stroke()
        }
        ctx.fillStyle = 'rgba(223,192,122,0.55)'
        for (let x = 0; x <= s; x += step) for (let y = 0; y <= s; y += step) ctx.fillRect(x - 2, y - 2, 4, 4)
      }),
    }),
    [],
  )

  useEffect(() => {
    let alive = true
    let made: THREE.Texture | null = null
    void document.fonts
      .load('120px "Great Vibes"')
      .catch(() => undefined)
      .then(() => {
        if (!alive) return
        made = canvasTexture(256, (ctx, s) => {
          const g = ctx.createRadialGradient(s * 0.4, s * 0.38, 0, s / 2, s / 2, s / 2)
          g.addColorStop(0, '#f3d692')
          g.addColorStop(0.6, '#c99a48')
          g.addColorStop(1, '#8a6224')
          ctx.fillStyle = g
          ctx.fillRect(0, 0, s, s)
          ctx.strokeStyle = 'rgba(92,60,18,0.55)'
          ctx.lineWidth = 6
          ctx.beginPath()
          ctx.arc(s / 2, s / 2, s * 0.36, 0, Math.PI * 2)
          ctx.stroke()
          ctx.fillStyle = '#6a4714'
          ctx.font = '104px "Great Vibes", cursive'
          ctx.textAlign = 'center'
          ctx.textBaseline = 'middle'
          ctx.fillText(sample.partnerA[0] + sample.partnerB[0], s / 2, s / 2 + 6)
        })
        setSeal(made)
      })
    return () => {
      alive = false
      made?.dispose()
    }
  }, [sample])

  useEffect(() => () => Object.values(tex).forEach((t) => t.dispose()), [tex])
  return { ...tex, seal }
}

/* ——— Image cut-outs placed in depth ——— */

function Cutout({
  map,
  height,
  position,
  flip = false,
  fog = true,
  tint,
}: {
  map: THREE.Texture
  height: number
  position: [number, number, number]
  flip?: boolean
  fog?: boolean
  tint?: THREE.ColorRepresentation
}) {
  const img = map.image as { width: number; height: number }
  const width = (height * img.width) / img.height
  return (
    <mesh position={position} scale={[flip ? -1 : 1, 1, 1]}>
      <planeGeometry args={[width, height]} />
      <meshBasicMaterial map={map} transparent alphaTest={0.02} depthWrite={false} toneMapped={false} fog={fog} color={tint} />
    </mesh>
  )
}

function Backdrop({ map }: { map: THREE.Texture }) {
  const size = useThree((s) => s.size)
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const z = -60
  const dist = 12 - z
  const needH = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * dist * 1.12
  const img = map.image as { width: number; height: number }
  const imgAspect = img.width / img.height
  const h = needH * Math.max(1, size.width / size.height / imgAspect)
  return (
    <mesh position={[0, 4, z]}>
      <planeGeometry args={[h * imgAspect, h]} />
      <meshBasicMaterial map={map} toneMapped={false} fog />
    </mesh>
  )
}

/* ——— Director: smooths progress, drives camera, fog and light ——— */

function Director({ progress, film }: { progress: MutableRefObject<number>; film: Film }) {
  const { camera, scene, pointer, size } = useThree()
  const fog = useMemo(() => new THREE.Fog(NIGHT.clone(), 6, 30), [])
  const bg = useMemo(() => NIGHT.clone(), [])

  useLayoutEffect(() => {
    scene.fog = fog
    scene.background = bg
    return () => {
      scene.fog = null
      scene.background = null
    }
  }, [scene, fog, bg])

  useLayoutEffect(() => {
    const cam = camera as THREE.PerspectiveCamera
    film.portrait = size.width / size.height < 0.85
    cam.fov = film.portrait ? 56 : 38
    cam.updateProjectionMatrix()
  }, [camera, size.width, size.height, film])

  useFrame((state, dt) => {
    film.p = damp(film.p, progress.current, 5, dt)
    const t = film.p
    film.dawn = smoothstep(t, 0.45, 0.9)

    const travel = inOut(seg(t, 0.5, 0.97))
    const z = lerp(12, -20, travel)
    const y = lerp(0, 0.35, travel) + Math.sin(travel * Math.PI) * 0.5
    const breathe = Math.sin(state.clock.elapsedTime * 0.45) * 0.05
    camera.position.x = damp(camera.position.x, pointer.x * 0.32, 2.2, dt)
    camera.position.y = damp(camera.position.y, y + breathe + pointer.y * 0.18, 2.2, dt)
    camera.position.z = z
    camera.lookAt(camera.position.x * 0.5, y * 0.7, z - 12)

    fog.color.copy(NIGHT).lerp(DAWN, film.dawn)
    bg.copy(fog.color)
    fog.near = lerp(6, 30, film.dawn)
    fog.far = lerp(30, 170, film.dawn)
  })

  return null
}

function Lights({ film }: { film: Film }) {
  const ambient = useRef<THREE.AmbientLight>(null)
  const follow = useRef<THREE.PointLight>(null)
  const pointer = useThree((s) => s.pointer)
  useFrame((_, dt) => {
    if (ambient.current) ambient.current.intensity = lerp(0.35, 1.4, film.dawn)
    if (follow.current) {
      follow.current.position.x = damp(follow.current.position.x, 1.2 + pointer.x * 3, 3, dt)
      follow.current.position.y = damp(follow.current.position.y, 0.8 + pointer.y * 2, 3, dt)
    }
  })
  return (
    <>
      <ambientLight ref={ambient} intensity={0.35} color="#f5e1d6" />
      <directionalLight position={[-4, 6, 12]} intensity={1.35} color="#ffe2bd" />
      <directionalLight position={[5, -2, 8]} intensity={0.5} color="#c6a2ff" />
      <pointLight ref={follow} position={[1.2, 0.8, 9]} intensity={3.2} distance={9} decay={1.4} color="#ffd59a" />
    </>
  )
}

/* ——— The envelope, its seal and the card ——— */

const ENV_W = 2.6
const ENV_H = 1.9
const CARD_W = 1.5
const CARD_H = 2.1

function useCardMaterials(sample: SampleInvite) {
  const [mats, setMats] = useState<THREE.MeshStandardMaterial[] | null>(null)
  const gl = useThree((s) => s.gl)
  useEffect(() => {
    let alive = true
    let made: THREE.MeshStandardMaterial[] = []
    void Promise.all([paintCardFace(sample), paintCardBack(sample)]).then(([face, back]) => {
      if (!alive) return
      const toTex = (c: HTMLCanvasElement) => {
        const t = new THREE.CanvasTexture(c)
        t.colorSpace = THREE.SRGBColorSpace
        t.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy())
        return t
      }
      const edge = new THREE.MeshStandardMaterial({ color: '#c9a063', metalness: 0.9, roughness: 0.35, transparent: true })
      const front = new THREE.MeshStandardMaterial({ map: toTex(face), roughness: 0.6, transparent: true })
      const rear = new THREE.MeshStandardMaterial({ map: toTex(back), roughness: 0.65, transparent: true })
      made = [edge, edge, edge, edge, front, rear]
      setMats(made)
    })
    return () => {
      alive = false
      new Set(made).forEach((m) => {
        m.map?.dispose()
        m.dispose()
      })
    }
  }, [sample, gl])
  return mats
}

function Envelope({
  sample,
  film,
  liner,
  seal,
}: {
  sample: SampleInvite
  film: Film
  liner: THREE.Texture
  seal: THREE.Texture | null
}) {
  const env = useRef<THREE.Group>(null)
  const flap = useRef<THREE.Group>(null)
  const sealL = useRef<THREE.Mesh>(null)
  const sealR = useRef<THREE.Mesh>(null)
  const card = useRef<THREE.Mesh>(null)
  const pointer = useThree((s) => s.pointer)
  const cardMats = useCardMaterials(sample)

  const geo = useMemo(() => {
    const pocket = new THREE.Shape()
    pocket.moveTo(-ENV_W / 2, -ENV_H / 2)
    pocket.lineTo(ENV_W / 2, -ENV_H / 2)
    pocket.lineTo(ENV_W / 2, ENV_H / 2)
    pocket.lineTo(0, -0.08)
    pocket.lineTo(-ENV_W / 2, ENV_H / 2)
    pocket.closePath()
    const flapShape = new THREE.Shape()
    flapShape.moveTo(-ENV_W / 2, 0)
    flapShape.lineTo(ENV_W / 2, 0)
    flapShape.quadraticCurveTo(0.25, -1.08, 0, -1.2)
    flapShape.quadraticCurveTo(-0.25, -1.08, -ENV_W / 2, 0)
    const half = (start: number) => {
      const g = new THREE.CylinderGeometry(0.22, 0.22, 0.05, 40, 1, false, start, Math.PI)
      g.rotateX(Math.PI / 2)
      return g
    }
    return {
      back: new THREE.PlaneGeometry(ENV_W, ENV_H),
      pocket: new THREE.ShapeGeometry(pocket),
      flap: new THREE.ShapeGeometry(flapShape, 24),
      sealR: half(0),
      sealL: half(Math.PI),
      card: new THREE.BoxGeometry(CARD_W, CARD_H, 0.012),
    }
  }, [])
  useEffect(() => () => Object.values(geo).forEach((g) => g.dispose()), [geo])

  const mats = useMemo(() => {
    const paper = new THREE.MeshStandardMaterial({ color: sample.paper, roughness: 0.9, side: THREE.DoubleSide })
    const pocket = new THREE.MeshStandardMaterial({ color: new THREE.Color(sample.paper).offsetHSL(0, 0, -0.02), roughness: 0.88 })
    const flapOut = new THREE.MeshStandardMaterial({ color: new THREE.Color(sample.paper).offsetHSL(0, 0.03, -0.08), roughness: 0.85, side: THREE.FrontSide })
    const sealSide = new THREE.MeshStandardMaterial({ color: '#a87a34', metalness: 0.85, roughness: 0.3, transparent: true })
    return { paper, pocket, flapOut, sealSide }
  }, [sample])
  const linerMat = useMemo(() => new THREE.MeshStandardMaterial({ map: liner, roughness: 0.8, side: THREE.BackSide }), [liner])
  const backInner = useMemo(() => new THREE.MeshStandardMaterial({ map: liner, roughness: 0.8 }), [liner])
  const sealCap = useMemo(
    () => new THREE.MeshStandardMaterial({ map: seal ?? undefined, color: seal ? '#ffffff' : '#c99a48', metalness: 0.75, roughness: 0.32, transparent: true }),
    [seal],
  )
  useEffect(
    () => () => {
      ;[...Object.values(mats), linerMat, backInner, sealCap].forEach((m) => m.dispose())
    },
    [mats, linerMat, backInner, sealCap],
  )
  const sealMats = useMemo(() => [mats.sealSide, sealCap, mats.sealSide], [mats, sealCap])

  const tmp = useMemo(
    () => ({ v: new THREE.Vector3(), a: new THREE.Vector3(), q: new THREE.Quaternion(), q2: new THREE.Quaternion(), e: new THREE.Euler(), target: new THREE.Vector3(), far: new THREE.Vector3() }),
    [],
  )

  useFrame((state) => {
    const g = env.current
    if (!g) return
    const t = film.p
    const time = state.clock.elapsedTime
    const portrait = film.portrait

    // Envelope pose: floats, follows the pointer, then sinks away once the card is out.
    const base = portrait ? { x: 0, y: 0.75, z: 5, s: 0.78 } : { x: 1.7, y: -0.3, z: 4.6, s: 1 }
    const sink = inOut(seg(t, 0.33, 0.47))
    const settle = 1 - seg(t, 0.3, 0.4)
    g.visible = t < 0.62
    g.scale.setScalar(base.s)
    g.position.set(base.x, base.y + Math.sin(time * 0.8) * 0.04 * settle - sink * 3.6, base.z - sink * 1.2)
    g.rotation.set(-0.1 - pointer.y * 0.08 * settle + sink * 0.6, (portrait ? 0 : -0.22) + pointer.x * 0.16 * settle + Math.sin(time * 0.5) * 0.025, 0)

    // Seal: pressed, cracked, halves thrown apart.
    const press = seg(t, 0.035, 0.065)
    const crack = seg(t, 0.065, 0.15)
    const sealFade = 1 - seg(t, 0.1, 0.15)
    ;[sealL.current, sealR.current].forEach((m, i) => {
      if (!m) return
      const dir = i === 0 ? -1 : 1
      const c = out(crack)
      m.visible = sealFade > 0.001
      m.position.set(dir * c * 0.95, -0.2 - crack * crack * 1.4, 0.08 + c * 0.5)
      m.rotation.set(c * 0.6, dir * c * 1.6, dir * c * 1.1)
      m.scale.setScalar(1 - press * 0.08 + crack * 0.08)
      const ms = m.material as THREE.Material[]
      ms.forEach((mm) => (mm.opacity = sealFade))
    })

    // Flap opens on its hinge and folds behind the card. It must swing past flat (> PI) so its tip
    // leans away from the camera; short of PI the tip sits in front of the rising card and slices it.
    const f = inOut(seg(t, 0.1, 0.22))
    if (flap.current) {
      flap.current.rotation.x = -f * Math.PI * 1.04
      flap.current.position.z = f > 0.5 ? -0.02 : 0.05
    }

    // Card: rises out of the pocket, turns upright, comes forward, flips, then leads the way into the palace.
    const m = card.current
    if (!m) return
    const rise = inOut(seg(t, 0.19, 0.31))
    const upright = inOut(seg(t, 0.26, 0.36))
    const present = inOut(seg(t, 0.31, 0.44))
    const flip = inOut(seg(t, 0.42, 0.52))
    const lead = inOut(seg(t, 0.52, 0.86))
    const fade = 1 - seg(t, 0.76, 0.86)

    g.updateMatrixWorld()
    const a = g.localToWorld(tmp.a.set(0, rise * 2.15, 0.012))
    g.getWorldQuaternion(tmp.q).multiply(tmp.q2.setFromEuler(tmp.e.set(0, 0, (Math.PI / 2) * (1 - upright))))

    tmp.target.set(portrait ? 0 : 1.45, portrait ? 0.55 : -0.12, portrait ? 7.2 : 6.6)
    tmp.far.set(0, 1.1, -32)
    const wobble = Math.sin(time * 0.9) * 0.04 * (1 - lead)
    const presentQ = tmp.q2.setFromEuler(tmp.e.set(wobble - pointer.y * 0.1 * (1 - lead), flip * Math.PI + lead * Math.PI + pointer.x * 0.18 * (1 - lead), wobble * 0.5))

    tmp.v.copy(a).lerp(tmp.target, present)
    if (lead > 0) tmp.v.lerp(tmp.far, lead)
    m.position.copy(tmp.v)
    m.quaternion.copy(tmp.q).slerp(presentQ, present)
    m.scale.setScalar(lerp(base.s, 1, present))
    m.visible = fade > 0.001
    if (cardMats) cardMats.forEach((mm) => (mm.opacity = fade))
  })

  return (
    <>
      <group ref={env}>
        <mesh geometry={geo.back} material={backInner} position={[0, 0, 0]} />
        <mesh geometry={geo.back} material={mats.paper} position={[0, 0, -0.004]} rotation={[0, Math.PI, 0]} />
        <mesh geometry={geo.pocket} material={mats.pocket} position={[0, 0, 0.03]} />
        <group ref={flap} position={[0, ENV_H / 2, 0.05]}>
          <mesh geometry={geo.flap} material={mats.flapOut} />
          <mesh geometry={geo.flap} material={linerMat} />
        </group>
        <mesh ref={sealL} geometry={geo.sealL} material={sealMats} />
        <mesh ref={sealR} geometry={geo.sealR} material={sealMats} />
      </group>
      {cardMats && <mesh ref={card} geometry={geo.card} material={cardMats} />}
    </>
  )
}

/* ——— Atmosphere: lanterns, petals, dust ——— */

function Lanterns({ fanush, glow }: { fanush: THREE.Texture; glow: THREE.Texture }) {
  const group = useRef<THREE.Group>(null)
  const items = useMemo(() => {
    const rnd = mulberry(7)
    return Array.from({ length: 16 }, () => ({
      x: (rnd() - 0.5) * 18,
      z: -6 - rnd() * 40,
      y0: rnd() * 16,
      speed: 0.18 + rnd() * 0.25,
      sway: rnd() * Math.PI * 2,
      s: 0.5 + rnd() * 0.5,
    }))
  }, [])
  const lanternColor = useMemo(() => new THREE.Color(1.5, 1.25, 1.05), [])
  useFrame((state) => {
    const g = group.current
    if (!g) return
    const time = state.clock.elapsedTime
    g.children.forEach((child, i) => {
      const it = items[i]
      child.position.set(it.x + Math.sin(time * 0.3 + it.sway) * 0.4, ((it.y0 + time * it.speed) % 16) - 5, it.z)
    })
  })
  return (
    <group ref={group}>
      {items.map((it, i) => (
        <group key={i} scale={it.s}>
          <sprite scale={[2.6, 2.6, 1]}>
            <spriteMaterial map={glow} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} opacity={0.55} toneMapped={false} />
          </sprite>
          <mesh>
            <planeGeometry args={[0.8, 0.99]} />
            <meshBasicMaterial map={fanush} transparent alphaTest={0.02} depthWrite={false} fog={false} toneMapped={false} color={lanternColor} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

function Petals({ petal, film }: { petal: THREE.Texture; film: Film }) {
  const COUNT = 240
  const mesh = useRef<THREE.InstancedMesh>(null)
  const data = useMemo(() => {
    const rnd = mulberry(11)
    return Array.from({ length: COUNT }, () => ({
      x: (rnd() - 0.5) * 16,
      z: 10 - rnd() * 52,
      y0: rnd() * 14,
      speed: 0.25 + rnd() * 0.45,
      phase: rnd() * Math.PI * 2,
      spin: 0.6 + rnd() * 1.6,
      s: 0.6 + rnd() * 0.8,
    }))
  }, [])
  const dummy = useMemo(() => new THREE.Object3D(), [])
  const material = useRef<THREE.MeshBasicMaterial>(null)

  useLayoutEffect(() => {
    const m = mesh.current
    if (!m) return
    const palette = ['#f6b7c4', '#f2a0b4', '#fbd3da', '#e98aa2', '#fff0f0'].map((c) => new THREE.Color(c))
    for (let i = 0; i < COUNT; i++) m.setColorAt(i, palette[i % palette.length])
    if (m.instanceColor) m.instanceColor.needsUpdate = true
  }, [])

  useFrame((state) => {
    const m = mesh.current
    if (!m) return
    const time = state.clock.elapsedTime
    for (let i = 0; i < COUNT; i++) {
      const d = data[i]
      const y = 8 - ((d.y0 + time * d.speed) % 14)
      dummy.position.set(d.x + Math.sin(time * 0.6 + d.phase) * 0.6, y, d.z)
      dummy.rotation.set(time * d.spin + d.phase, time * d.spin * 0.7, Math.sin(time + d.phase))
      dummy.scale.setScalar(d.s)
      dummy.updateMatrix()
      m.setMatrixAt(i, dummy.matrix)
    }
    m.instanceMatrix.needsUpdate = true
    if (material.current) material.current.opacity = 0.35 + film.dawn * 0.65
  })

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, COUNT]} frustumCulled={false}>
      <planeGeometry args={[0.16, 0.11]} />
      <meshBasicMaterial ref={material} alphaMap={petal} transparent depthWrite={false} side={THREE.DoubleSide} toneMapped={false} />
    </instancedMesh>
  )
}

function Dust() {
  const points = useRef<THREE.Points>(null)
  const geometry = useMemo(() => {
    const rnd = mulberry(23)
    const n = 700
    const pos = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (rnd() - 0.5) * 20
      pos[i * 3 + 1] = (rnd() - 0.5) * 12
      pos[i * 3 + 2] = 10 - rnd() * 50
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    return g
  }, [])
  useEffect(() => () => geometry.dispose(), [geometry])
  useFrame((state) => {
    if (points.current) {
      points.current.rotation.y = Math.sin(state.clock.elapsedTime * 0.05) * 0.08
      points.current.position.y = Math.sin(state.clock.elapsedTime * 0.2) * 0.2
    }
  })
  return (
    <points ref={points} geometry={geometry}>
      <pointsMaterial size={0.045} color="#f3cf86" transparent opacity={0.7} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} toneMapped={false} />
    </points>
  )
}

const FLOWER_H = 3.8

/** A bouquet at a pillar base, swaying side to side from its stems. */
function SwayingFlower({ map, x, flip = false, phase }: { map: THREE.Texture; x: number; flip?: boolean; phase: number }) {
  const ref = useRef<THREE.Group>(null)
  useFrame((state) => {
    if (!ref.current) return
    const t = state.clock.elapsedTime
    ref.current.rotation.z = Math.sin(t * 0.9 + phase) * 0.06 + Math.sin(t * 2.1 + phase * 1.7) * 0.012
  })
  return (
    <group ref={ref} position={[x, -5.75, -5]}>
      <Cutout map={map} height={FLOWER_H} position={[0, FLOWER_H / 2, 0]} flip={flip} />
    </group>
  )
}

function Birds({ map }: { map: THREE.Texture }) {
  const ref = useRef<THREE.Group>(null)
  useFrame((state) => {
    if (ref.current) {
      const t = state.clock.elapsedTime
      ref.current.position.set(-14 + ((t * 0.6) % 30), 7 + Math.sin(t * 0.4) * 0.6, -44)
    }
  })
  return (
    <group ref={ref}>
      <Cutout map={map} height={2.4} position={[0, 0, 0]} />
    </group>
  )
}

function mulberry(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/* ——— Scene ——— */

function World({ sample, progress, onReady }: { sample: SampleInvite; progress: MutableRefObject<number>; onReady: () => void }) {
  const film = useMemo<Film>(() => ({ p: progress.current, dawn: 0, portrait: false }), [progress])
  const maps = useTexture(URLS)
  const gl = useThree((s) => s.gl)
  const { glow, petal, liner, seal } = useProceduralTextures(sample)

  useLayoutEffect(() => {
    const aniso = Math.min(8, gl.capabilities.getMaxAnisotropy())
    Object.values(maps).forEach((t) => {
      t.colorSpace = THREE.SRGBColorSpace
      t.anisotropy = aniso
      t.needsUpdate = true
    })
  }, [maps, gl])

  useEffect(() => {
    onReady()
  }, [onReady])

  return (
    <>
      <Director progress={progress} film={film} />
      <Lights film={film} />

      <Backdrop map={maps.sky} />
      <Birds map={maps.birds} />
      <Cutout map={maps.fountain} height={6} position={[0, -3.2, -36]} />
      <Cutout map={maps.couple} height={3.6} position={[0, -0.85, -27]} />
      <Cutout map={maps.garland} height={2.3} position={[-2.7, 1.5, -25]} />
      <Cutout map={maps.garland} height={2.3} position={[2.7, 1.5, -25]} flip />
      <Cutout map={maps.lantern} height={2.6} position={[-3.2, 2.7, -23]} />
      <Cutout map={maps.lantern} height={2.6} position={[3.2, 2.7, -23]} />
      <Cutout map={maps.palace} height={16} position={[0, 1, -18]} />
      <Cutout map={maps.lamp} height={2} position={[-3.6, 3.1, -12]} />
      <Cutout map={maps.lamp} height={2} position={[3.6, 3.1, -12]} />
      <sprite position={[-3.6, 2.7, -11.9]} scale={[3.2, 3.2, 1]}>
        <spriteMaterial map={glow} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} opacity={0.6} />
      </sprite>
      <sprite position={[3.6, 2.7, -11.9]} scale={[3.2, 3.2, 1]}>
        <spriteMaterial map={glow} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} opacity={0.6} />
      </sprite>
      <Cutout map={maps.floral} height={11} position={[0, -0.3, -6]} />
      <SwayingFlower map={maps.flower} x={-2.9} flip phase={0} />
      <SwayingFlower map={maps.flower} x={2.9} phase={1.9} />

      <Lanterns fanush={maps.fanush} glow={glow} />
      <Petals petal={petal} film={film} />
      <Dust />
      <Envelope sample={sample} film={film} liner={liner} seal={seal} />
    </>
  )
}

export default function PalaceFilm({
  sample,
  progress,
  active,
  onReady,
}: {
  sample: SampleInvite
  progress: MutableRefObject<number>
  active: boolean
  onReady: () => void
}) {
  return (
    <Canvas
      className="film__canvas"
      frameloop={active ? 'always' : 'never'}
      dpr={[1, 1.75]}
      camera={{ position: [0, 0, 12], fov: 38, near: 0.1, far: 200 }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping
        gl.toneMappingExposure = 0.95
      }}
    >
      <Suspense fallback={null}>
        <World sample={sample} progress={progress} onReady={onReady} />
      </Suspense>
    </Canvas>
  )
}
