import { Environment } from '@react-three/drei'

export function VelvetEnvironment() {
  return (
    <>
      <color attach="background" args={['#2B0812']} />
      <fog attach="fog" args={['#2B0812', 6, 22]} />
      <ambientLight intensity={0.35} color="#5C1328" />
      <spotLight
        position={[2, 5, 3]}
        angle={0.55}
        penumbra={0.7}
        intensity={18}
        color="#D4AF7A"
        castShadow
      />
      <pointLight position={[-2, 2, 2]} intensity={6} color="#C9A227" />
      <pointLight position={[0, -1, 3]} intensity={3} color="#8B1E3F" />
      <mesh position={[0, 0, -3]} scale={[14, 10, 1]} receiveShadow>
        <planeGeometry />
        <meshStandardMaterial color="#4A0E1F" roughness={0.92} metalness={0.05} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.35, 0]} receiveShadow>
        <circleGeometry args={[4.5, 64]} />
        <meshStandardMaterial color="#3A0B18" roughness={0.88} metalness={0.08} />
      </mesh>
      <Environment preset="warehouse" environmentIntensity={0.25} />
    </>
  )
}
