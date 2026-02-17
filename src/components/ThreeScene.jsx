import React, { useRef, useMemo, useState, useEffect, Suspense } from 'react';
import { Canvas, useFrame, useThree, useLoader } from '@react-three/fiber';
import { OrbitControls, Sky, Stars, Cloud, Text, Float, Html, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { TextureLoader } from 'three';

// --- Assets & Helper Math ---

const LAT_LON_TO_VECTOR = (lat, lon, radius) => {
    const phi = (90 - lat) * (Math.PI / 180);
    const theta = (lon + 180) * (Math.PI / 180); // Invert longitude for texture mapping match
    const x = -(radius * Math.sin(phi) * Math.cos(theta));
    const z = (radius * Math.sin(phi) * Math.sin(theta));
    const y = (radius * Math.cos(phi));
    return new THREE.Vector3(x, y, z);
};

// Basic Error Boundary for Components
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true };
  }
  componentDidCatch(error, errorInfo) {
    console.error("Component Error:", error, errorInfo);
  }
  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

// --- Components ---

const ProceduralTree = ({ position, scale = 1, type = 'pine' }) => {
  const group = useRef();
  const [foliageColor] = useState(() => {
      const colors = ['#2d4c1e', '#3d6c2e', '#4ca64c', '#5da05d'];
      return colors[Math.floor(Math.random() * colors.length)];
  });
  
  return (
    <group ref={group} position={position} scale={scale}>
      <mesh position={[0, 1, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.2, 0.4, 2, 7]} />
        <meshStandardMaterial color="#4d3319" roughness={0.9} />
      </mesh>
      
      {/* Simple Pine Foliage */}
      <mesh position={[0, 3, 0]} castShadow>
          <coneGeometry args={[1.5, 3, 7]} />
          <meshStandardMaterial color={foliageColor} roughness={0.8} />
      </mesh>
      <mesh position={[0, 4.5, 0]} castShadow>
          <coneGeometry args={[1, 2, 7]} />
          <meshStandardMaterial color={foliageColor} roughness={0.8} />
      </mesh>
    </group>
  );
};

const ModelTree = ({ position, scale = 1 }) => {
  const { scene } = useGLTF('/tree.glb'); 
  const clone = useMemo(() => {
      const c = scene.clone();
      // Enable shadows on all child meshes
      c.traverse((node) => {
          if (node.isMesh) {
              node.castShadow = true;
              node.receiveShadow = true;
          }
      });
      return c;
  }, [scene]);

  return (
    <primitive 
        object={clone} 
        position={position} 
        scale={[scale * 0.5, scale * 0.5, scale * 0.5]} 
        rotation={[0, Math.random() * Math.PI, 0]}
    />
  );
};

const Tree = (props) => (
  <ErrorBoundary fallback={<ProceduralTree {...props} />}>
      <Suspense fallback={<ProceduralTree {...props} />}>
         <ModelTree {...props} />
      </Suspense>
  </ErrorBoundary>
);

const Earth = ({ targetCoordinates, onViewChange, onLocationSelect }) => {
    const earthRef = useRef();
    const cloudsRef = useRef();
    const [targetPos, setTargetPos] = useState(null);
    const { camera } = useThree();

    // Load High-Res Textures
    const [colorMap, normalMap, specularMap, cloudsMap] = useLoader(TextureLoader, [
        'https://unpkg.com/three-globe/example/img/earth-blue-marble.jpg',
        'https://unpkg.com/three-globe/example/img/earth-topology.png',
        'https://unpkg.com/three-globe/example/img/earth-water.png',
        'https://raw.githubusercontent.com/mrdoob/three.js/master/examples/textures/planets/earth_clouds_1024.png'
    ]);

    // On coordinates change, calculate target position vector
    useEffect(() => {
        if (targetCoordinates) {
             const pos = LAT_LON_TO_VECTOR(targetCoordinates.lat, targetCoordinates.lon, 12); 
             setTargetPos(pos);
        }
    }, [targetCoordinates]);

    const handleEarthClick = (e) => {
        // Prevent click from passing through to other objects if any
        e.stopPropagation();
        
        // Convert 3D point to Lat/Lon
        const point = e.point; // vec3 world
        // Since Earth is at 0,0,0, point relative to center is just point
        // But Earth rotates! We need local point.
        const localPoint = earthRef.current.worldToLocal(point.clone());
        
        const radius = 12;
        const phi = Math.acos(localPoint.y / radius); // 0 to PI
        const theta = Math.atan2(localPoint.z, -localPoint.x); // -PI to PI
        
        const lat = 90 - (phi * 180 / Math.PI);
        const lon = (theta * 180 / Math.PI) - 180;
        
        // Normalize lon to -180 to 180
        let finalLon = lon;
        if (finalLon < -180) finalLon += 360;
        if (finalLon > 180) finalLon -= 360;

        // Visual feedback immediately
        // setTargetPos(localPoint.clone().multiplyScalar(1)); // Optional: instant snap?
        
        if (onLocationSelect) {
            onLocationSelect(lat, finalLon);
        }
    };

    useFrame((state, delta) => {
        if (earthRef.current) {
            earthRef.current.rotation.y += 0.0005; 
            if (cloudsRef.current) cloudsRef.current.rotation.y += 0.0007;

            // Fly-to logic needs to track the WORLD position of the spinning target
            if (targetPos && targetCoordinates.lat !== 0) {
                 // Get the world position of the marker
                 const markerWorldPos = new THREE.Vector3().copy(targetPos);
                 markerWorldPos.applyMatrix4(earthRef.current.matrixWorld);

                 const idealPos = markerWorldPos.clone().normalize().multiplyScalar(30); 
                 
                 // Smooth camera follow only if NOT clicked recently (to allow rotation)
                 // But for now, always follow if target is set
                 if (state.camera.position.distanceTo(idealPos) > 1) {
                     state.camera.position.lerp(idealPos, 0.05);
                     state.camera.lookAt(0, 0, 0); 
                 } else {
                     state.camera.lookAt(0, 0, 0);
                 }

                 if (state.camera.position.distanceTo(idealPos) < 5) {
                    state.camera.position.lerp(markerWorldPos, 0.02);
                 }
                 
                 if (state.camera.position.distanceTo(markerWorldPos) < 8) { 
                     onViewChange('city');
                 }
            }
        }
    });

    return (
        <group>
             {/* Main Earth Sphere */}
             <mesh ref={earthRef} onClick={handleEarthClick} onPointerOver={() => document.body.style.cursor = 'crosshair'} onPointerOut={() => document.body.style.cursor = 'auto'}>
                 <sphereGeometry args={[12, 64, 64]} />
                 <meshPhongMaterial 
                    map={colorMap} 
                    normalMap={normalMap} 
                    specularMap={specularMap} 
                    specular={new THREE.Color('grey')} 
                    shininess={10}
                 />
                 
                 {/* Marker showing Real-time Location on Surface */}
                 {targetPos && (
                     <mesh position={targetPos}>
                         <sphereGeometry args={[0.1, 16, 16]} />
                         <meshBasicMaterial color="#ff3333" />
                         <pointLight color="#ff0000" intensity={2} distance={2} />
                     </mesh>
                 )}
             </mesh>
             
             {/* Atmosphere / Clouds */}
             <mesh ref={cloudsRef} scale={[1.02, 1.02, 1.02]}>
                 <sphereGeometry args={[12, 64, 64]} />
                 <meshLambertMaterial map={cloudsMap} transparent opacity={0.4} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} depthWrite={false} />
             </mesh>
             
             {/* Glow Halo */}
             <mesh scale={[1.15, 1.15, 1.15]}>
                 <sphereGeometry args={[12, 32, 32]} />
                 <meshBasicMaterial color="#4488ff" transparent opacity={0.15} side={THREE.BackSide} blending={THREE.AdditiveBlending} />
             </mesh>
        </group>
    );
};

// --- LEGO Components ---

// --- LEGO Components & World ---

const LegoMaterial = ({ color }) => (
    <meshStandardMaterial color={color} roughness={0.1} metalness={0.05} />
);

const LegoStuds = ({ width, depth, color }) => {
    // Generate studs grid
    const studs = [];
    for(let x=0; x<Math.floor(width); x++) {
        for(let z=0; z<Math.floor(depth); z++) {
             studs.push(
                <mesh key={`${x}-${z}`} position={[x - width/2 + 0.5, 0.1, z - depth/2 + 0.5]}>
                    <cylinderGeometry args={[0.3, 0.3, 0.2, 16]} />
                    <LegoMaterial color={color} />
                </mesh>
             );
        }
    }
    return <group>{studs}</group>;
};

const LegoGround = ({ onMoveTo }) => (
  <group onClick={(e) => {
      e.stopPropagation();
      if (onMoveTo) onMoveTo(e.point);
  }}>
    {/* Baseplate */}
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.5, 0]} receiveShadow>
        <planeGeometry args={[200, 200]} />
        <meshStandardMaterial color="#2d4c1e" roughness={0.2} bumpScale={0.5} />
    </mesh>
    
    {/* --- LEGO ROAD --- */}
    <group position={[0, -0.4, 0]}>
        {/* Grey Plates */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[16, 200]} />
            <LegoMaterial color="#333" />
        </mesh>
        
        {/* Yellow 1x1 Plates (Line) */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
             <planeGeometry args={[0.5, 200]} />
             <LegoMaterial color="#dcb000" />
        </mesh>
    </group>
    
    {/* Intersection Placeholder (just cross road) */}
    <group position={[0, -0.39, 20]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[200, 14]} />
            <LegoMaterial color="#333" />
        </mesh>
    </group>
  </group>
);



const LegoTree = ({ position, scale = 1 }) => (
    <group position={position} scale={scale}>
        {/* Trunk (Brown Cylinders stacked) */}
        <mesh position={[0, 1, 0]} castShadow>
            <cylinderGeometry args={[0.5, 0.5, 2]} />
            <LegoMaterial color="#8B4513" />
        </mesh>
        {/* Leaves (Green Cones stacked) */}
        <mesh position={[0, 2.5, 0]} castShadow>
             <cylinderGeometry args={[1, 2, 1.5]} />
             <LegoMaterial color="green" />
        </mesh>
        <mesh position={[0, 3.8, 0]} castShadow>
             <cylinderGeometry args={[0.8, 1.5, 1.2]} />
             <LegoMaterial color="green" />
        </mesh>
        <mesh position={[0, 4.8, 0]} castShadow>
             <cylinderGeometry args={[0.5, 1, 1]} />
             <LegoMaterial color="green" />
        </mesh>
        {/* Stud on top */}
        <mesh position={[0, 5.4, 0]}>
            <cylinderGeometry args={[0.2, 0.2, 0.2]} />
             <LegoMaterial color="green" />
        </mesh>
    </group>
);



const LegoHouse = ({ position, color = '#cc8866', rotateY = 0, scale = 1 }) => (
  <group position={position} rotation={[0, rotateY, 0]} scale={scale}>
      <mesh position={[0, 1, 0]} castShadow receiveShadow>
          <boxGeometry args={[2, 2, 2]} />
          <LegoMaterial color={color} />
      </mesh>
       <group position={[0, 2, 0]}>
            <LegoStuds width={2} depth={2} color={color} />
       </group>
      <mesh position={[0, 2.5, 0]} castShadow>
          {/* Roof slopes represented by stepped pyramid or just a prism */}
          <coneGeometry args={[1.5, 1.5, 4]} rotation={[0, Math.PI / 4, 0]} />
          <LegoMaterial color="#884433" />
      </mesh>
  </group>
);

const LegoBuilding = ({ position, height = 10, color = '#8899aa', rotateY = 0, isNeon = false, infoText = null }) => {
    // Procedural windows grid 1x1
    
    // Random billboards for "Times Square" feel
    const hasBillboard = (isNeon && Math.random() > 0.3) || infoText;
    const billboardColor = infoText ? '#000000' : (isNeon ? `hsl(${Math.random() * 360}, 100%, 50%)` : '#fff');

    return (
        <group position={position} rotation={[0, rotateY, 0]}>
            {/* Main Tower */}
            <mesh position={[0, height / 2, 0]} castShadow receiveShadow>
                <boxGeometry args={[4, height, 4]} />
                <LegoMaterial color={color} />
            </mesh>
            
            {/* Studs on Roof */}
            <group position={[0, height + 0.1, 0]}>
                 <LegoStuds width={4} depth={4} color={color} />
            </group>

            {/* Windows (Studs on side?) Or just simple plates */}
            {/* Simple plates for windows */}
             <mesh position={[0, height/2, 2.1]}>
                 <boxGeometry args={[3, height-2, 0.2]} />
                 <LegoMaterial color={isNeon ? '#ffffaa' : '#223344'} />
            </mesh>
            <mesh position={[0, height/2, -2.1]}>
                 <boxGeometry args={[3, height-2, 0.2]} />
                 <LegoMaterial color={isNeon ? '#ffffaa' : '#223344'} />
            </mesh>

            {/* Billboards */}
            {hasBillboard && (
                <group position={[0, height * 0.7, 2.2]}>
                    <mesh>
                        <boxGeometry args={[3.8, 5.2, 0.2]} />
                        <LegoMaterial color="#111" />
                    </mesh>
                    <mesh position={[0, 0, 0.11]}>
                        <planeGeometry args={[3.5, 5]} />
                        <meshStandardMaterial 
                            color={infoText ? "#000" : billboardColor} 
                            emissive={infoText ? "#000" : billboardColor} 
                            emissiveIntensity={infoText ? 0 : 2} 
                            toneMapped={false} 
                        />
                    </mesh>
                    
                    {infoText && (
                        <Text 
                            position={[0, 0, 0.12]} 
                            fontSize={0.6} 
                            color="#00ffcc"
                            maxWidth={3.2}
                            textAlign="center"
                            anchorX="center"
                            anchorY="middle"
                        >
                            {infoText}
                        </Text>
                    )}
                </group>
            )}
        </group>
    );
};

const RoadLabel = ({ text, subtext, position }) => (
    <group position={position} rotation={[-Math.PI / 2, 0, 0]}>
        {/* Main Text - Vertical Layout along the road */}
        <group rotation={[0, 0, Math.PI / 2]}> 
            <Text
                font="https://fonts.gstatic.com/s/roboto/v18/KFOmCnqEu92Fr1Mu4mxM.woff"
                fontSize={4}
                color="#ffffff"
                anchorX="center"
                anchorY="middle"
                position={[0, 1.5, 0]}
                fillOpacity={0.9}
            >
                {text}
            </Text>
            <Text
                position={[0, -1.5, 0]}
                font="https://fonts.gstatic.com/s/roboto/v18/KFOmCnqEu92Fr1Mu4mxM.woff"
                fontSize={1.5}
                color="#fbbf24"
                anchorX="center"
                anchorY="middle"
                fillOpacity={0.9}
            >
                {subtext}
            </Text>
        </group>
    </group>
);

const LegoCar = ({ color, type }) => (
  <group>
    {type === 'car' ? (
        <>
            {/* Chassis Block 2x4 */}
            <mesh position={[0, 0.5, 0]} castShadow>
                <boxGeometry args={[2, 1, 4]} />
                <LegoMaterial color={color} />
            </mesh>
             {/* Top Studs 2x4 */}
             <group position={[0, 1, 0]}>
                 <LegoStuds width={2} depth={4} color={color} />
             </group>
            {/* Windshield Block */}
            <mesh position={[0, 1.5, -0.5]}>
                <boxGeometry args={[1.8, 0.8, 2]} />
                <LegoMaterial color="#88ccff" /> 
            </mesh>
            {/* Wheels */}
            <mesh position={[1, 0.5, 1]} rotation={[0, 0, Math.PI/2]}>
                <cylinderGeometry args={[0.5, 0.5, 0.4, 16]} />
                <LegoMaterial color="#111" />
            </mesh>
            <mesh position={[-1, 0.5, 1]} rotation={[0, 0, Math.PI/2]}>
                <cylinderGeometry args={[0.5, 0.5, 0.4, 16]} />
                <LegoMaterial color="#111" />
            </mesh>
            <mesh position={[1, 0.5, -1]} rotation={[0, 0, Math.PI/2]}>
                <cylinderGeometry args={[0.5, 0.5, 0.4, 16]} />
                <LegoMaterial color="#111" />
            </mesh>
            <mesh position={[-1, 0.5, -1]} rotation={[0, 0, Math.PI/2]}>
                <cylinderGeometry args={[0.5, 0.5, 0.4, 16]} />
                <LegoMaterial color="#111" />
            </mesh>
        </>
    ) : (
        // Bike logic (1x2 block)
        <>
             <mesh position={[0, 0.5, 0]} castShadow>
                <boxGeometry args={[0.8, 1, 2]} />
                <LegoMaterial color={color} />
            </mesh>
            <group position={[0, 1, 0]}>
                 <LegoStuds width={1} depth={2} color={color} />
            </group>
            {/* Handlebars */}
             <mesh position={[0, 1.2, 0.5]}>
                <boxGeometry args={[1.5, 0.2, 0.2]} />
                <LegoMaterial color="#333" />
            </mesh>
             {/* Wheels */}
            <mesh position={[0.5, 0.5, 1]} rotation={[0, 0, Math.PI/2]}>
                <cylinderGeometry args={[0.5, 0.5, 0.2, 16]} />
                <LegoMaterial color="#111" />
            </mesh>
            <mesh position={[-0.5, 0.5, 1]} rotation={[0, 0, Math.PI/2]}>
                <cylinderGeometry args={[0.5, 0.5, 0.2, 16]} />
                <LegoMaterial color="#111" />
            </mesh>
            <mesh position={[0.5, 0.5, -1]} rotation={[0, 0, Math.PI/2]}>
                <cylinderGeometry args={[0.5, 0.5, 0.2, 16]} />
                <LegoMaterial color="#111" />
            </mesh>
            <mesh position={[-0.5, 0.5, -1]} rotation={[0, 0, Math.PI/2]}>
                <cylinderGeometry args={[0.5, 0.5, 0.2, 16]} />
                <LegoMaterial color="#111" />
            </mesh>
        </>
    )}
  </group>
);

const Car = ({ position, color = 'red', speed = 0.2, rotation = 0, type = 'car' }) => {
    const ref = useRef();
    const [offset] = useState(Math.random() * 100);
    
    useFrame((state) => {
        if (ref.current) {
            const distance = (state.clock.elapsedTime * speed * 2 + offset) % 100;
            const pos = distance > 50 ? distance - 100 : distance;
            
            if (rotation === 0 || rotation === Math.PI) {
                 ref.current.position.z = pos * (rotation === 0 ? 1 : -1);
            } else {
                 ref.current.position.x = pos * (rotation === Math.PI/2 ? 1 : -1);
            }
        }
    });

    return (
        <group ref={ref} position={position} rotation={[0, rotation, 0]}>
             <LegoCar color={color} type={type} />
        </group>
    );
};
const StreetLight = ({ position, rotation = 0 }) => (
    <group position={position} rotation={[0, rotation, 0]}>
        <mesh position={[0, 2.5, 0]}>
            <cylinderGeometry args={[0.1, 0.1, 5]} />
            <meshStandardMaterial color="#333" />
        </mesh>
        <mesh position={[0.5, 5, 0]} rotation={[0, 0, -Math.PI/4]}>
            <cylinderGeometry args={[0.1, 0.1, 1.5]} />
            <meshStandardMaterial color="#333" />
        </mesh>
        <mesh position={[1, 5.5, 0]}>
            <boxGeometry args={[0.5, 0.1, 0.3]} />
            <meshStandardMaterial color="#fff" emissive="#fff" emissiveIntensity={2} />
            <spotLight angle={0.5} penumbra={0.5} intensity={5} distance={20} color="#fff" castShadow />
        </mesh>
    </group>
);

const Sun = ({ position }) => (
    <mesh position={position}>
        <sphereGeometry args={[3, 32, 32]} />
        <meshStandardMaterial emissive="#ffdd00" emissiveIntensity={3} color="#ffdd00" />
        <pointLight intensity={2} distance={100} decay={2} color="#ffaa00" />
    </mesh>
);

const Moon = ({ position }) => (
    <mesh position={position}>
        <sphereGeometry args={[2, 32, 32]} />
        <meshStandardMaterial emissive="#eeeeff" emissiveIntensity={1} color="#ffffff" roughness={0.5} />
        <pointLight intensity={0.5} distance={100} decay={2} color="#aaaaff" />
    </mesh>
);

const Rock = ({ position, scale = 1 }) => (
    <mesh position={position} scale={scale} castShadow receiveShadow rotation={[Math.random() * Math.PI, Math.random() * Math.PI, 0]}>
        <dodecahedronGeometry args={[0.8]} />
        <meshStandardMaterial color="#666" roughness={0.8} />
    </mesh>
);

const Bush = ({ position, scale = 1 }) => (
    <group position={position} scale={scale}>
        <mesh position={[0, 0.4, 0]} castShadow>
            <dodecahedronGeometry args={[0.6]} />
            <meshStandardMaterial color="#3d6c2e" roughness={0.9} />
        </mesh>
        <mesh position={[0.5, 0.3, 0.2]} castShadow>
            <dodecahedronGeometry args={[0.4]} />
            <meshStandardMaterial color="#2d4c1e" roughness={0.9} />
        </mesh>
    </group>
);

const Bird = ({ position, speed = 1, range = 20 }) => {
  const birdRef = useRef();
  const [offset] = useState(() => Math.random() * 100);
  
  useFrame((state) => {
    if (birdRef.current) {
        const t = state.clock.elapsedTime * speed + offset;
        // More complex flight path: Figure-8 + Vertical sine
        birdRef.current.position.x = position[0] + Math.sin(t * 0.5) * range;
        birdRef.current.position.z = position[2] + Math.cos(t * 0.3) * (range / 2);
        birdRef.current.position.y = position[1] + Math.sin(t * 1.5) * 2;
        
        // Face direction of movement
        const dx = Math.cos(t * 0.5) * speed; // derivative of x
        const dz = -Math.sin(t * 0.3) * speed; // derivative of z
        birdRef.current.rotation.y = Math.atan2(dx, dz);
    }
  });

  return (
    <mesh ref={birdRef} position={position}>
      {/* Body */}
      <coneGeometry args={[0.1, 0.4, 4]} rotation={[Math.PI/2, 0, 0]} />
      {/* Wings */}
      <mesh position={[0.2, 0, 0]} rotation={[0, 0, 0.5]}>
          <planeGeometry args={[0.4, 0.2]} />
          <meshStandardMaterial side={THREE.DoubleSide} color="#eee" />
      </mesh>
      <mesh position={[-0.2, 0, 0]} rotation={[0, 0, -0.5]}>
          <planeGeometry args={[0.4, 0.2]} />
          <meshStandardMaterial side={THREE.DoubleSide} color="#eee" />
      </mesh>
      <meshStandardMaterial color="#fff" />
    </mesh>
  );
};

const WeatherParticles = ({ type }) => {
  const count = type === 'rain' || type === 'thunder' ? 3000 : (type === 'snow' ? 1500 : 0);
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
      const s = Math.cos(t);
      
      // Fall down
      particle.my -= (type === 'snow' ? 0.05 : 0.4);
      if (particle.my < -20) particle.my = 20;

      dummy.position.set(
        xFactor + Math.cos((t / 10) * factor) + (Math.sin(t * 1) * factor) / 10,
        yFactor + particle.my,
        zFactor + Math.sin((t / 10) * factor) + (Math.cos(t * 2) * factor) / 10
      );
      
      if (type === 'snow') {
           dummy.rotation.set(s * 5, s * 5, s * 5);
      } else {
           dummy.rotation.set(0, 0, Math.PI/16);
      }
      
      dummy.updateMatrix();
      mesh.current.setMatrixAt(i, dummy.matrix);
    });
    mesh.current.instanceMatrix.needsUpdate = true;
  });

  if (count === 0) return null;

  return (
    <instancedMesh ref={mesh} args={[null, null, count]}>
      {type === 'snow' 
        ? <sphereGeometry args={[0.08, 6, 6]} />
        : <boxGeometry args={[0.03, 0.6, 0.03]} />
      }
      <meshStandardMaterial color={type === 'snow' ? '#fff' : '#aaf'} transparent opacity={0.6} />
    </instancedMesh>
  );
};

const CameraHandler = ({ mode }) => {
    useFrame((state) => {
        // Smooth transition logic
        const step = 0.05;
        const targetPos = new THREE.Vector3();
        
        if (mode === 'street') {
             targetPos.set(0, 2, 20); // Street level
        } else if (mode === 'city') {
             targetPos.set(0, 20, 50); // Drone/Bird eye
        } else {
             return; // Earth mode handles itself
        }
        
        // Only lerp if distance is significant to allow manual control after transition
        if (state.camera.position.distanceTo(targetPos) > 1) {
            state.camera.position.lerp(targetPos, step);
        }
    });
    return null;
};

// --- Main Scene Container ---

const ThreeScene = ({ weatherCode, isDay, lightningTrigger, coordinates, locationName, onLocationSelect }) => {
  const [viewMode, setViewMode] = useState('earth'); // 'earth', 'city', 'street'
  const [prevCoords, setPrevCoords] = useState(coordinates);
  
  // Custom target for controls
  const [customTarget, setCustomTarget] = useState(null);

  // Reset custom target when mode changes
  useEffect(() => {
      setCustomTarget(null);
  }, [viewMode]);

  const handleCityClick = (point) => {
      // Move controls target to clicked point
      setCustomTarget([point.x, viewMode === 'street' ? 2 : 0, point.z]);
  };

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
         const timer = setTimeout(() => setFlash(0), 100); 
         return () => clearTimeout(timer);
     }
  }, [lightningTrigger]);

  // When coordinates change, switch to Earth view to fly
  React.useEffect(() => {
      // Check if coordinates actually changed differently from init
      if (coordinates.lat !== prevCoords?.lat || coordinates.lon !== prevCoords?.lon) {
          setViewMode('earth');
          setPrevCoords(coordinates);
          // Auto switch to village handled by Earth component after flight
      }
  }, [coordinates, prevCoords]);

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative' }}>
      <div style={{ position: 'absolute', bottom: 20, right: 20, zIndex: 10, display: 'flex', gap: 10 }}>
          <button 
             style={{ padding: '8px 16px', background: viewMode === 'earth' ? '#4488ff' : 'white', color: viewMode === 'earth' ? 'white' : 'black', borderRadius: 20, border: 'none', cursor: 'pointer', fontWeight: 'bold', boxShadow: '0 2px 5px rgba(0,0,0,0.2)' }}
             onClick={() => setViewMode('earth')}
          >
             🛰️ Satellite
          </button>
          <button 
             style={{ padding: '8px 16px', background: viewMode === 'city' ? '#4488ff' : 'white', color: viewMode === 'city' ? 'white' : 'black', borderRadius: 20, border: 'none', cursor: 'pointer', fontWeight: 'bold', boxShadow: '0 2px 5px rgba(0,0,0,0.2)' }}
             onClick={() => setViewMode('city')}
          >
             🚁 Drone
          </button>
           <button 
             style={{ padding: '8px 16px', background: viewMode === 'street' ? '#4488ff' : 'white', color: viewMode === 'street' ? 'white' : 'black', borderRadius: 20, border: 'none', cursor: 'pointer', fontWeight: 'bold', boxShadow: '0 2px 5px rgba(0,0,0,0.2)' }}
             onClick={() => setViewMode('street')}
          >
             🚶 Street
          </button>
      </div>

      <Canvas shadows camera={{ position: [0, 8, 30], fov: 60 }}>
        <Suspense fallback={<Html center><h1>Loading City...</h1></Html>}>
        <CameraHandler mode={viewMode} />
        <color attach="background" args={flash ? ['#ffffff'] : (viewMode === 'earth' ? ['#000000'] : (isDay && !isStorm ? ['#87CEEB'] : ['#050510']))} />
        
        {viewMode === 'earth' ? (
             <>
                <ambientLight intensity={3.5} />
                <directionalLight position={[10, 10, 5]} intensity={2} />
                <directionalLight position={[-10, -10, -5]} intensity={2} />
                <directionalLight position={[0, 10, 0]} intensity={2} />
                <Stars radius={200} depth={50} count={5000} factor={4} saturation={0} fade speed={0.5} />
                <Earth targetCoordinates={coordinates} onViewChange={setViewMode} onLocationSelect={onLocationSelect} />
                <OrbitControls enableZoom={true} minDistance={14} maxDistance={50} />
             </>
        ) : (
             <>
                {/* VILLAGE SCENE */}
                <ambientLight intensity={isDay ? 0.4 : 0.1} />
                {isDay && !isStorm && <directionalLight position={[50, 50, 10]} intensity={1.2} castShadow shadow-mapSize={[1024, 1024]} />}
                
                {isDay && !isStorm && <Sun position={[40, 40, -40]} />}
                {!isDay && !isStorm && <Moon position={[-30, 40, -40]} />}

                {flash > 0 && <pointLight position={[0, 50, 0]} intensity={300} color="white" distance={5000} />}

                {isDay && !isStorm && !flash && <Sky sunPosition={[40, 40, -40]} turbidity={0.5} rayleigh={0.5} />}
                {!isDay && !flash && <Stars radius={150} depth={50} count={6000} factor={6} saturation={0} fade speed={1} />}
                
                {type === 'fog' && <fog attach="fog" args={['#ccc', 0, 40]} />}
                
                
                {type === 'fog' && <fog attach="fog" args={['#ccc', 0, 40]} />}
                
                <LegoGround onMoveTo={handleCityClick} />

                {/* --- CITY INFRASTRUCTURE --- */}
                
                {/* --- CITY INFRASTRUCTURE --- */}

                {/* Cars */}
                <Car position={[2, 0.2, 0]} color="red" speed={0.3} rotation={0} type="car" />
                <Car position={[-2, 0.2, 0]} color="blue" speed={0.4} rotation={Math.PI} type="car" />
                <Car position={[0, 0.2, 20]} color="yellow" speed={0.5} rotation={Math.PI / 2} type="bike" />
                <Car position={[2, 0.2, -40]} color="white" speed={0.25} rotation={0} type="car" />
                <Car position={[-2, 0.2, 50]} color="black" speed={0.6} rotation={Math.PI} type="bike" />

                {/* Street Lights */}
                <StreetLight position={[8, 0, 10]} rotation={Math.PI} />
                <StreetLight position={[-8, 0, 10]} />
                <StreetLight position={[8, 0, -10]} rotation={Math.PI} />
                <StreetLight position={[-8, 0, -10]} />
                <StreetLight position={[8, 0, 30]} rotation={Math.PI} />
                <StreetLight position={[-8, 0, 30]} />

                {/* --- LEGO CITYSCAPE --- */}
                {/* Left Side */}
                <LegoBuilding position={[-12, 0, 10]} height={30} color="#cc4444" isNeon={true} />
                <LegoBuilding position={[-12, 0, -10]} height={25} color="#4488cc" isNeon={true} />
                <LegoBuilding position={[-12, 0, 30]} height={20} color="#eeeeee" />
                <LegoBuilding position={[-15, 0, -30]} height={35} color="#44cc44" isNeon={true} rotateY={0.5} />
                
                {/* Right Side */}
                <LegoBuilding position={[12, 0, 10]} height={28} color="#cc88cc" isNeon={true} rotateY={-0.2} />
                <LegoBuilding position={[12, 0, -10]} height={32} color="#dddddd" isNeon={true} />
                <LegoBuilding position={[12, 0, 30]} height={22} color="#cc4444" />
                <LegoBuilding position={[15, 0, -30]} height={30} color="#4488cc" isNeon={true} rotateY={-0.5} />

                {/* Distant Towers */}
                <LegoBuilding position={[0, 0, -50]} height={45} color="#112233" isNeon={true} /> 
                <LegoBuilding position={[-30, 0, 0]} height={40} color="#223344" />
                <LegoBuilding position={[30, 0, 0]} height={40} color="#223344" />

                {/* Lego Houses */}
                <LegoHouse position={[-25, 0, 50]} color="#ddaa88" scale={1} />
                <LegoHouse position={[25, 0, 50]} color="#aadd88" scale={1} />

                {/* Park Trees (Lego Trees) */}
                <LegoTree position={[-5, 0, 55]} scale={1.5} />
                <LegoTree position={[5, 0, 60]} scale={1.8} />

                {/* Lego Ground */}
                <LegoGround onMoveTo={handleCityClick} />



                {!isStorm && (
                    <>
                        <Bird position={[0, 25, 0]} speed={1} range={30} />
                        <Bird position={[10, 20, 10]} speed={0.8} range={25} />
                        <Bird position={[-10, 22, -10]} speed={1.2} range={20} />
                        <Bird position={[5, 30, -20]} speed={0.9} range={40} />
                        <Bird position={[-5, 28, 20]} speed={1.1} range={35} />
                    </>
                )}
                
                {/* Moving Clouds Layer */}
                <Cloud position={[0, 30, 0]} opacity={isStorm ? 0.9 : 0.6} speed={0.4} width={50} depth={5} segments={20} color={isStorm ? "#555" : "#fff"} />
                <Cloud position={[0, 30, -20]} opacity={isStorm ? 0.9 : 0.5} speed={0.3} width={50} depth={5} segments={20} color={isStorm ? "#444" : "#eee"} />
                <Cloud position={[20, 35, 20]} opacity={0.4} speed={0.5} width={40} depth={5} segments={15} color="#fff" />
                <Cloud position={[-20, 25, -10]} opacity={0.5} speed={0.6} width={40} depth={5} segments={15} color="#eee" />

                {/* Road Label (Text on the Street) */}
                <RoadLabel 
                    text={locationName ? locationName.split(',')[0].toUpperCase() : "LOADING..."} 
                    subtext={`${type.toUpperCase()} • ${isDay ? "DAY" : "NIGHT"}`}
                    position={[0, 0.1, 5]} 
                />

                <WeatherParticles type={type} />
                <OrbitControls 
                    enableZoom={true} 
                    maxPolarAngle={viewMode === 'street' ? Math.PI / 1.9 : Math.PI / 2 - 0.05} 
                    minDistance={viewMode === 'street' ? 1 : 10} 
                    maxDistance={viewMode === 'street' ? 40 : 80} 
                    target={customTarget || (viewMode === 'street' ? [0, 2, 0] : [0, 0, 0])}
                />
             </>
        )}
        </Suspense>
      </Canvas>
    </div>
  );
};

export default ThreeScene;
