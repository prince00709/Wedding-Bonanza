import { useSceneStore } from '../../store/sceneStore'

function Pillar({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh castShadow position={[0, 1.6, 0]}>
        <cylinderGeometry args={[0.18, 0.22, 3.2, 16]} />
        <meshStandardMaterial color="#C9A227" metalness={0.85} roughness={0.28} />
      </mesh>
      <mesh position={[0, 3.3, 0]}>
        <boxGeometry args={[0.5, 0.18, 0.5]} />
        <meshStandardMaterial color="#D4AF7A" metalness={0.9} roughness={0.25} />
      </mesh>
      <mesh position={[0, 0.05, 0]}>
        <boxGeometry args={[0.55, 0.12, 0.55]} />
        <meshStandardMaterial color="#D4AF7A" metalness={0.9} roughness={0.25} />
      </mesh>
    </group>
  )
}

function Chandelier({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh>
        <cylinderGeometry args={[0.05, 0.05, 0.8, 8]} />
        <meshStandardMaterial color="#C9A227" metalness={1} roughness={0.2} />
      </mesh>
      <mesh position={[0, -0.5, 0]}>
        <torusGeometry args={[0.35, 0.03, 12, 32]} />
        <meshStandardMaterial color="#D4AF7A" metalness={1} roughness={0.22} />
      </mesh>
      <pointLight position={[0, -0.5, 0]} intensity={12} color="#FFE4B5" distance={8} />
    </group>
  )
}

function Floral({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh>
        <sphereGeometry args={[0.22, 16, 16]} />
        <meshStandardMaterial color="#7A1832" roughness={0.7} />
      </mesh>
      <mesh position={[0.12, 0.08, 0.05]}>
        <sphereGeometry args={[0.1, 12, 12]} />
        <meshStandardMaterial color="#F7F1E5" roughness={0.6} />
      </mesh>
      <mesh position={[-0.1, 0.1, 0.08]}>
        <sphereGeometry args={[0.08, 12, 12]} />
        <meshStandardMaterial color="#D4AF7A" roughness={0.5} metalness={0.3} />
      </mesh>
    </group>
  )
}

export function WeddingHall() {
  const phase = useSceneStore((s) => s.phase)
  const active =
    phase === 'HALL_ENTERING' ||
    phase === 'STAGE_REVEAL' ||
    phase === 'INVITATION_COMPLETE' ||
    phase === 'CARD_SELECTED'

  if (!active) return null

  return (
    <group position={[0, 0, -18]}>
      <color attach="background" args={['#1A080E']} />
      <fog attach="fog" args={['#1A080E', 8, 35]} />
      <ambientLight intensity={0.3} color="#5C1328" />
      <directionalLight position={[4, 10, 2]} intensity={1.2} color="#FFE4B5" castShadow />

      {/* Floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[14, 40]} />
        <meshStandardMaterial color="#3B121C" roughness={0.35} metalness={0.45} />
      </mesh>
      {/* Runner */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]} receiveShadow>
        <planeGeometry args={[2.2, 36]} />
        <meshStandardMaterial color="#6B1A30" roughness={0.8} />
      </mesh>
      {/* Ceiling */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 4.2, 0]}>
        <planeGeometry args={[14, 40]} />
        <meshStandardMaterial color="#2B0812" roughness={0.9} />
      </mesh>
      {/* Walls */}
      <mesh position={[-6.5, 2, 0]}>
        <boxGeometry args={[0.3, 4.2, 40]} />
        <meshStandardMaterial color="#4A0E1F" roughness={0.85} />
      </mesh>
      <mesh position={[6.5, 2, 0]}>
        <boxGeometry args={[0.3, 4.2, 40]} />
        <meshStandardMaterial color="#4A0E1F" roughness={0.85} />
      </mesh>

      {[-12, -6, 0, 6, 12].map((z) => (
        <group key={z}>
          <Pillar position={[-4.8, 0, z]} />
          <Pillar position={[4.8, 0, z]} />
          <Floral position={[-3.8, 0.3, z]} />
          <Floral position={[3.8, 0.3, z]} />
        </group>
      ))}

      <Chandelier position={[0, 4, -8]} />
      <Chandelier position={[0, 4, 0]} />
      <Chandelier position={[0, 4, 8]} />
    </group>
  )
}
