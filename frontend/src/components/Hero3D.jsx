import { Canvas } from '@react-three/fiber'
import { Float, MeshDistortMaterial, OrbitControls } from '@react-three/drei'

export default function Hero3D() {
  return (
    <Canvas camera={{ position: [0, 0, 5], fov: 45 }} dpr={[1, 1.5]}>
      <ambientLight intensity={0.5} />
      <directionalLight position={[3, 3, 5]} intensity={2.5} />
      <pointLight position={[-4, -2, 2]} intensity={40} color="#d946ef" />
      <pointLight position={[4, 2, -2]} intensity={40} color="#22d3ee" />

      <Float speed={2} rotationIntensity={0.8} floatIntensity={1.5}>
        <mesh>
          <icosahedronGeometry args={[1.5, 8]} />
          <MeshDistortMaterial
            color="#6366f1"
            distort={0.4}
            speed={2}
            roughness={0.15}
            metalness={0.3}
          />
        </mesh>
      </Float>

      <Float speed={3} floatIntensity={2}>
        <mesh position={[-2.4, -1.3, -0.5]}>
          <torusGeometry args={[0.45, 0.16, 24, 48]} />
          <meshStandardMaterial color="#f43f5e" roughness={0.3} metalness={0.4} />
        </mesh>
      </Float>

      <Float speed={2.5} floatIntensity={2}>
        <mesh position={[2.3, 1.2, -0.5]}>
          <octahedronGeometry args={[0.45]} />
          <meshStandardMaterial color="#22d3ee" roughness={0.3} metalness={0.4} />
        </mesh>
      </Float>

      <OrbitControls
        enableZoom={false}
        enablePan={false}
        autoRotate
        autoRotateSpeed={1.2}
      />
    </Canvas>
  )
}