import { useSceneStore } from '../../store/sceneStore'

export function WeddingStage() {
  const phase = useSceneStore((s) => s.phase)
  const active =
    phase === 'HALL_ENTERING' ||
    phase === 'STAGE_REVEAL' ||
    phase === 'INVITATION_COMPLETE' ||
    phase === 'CARD_SELECTED'

  if (!active) return null

  return (
    <group position={[0, 0, -34]}>
      <mesh position={[0, 0.35, 0]} castShadow receiveShadow>
        <boxGeometry args={[8, 0.7, 4]} />
        <meshStandardMaterial color="#5C1328" roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.72, 0]}>
        <boxGeometry args={[7.6, 0.05, 3.6]} />
        <meshStandardMaterial color="#C9A227" metalness={0.8} roughness={0.3} />
      </mesh>
      {/* Backdrop arch */}
      <mesh position={[0, 2.4, -1.6]}>
        <boxGeometry args={[6, 3.5, 0.2]} />
        <meshStandardMaterial color="#3A0B18" roughness={0.85} />
      </mesh>
      <mesh position={[0, 3.8, -1.5]}>
        <torusGeometry args={[1.6, 0.06, 16, 48, Math.PI]} />
        <meshStandardMaterial color="#D4AF7A" metalness={1} roughness={0.22} />
      </mesh>
      <pointLight position={[0, 3, 1]} intensity={20} color="#FFE6B0" distance={12} />
      <spotLight position={[0, 5, 3]} angle={0.5} penumbra={0.6} intensity={30} color="#FFF1D0" />
    </group>
  )
}
