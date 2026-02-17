
import React, { useRef, useMemo, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Sky, Stars, Cloud, Text } from '@react-three/drei';
import * as THREE from 'three';

// --- Components ---

const Ground = () => (
  <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.5, 0]} receiveShadow>
    <planeGeometry args={[100, 100]} />
    <meshStandardMaterial color="#4a6b3d" />
  </mesh>
);

const River = () => {
  const mesh = useRef();
  useFrame((state) => {
    if (mesh.current) {
        mesh.current.position.y = -0.45 + Math.sin(state.clock.elapsedTime) * 0.05;
    }
  });
  return (
    <mesh ref={mesh} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.4, 20]} receiveShadow>
      <planeGeometry args={[100, 15]} />
      <meshStandardMaterial color="#4444ff" opacity={0.8} transparent />
    </mesh>
  );
};

const Tree = ({ position }) => (
  <group position={position}>
    {/* Trunk */}
    <mesh position={[0, 1, 0]} castShadow>
      <cylinderGeometry args={[0.2, 0.4, 2, 8]} />
      <meshStandardMaterial color="#3d2817" />
    </mesh>
    {/* Leaves */}
    <mesh position={[0, 3, 0]} castShadow>
      <coneGeometry args={[1.5, 3, 8]} />
      <meshStandardMaterial color="#2d4c1e" />
    </mesh> 
    <mesh position={[0, 4.5, 0]} castShadow>
      <coneGeometry args={[1, 2, 8]} />
      <meshStandardMaterial color="#3d6c2e" />
    </mesh>
  </group>
);

const House = ({ position, color = '#cc8866', rotateY = 0 }) => (
  <group position={position} rotation={[0, rotateY, 0]}>
    {/* Base */}
    <mesh position={[0, 1.5, 0]} castShadow>
      <boxGeometry args={[3, 3, 3]} />
      <meshStandardMaterial color={color} />
    </mesh>
    {/* Roof */}
    <mesh position={[0, 3.5, 0]} castShadow>
      <coneGeometry args={[2.5, 1.5, 4]} rotation={[0, Math.PI / 4, 0]} />
      <meshStandardMaterial color="#884444" />
    </mesh>
    {/* Door */}
    <mesh position={[0, 1, 1.51]}>
      <planeGeometry args={[1, 2]} />
      <meshStandardMaterial color="#442222" />
    </mesh>
    {/* Window */}
    <mesh position={[0.8, 2, 1.51]}>
      <planeGeometry args={[0.8, 0.8]} />
      <meshStandardMaterial color="#aabbcc" />
    </mesh>
  </group>
);

const Bird = ({ position, speed = 1 }) => {
  const birdRef = useRef();
  const [offset] = useState(() => Math.random() * 100);
  
  useFrame((state) => {
    if (birdRef.current) {
        const t = state.clock.elapsedTime * speed + offset;
        birdRef.current.position.x = Math.sin(t * 0.5) * 20;
        birdRef.current.position.z = Math.cos(t * 0.3) * 10 - 10;
        birdRef.current.position.y = 8 + Math.sin(t * 2) * 0.5;
        birdRef.current.rotation.y = Math.atan2(Math.cos(t*0.5), -Math.sin(t*0.3)) - Math.PI/2;
    }
  });

  return (
    <mesh ref={birdRef} position={position}>
      <coneGeometry args={[0.1, 0.3, 4]} rotation={[Math.PI/2, 0, 0]} />
      <meshStandardMaterial color="white" />
    </mesh>
  );
};

const WeatherParticles = ({ type }) => {
  const count = type === 'rain' || type === 'thunder' ? 2000 : (type === 'snow' ? 1000 : 0);
  const mesh = useRef();
  
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const particles = useMemo(() => {
    const temp = [];
    for (let i = 0; i < count; i++) {
      const t = Math.random() * 100;
      const factor = 20 + Math.random() * 100;
      const speed = 0.01 + Math.random() / 200;
      const xFactor = -50 + Math.random() * 100;
      const yFactor = 10 + Math.random() * 20;
      const zFactor = -50 + Math.random() * 100;
      temp.push({ t, factor, speed, xFactor, yFactor, zFactor, mx: 0, my: 0 });
    }
    return temp;
  }, [count]);

  useFrame((state) => {
    if (!mesh.current) return;
    particles.forEach((particle, i) => {
      let { t, factor, speed, xFactor, yFactor, zFactor } = particle;
      t = particle.t += speed / 2;
      const a = Math.cos(t) + Math.sin(t * 1) / 10;
      const b = Math.sin(t) + Math.cos(t * 2) / 10;
      const s = Math.cos(t);
      
      // Fall down
      particle.my -= (type === 'snow' ? 0.05 : 0.3);
      if (particle.my < -20) particle.my = 20;

      dummy.position.set(
        xFactor + Math.cos((t / 10) * factor) + (Math.sin(t * 1) * factor) / 10,
        yFactor + particle.my,
        zFactor + Math.sin((t / 10) * factor) + (Math.cos(t * 2) * factor) / 10
      );
      dummy.scale.set(1, 1, 1);
      dummy.rotation.set(s * 5, s * 5, s * 5);
      dummy.updateMatrix();
      mesh.current.setMatrixAt(i, dummy.matrix);
    });
    mesh.current.instanceMatrix.needsUpdate = true;
  });

  if (count === 0) return null;

  return (
    <instancedMesh ref={mesh} args={[null, null, count]}>
      {type === 'snow' 
        ? <sphereGeometry args={[0.05, 8, 8]} />
        : <boxGeometry args={[0.03, 0.4, 0.03]} />
      }
      <meshStandardMaterial color={type === 'snow' ? '#fff' : '#aaf'} transparent opacity={0.6} />
    </instancedMesh>
  );
};

// --- Main Scene ---

const ThreeScene = ({ weatherCode, isDay, lightningTrigger }) => {
  // ... (previous logic)
  let type = 'clear';
  if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82].includes(weatherCode)) type = 'rain';
  if ([71, 73, 75, 77, 85, 86].includes(weatherCode)) type = 'snow';
  if ([95, 96, 99].includes(weatherCode)) type = 'thunder';
  if ([45, 48].includes(weatherCode)) type = 'fog';

  const isStorm = type === 'rain' || type === 'thunder';

  // Manual Lightning
  const [flash, setFlash] = React.useState(0);
  React.useEffect(() => {
     if (lightningTrigger > 0) {
         setFlash(1);
         const timer = setTimeout(() => setFlash(0), 100); // Quick flash
         return () => clearTimeout(timer);
     }
  }, [lightningTrigger]);

  return (
    <div style={{ width: '100%', height: '100%' }}>
      <Canvas shadows camera={{ position: [0, 5, 25], fov: 60 }}>
        <color attach="background" args={flash ? ['#ffffff'] : (isDay && !isStorm ? ['#87CEEB'] : ['#101010'])} />
        
        {/* Lights */}
        <ambientLight intensity={isDay ? 0.5 : 0.1} />
        <directionalLight 
            position={[10, 20, 10]} 
            intensity={isDay ? (isStorm ? 0.2 : 1.5) : 0.2} 
            castShadow 
        />
        
        {/* Lightning Flash Light Source */}
        {flash > 0 && <ambientLight intensity={5} color="white" />}
        {flash > 0 && <pointLight position={[0, 50, 0]} intensity={2000} distance={500} color="white" />}

        {/* Environment */}
        {isDay && !isStorm && !flash ? <Sky sunPosition={[10, 20, 10]} /> : null}
        {!isDay && !flash && <Stars radius={100} depth={50} count={5000} factor={4} saturation={0} fade speed={1} />}
        {isStorm && <Cloud position={[0, 15, 0]} opacity={0.8} speed={0.4} width={20} depth={5} segments={20} />}
        {type === 'fog' && <fog attach="fog" args={['#ccc', 0, 30]} />}
        
        {/* Objects */}
        <Ground />
        {/* River Removed */}
        
        {/* Village */}
        <House position={[0, 0, 0]} color="#cc8866" />
        <House position={[-8, 0, 2]} color="#aa6655" rotateY={0.2} />
        <House position={[8, 0, -2]} color="#dd9977" rotateY={-0.2} />
        <House position={[-15, 0, -10]} color="#b07050" />
        <House position={[15, 0, -8]} color="#c08060" />
        
        {/* Forest (Jungle) */}
        <Tree position={[-12, 0, 8]} />
        <Tree position={[-15, 0, 5]} />
        <Tree position={[-18, 0, 10]} />
        <Tree position={[12, 0, 8]} />
        <Tree position={[16, 0, 4]} />
        <Tree position={[-5, 0, -15]} />
        <Tree position={[5, 0, -15]} />
        <Tree position={[0, 0, -20]} />

        {/* Birds */}
        {!isStorm && (
            <>
                <Bird position={[0, 10, 0]} speed={1} />
                <Bird position={[2, 12, 2]} speed={0.8} />
                <Bird position={[-2, 11, -2]} speed={1.2} />
            </>
        )}

        {/* Particles */}
        <WeatherParticles type={type} />

        <OrbitControls enableZoom={true} maxPolarAngle={Math.PI / 2 - 0.1} />
      </Canvas>
    </div>
  );
};

export default ThreeScene;
