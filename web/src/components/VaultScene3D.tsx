import React, { useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, Html } from "@react-three/drei";
import { EffectComposer, Bloom, Vignette } from "@react-three/postprocessing";
import * as THREE from "three";
import {
  ActiveSession,
  AppMode,
  ArchitectDraft,
  BUILDING_NAMES,
  BreachTool,
  sectorInQuadrant,
  sectorLabel,
} from "../types/game";
import {
  FacadeTextureSet,
  createCourtyardTexture,
  createFacadeTextures,
  createGroundTexture,
  createHeadlightBeamTexture,
  createRoadTexture,
  createSkylightTexture,
  createSoftRadialGlow,
  createSoftShadowTexture,
} from "../lib/textures";

interface VaultScene3DProps {
  entered: boolean;
  cameraResetNonce: number;
  breachingSector: number | null;
  mode: AppMode;
  session: ActiveSession | null;
  selectedSector: number | null;
  onSelectSector: (sector: number) => void;
  selectedTool: BreachTool;
  hoverQuadrant: number | null;
  hoverLine: { isRow: boolean; index: number } | null;
  architectDraft: ArchitectDraft;
  scanPulse: { id: number; color: string } | null;
  breachFlash: { sector: number; color: string; id: number } | null;
}

const LOT_SIZE = 2.08;
const AVENUES_GAP = 0.92;

const LOT_EDGES_GEO = new THREE.EdgesGeometry(
  new THREE.BoxGeometry(LOT_SIZE - 0.04, 0.02, LOT_SIZE - 0.04)
);

function sectorToXZ(pos: number): [number, number] {
  const row = Math.floor(pos / 4);
  const col = pos % 4;
  const xBase = (col - 1.5) * (LOT_SIZE + 0.36);
  const zBase = (row - 1.5) * (LOT_SIZE + 0.36);
  const xGap = col >= 2 ? AVENUES_GAP * 0.5 : -AVENUES_GAP * 0.5;
  const zGap = row >= 2 ? AVENUES_GAP * 0.5 : -AVENUES_GAP * 0.5;
  return [xBase + xGap, zBase + zGap];
}

// -----------------------------------------------------------------------------
// Distinct Architectural Rooftop & Landmark Props
// -----------------------------------------------------------------------------

function RooftopWaterTower({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      {[
        [-0.08, -0.08],
        [0.08, -0.08],
        [-0.08, 0.08],
        [0.08, 0.08],
      ].map(([lx, lz], idx) => (
        <mesh key={idx} position={[lx, 0.09, lz]}>
          <cylinderGeometry args={[0.012, 0.014, 0.18, 6]} />
          <meshStandardMaterial color="#2a221a" roughness={0.9} />
        </mesh>
      ))}
      <mesh position={[0, 0.27, 0]} castShadow>
        <cylinderGeometry args={[0.13, 0.13, 0.22, 12]} />
        <meshStandardMaterial color="#423326" roughness={0.88} />
      </mesh>
      <mesh position={[0, 0.43, 0]} castShadow>
        <coneGeometry args={[0.15, 0.12, 12]} />
        <meshStandardMaterial color="#2c241d" roughness={0.85} />
      </mesh>
    </group>
  );
}

function RotatingRadarDish({ position }: { position: [number, number, number] }) {
  const ref = useRef<THREE.Group>(null);
  useFrame((_, delta) => {
    if (ref.current) ref.current.rotation.y += delta * 0.65;
  });
  return (
    <group position={position} ref={ref}>
      <mesh position={[0, 0.08, 0]}>
        <cylinderGeometry args={[0.025, 0.04, 0.16, 8]} />
        <meshStandardMaterial color="#4a4035" metalness={0.6} roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.18, 0.04]} rotation={[0.45, 0, 0]}>
        <cylinderGeometry args={[0.15, 0.04, 0.06, 12]} />
        <meshStandardMaterial color="#665b4f" metalness={0.55} roughness={0.35} />
      </mesh>
    </group>
  );
}

function BlinkingBeacon({ position, color = "#ff4545" }: { position: [number, number, number]; color?: string }) {
  const matRef = useRef<THREE.MeshBasicMaterial>(null);
  useFrame((state) => {
    if (matRef.current) {
      const pulse = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(state.clock.elapsedTime * 3.2), 2);
      matRef.current.opacity = pulse;
    }
  });
  return (
    <mesh position={position}>
      <sphereGeometry args={[0.048, 10, 10]} />
      <meshBasicMaterial ref={matRef} color={color} transparent opacity={1} toneMapped={false} />
    </mesh>
  );
}

// Soft rising chimney smoke puffs for industrial life
function ChimneySmoke({ position }: { position: [number, number, number] }) {
  const puffs = useRef<(THREE.Mesh | null)[]>([]);
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    puffs.current.forEach((m, i) => {
      if (!m) return;
      const phase = ((t * 0.28 + i * 0.25) % 1);
      m.position.y = phase * 1.15;
      m.position.x = Math.sin(phase * 3.2 + i) * 0.14 + phase * 0.22;
      const s = 0.45 + phase * 1.4;
      m.scale.set(s, s * 0.85, s);
      const mat = m.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.sin(phase * Math.PI) * 0.22;
    });
  });

  return (
    <group position={position}>
      {[0, 1, 2, 3].map((i) => (
        <mesh
          key={i}
          ref={(el) => {
            puffs.current[i] = el;
          }}
        >
          <sphereGeometry args={[0.11, 8, 8]} />
          <meshBasicMaterial color="#9e968a" transparent opacity={0.15} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}

// Animated clock hand on Clocktower Hall
function AnimatedClockHands({
  position,
  rotation,
}: {
  position: [number, number, number];
  rotation: [number, number, number];
}) {
  const minuteRef = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    if (minuteRef.current) {
      minuteRef.current.rotation.z = -state.clock.elapsedTime * 0.35;
    }
  });
  return (
    <group position={position} rotation={rotation}>
      <mesh>
        <circleGeometry args={[0.22, 20]} />
        <meshBasicMaterial color="#ffe5ab" toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.045, 0.004]}>
        <boxGeometry args={[0.022, 0.11, 0.004]} />
        <meshBasicMaterial color="#1f1a14" />
      </mesh>
      <mesh ref={minuteRef} position={[0, 0, 0.006]}>
        <boxGeometry args={[0.016, 0.16, 0.004]} />
        <meshBasicMaterial color="#1f1a14" />
      </mesh>
    </group>
  );
}

// Subtle nocturnal rain streaks drifting across the reserve compound
function NocturnalRain() {
  const count = 240;
  const geom = useMemo(() => {
    const positions = new Float32Array(count * 2 * 3);
    for (let i = 0; i < count; i++) {
      const x = (Math.random() - 0.5) * 26;
      const y = Math.random() * 14;
      const z = (Math.random() - 0.5) * 26;
      const idx = i * 6;
      positions[idx] = x;
      positions[idx + 1] = y;
      positions[idx + 2] = z;
      positions[idx + 3] = x - 0.08;
      positions[idx + 4] = y - 0.52;
      positions[idx + 5] = z + 0.05;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    return g;
  }, []);

  useFrame((_, delta) => {
    const attr = geom.getAttribute("position") as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    const fall = delta * 11.5;
    for (let i = 0; i < count; i++) {
      const idx = i * 6;
      arr[idx + 1] -= fall;
      arr[idx + 4] -= fall;
      if (arr[idx + 1] < 0) {
        const y = 12 + Math.random() * 4;
        arr[idx + 1] = y;
        arr[idx + 4] = y - 0.52;
      }
    }
    attr.needsUpdate = true;
  });

  return (
    <lineSegments geometry={geom}>
      <lineBasicMaterial color="#b9c6d4" transparent opacity={0.14} depthWrite={false} />
    </lineSegments>
  );
}

// Diegetic ground recon projector framing hovered Quadrant (Q0-Q3) or Row/Col
function ReconGroundProjector({
  hoverQuadrant,
  hoverLine,
}: {
  hoverQuadrant: number | null;
  hoverLine: { isRow: boolean; index: number } | null;
}) {
  if (hoverQuadrant !== null) {
    const qRow = hoverQuadrant >> 1;
    const qCol = hoverQuadrant & 1;
    const cx = qCol === 0 ? -2.9 : 2.9;
    const cz = qRow === 0 ? -2.9 : 2.9;
    return (
      <group position={[cx, 0.03, cz]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[5.15, 5.15]} />
          <meshBasicMaterial
            color="#59b57d"
            transparent
            opacity={0.12}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
          <ringGeometry args={[2.45, 2.58, 4]} />
          <meshBasicMaterial
            color="#6ee09c"
            transparent
            opacity={0.55}
            toneMapped={false}
          />
        </mesh>
      </group>
    );
  }

  if (hoverLine !== null) {
    const offset =
      (hoverLine.index - 1.5) * (LOT_SIZE + 0.36) +
      (hoverLine.index >= 2 ? AVENUES_GAP * 0.5 : -AVENUES_GAP * 0.5);
    const pos: [number, number, number] = hoverLine.isRow ? [0, 0.032, offset] : [offset, 0.032, 0];
    const dims: [number, number] = hoverLine.isRow ? [11.4, 2.25] : [2.25, 11.4];
    return (
      <mesh position={pos} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={dims} />
        <meshBasicMaterial
          color="#d98e32"
          transparent
          opacity={0.18}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>
    );
  }

  return null;
}

// Active infiltration lock-on rings during breach tension sequence
function BreachLockingRing({ sector }: { sector: number | null }) {
  const outerRef = useRef<THREE.Mesh>(null);
  const innerRef = useRef<THREE.Mesh>(null);
  useFrame((_, delta) => {
    if (outerRef.current) outerRef.current.rotation.z += delta * 2.4;
    if (innerRef.current) innerRef.current.rotation.z -= delta * 3.6;
  });
  if (sector === null) return null;
  const [x, z] = sectorToXZ(sector);
  return (
    <group position={[x, 1.45, z]}>
      <mesh ref={outerRef} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.92, 1.02, 24]} />
        <meshBasicMaterial color="#ebd299" transparent opacity={0.9} side={THREE.DoubleSide} toneMapped={false} />
      </mesh>
      <mesh ref={innerRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.12, 0]}>
        <ringGeometry args={[0.58, 0.66, 6]} />
        <meshBasicMaterial color="#6ee09c" transparent opacity={0.85} side={THREE.DoubleSide} toneMapped={false} />
      </mesh>
      <mesh position={[0, 1.2, 0]}>
        <cylinderGeometry args={[0.06, 0.52, 2.8, 16, 1, true]} />
        <meshBasicMaterial
          color="#ebd299"
          transparent
          opacity={0.2}
          side={THREE.DoubleSide}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}

// Smooth camera controller: Title orbit -> isometric entry glide -> R reset
function CameraRig({
  entered,
  cameraResetNonce,
}: {
  entered: boolean;
  cameraResetNonce: number;
}) {
  const controlsRef = useRef<any>(null);
  const transitioningRef = useRef(false);
  const prevEnteredRef = useRef(entered);
  const prevResetRef = useRef(cameraResetNonce);

  const defaultPos = useMemo(() => new THREE.Vector3(10.6, 10.4, 11.4), []);
  const defaultTarget = useMemo(() => new THREE.Vector3(0, 0.35, 0), []);

  useFrame((state, delta) => {
    if (entered && !prevEnteredRef.current) {
      transitioningRef.current = true;
    }
    prevEnteredRef.current = entered;

    if (cameraResetNonce !== prevResetRef.current) {
      prevResetRef.current = cameraResetNonce;
      transitioningRef.current = true;
    }

    if (!entered) {
      const a = state.clock.elapsedTime * 0.12;
      const r = 16.2;
      state.camera.position.set(Math.cos(a) * r, 10.8, Math.sin(a) * r);
      state.camera.lookAt(0, 0.4, 0);
      if (controlsRef.current) {
        controlsRef.current.target.set(0, 0.4, 0);
        controlsRef.current.update();
      }
      return;
    }

    if (transitioningRef.current && controlsRef.current) {
      state.camera.position.lerp(defaultPos, Math.min(1, delta * 3.8));
      controlsRef.current.target.lerp(defaultTarget, Math.min(1, delta * 4.5));
      controlsRef.current.update();
      if (state.camera.position.distanceTo(defaultPos) < 0.08) {
        transitioningRef.current = false;
      }
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      enabled={entered}
      enableDamping
      dampingFactor={0.055}
      rotateSpeed={0.65}
      zoomSpeed={0.8}
      enablePan
      panSpeed={0.6}
      minDistance={8.0}
      maxDistance={24}
      minPolarAngle={0.42}
      maxPolarAngle={Math.PI / 2.38}
      target={[0, 0.35, 0]}
      onStart={() => {
        transitioningRef.current = false;
      }}
    />
  );
}

// Properly oriented soft volumetric searchlight (apex at the lamp, widening gently outward!)
function RooftopSearchlight({
  position,
  beamTex,
}: {
  position: [number, number, number];
  beamTex: THREE.CanvasTexture;
}) {
  const pivotRef = useRef<THREE.Group>(null);
  useFrame((state) => {
    if (pivotRef.current) {
      pivotRef.current.rotation.y = Math.sin(state.clock.elapsedTime * 0.32) * 0.95 - 2.35;
    }
  });
  return (
    <group position={position} ref={pivotRef}>
      {/* Housing */}
      <mesh position={[0, 0.08, 0]}>
        <cylinderGeometry args={[0.08, 0.1, 0.14, 10]} />
        <meshStandardMaterial color="#352e27" metalness={0.7} roughness={0.35} />
      </mesh>
      {/* Lamp Lens */}
      <mesh position={[0, 0.14, 0.09]}>
        <sphereGeometry args={[0.055, 10, 10]} />
        <meshBasicMaterial color="#fff3d1" toneMapped={false} />
      </mesh>
      {/* Two crossed feathered soft light planes originating from lens & widening smoothly outward */}
      <mesh position={[0, -0.32, 2.35]} rotation={[-Math.PI / 2 + 0.24, 0, Math.PI]}>
        <planeGeometry args={[1.65, 4.4]} />
        <meshBasicMaterial
          map={beamTex}
          transparent
          opacity={0.38}
          side={THREE.DoubleSide}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>
      <mesh position={[0, -0.32, 2.35]} rotation={[0.24, Math.PI / 2, Math.PI / 2]}>
        <planeGeometry args={[1.2, 4.4]} />
        <meshBasicMaterial
          map={beamTex}
          transparent
          opacity={0.22}
          side={THREE.DoubleSide}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

// Unique Architectural Structure Renderer for all 16 Reserve Buildings
function BuildingArchitecture({
  pos,
  facade,
  skylightTex,
  beamTex,
  emissiveTint,
  emissiveStrength,
}: {
  pos: number;
  facade: FacadeTextureSet;
  skylightTex: { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture };
  beamTex: THREE.CanvasTexture;
  emissiveTint: string;
  emissiveStrength: number;
}) {
  const trimColor = "#4e4437";
  const roofColor = "#2a2520";
  const darkMetal = "#2e3133";

  const facadeMat = (strengthMult = 1) => (
    <meshStandardMaterial
      map={facade.map}
      roughnessMap={facade.roughnessMap}
      bumpMap={facade.bumpMap}
      bumpScale={0.045}
      emissive={emissiveTint}
      emissiveMap={facade.emissiveMap}
      emissiveIntensity={emissiveStrength * strengthMult}
      roughness={0.82}
      metalness={0.14}
    />
  );

  switch (pos) {
    // 0 · North Gatehouse — Twin fortified turrets + recessed center arch
    case 0:
      return (
        <group position={[0, 0.09, 0]}>
          <mesh position={[-0.46, 0.44, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.56, 0.88, 1.32]} />
            {facadeMat(0.95)}
          </mesh>
          <mesh position={[0.46, 0.44, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.56, 0.88, 1.32]} />
            {facadeMat(0.95)}
          </mesh>
          {/* Elevated bridge arch connecting twin turrets */}
          <mesh position={[0, 0.62, 0]} castShadow>
            <boxGeometry args={[0.42, 0.36, 1.05]} />
            <meshStandardMaterial color="#3c342b" roughness={0.75} />
          </mesh>
          <mesh position={[-0.46, 0.92, 0]} castShadow>
            <boxGeometry args={[0.62, 0.08, 1.38]} />
            <meshStandardMaterial color={trimColor} roughness={0.65} />
          </mesh>
          <mesh position={[0.46, 0.92, 0]} castShadow>
            <boxGeometry args={[0.62, 0.08, 1.38]} />
            <meshStandardMaterial color={trimColor} roughness={0.65} />
          </mesh>
          <BlinkingBeacon position={[-0.46, 1.02, 0]} color="#f2b252" />
          <BlinkingBeacon position={[0.46, 1.02, 0]} color="#f2b252" />
        </group>
      );

    // 1 · Assay Office — L-shaped laboratory wing + twin chimneys
    case 1:
      return (
        <group position={[0, 0.09, 0]}>
          <mesh position={[-0.22, 0.42, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.04, 0.84, 1.46]} />
            {facadeMat()}
          </mesh>
          <mesh position={[0.38, 0.34, -0.28]} castShadow receiveShadow>
            <boxGeometry args={[0.72, 0.68, 0.88]} />
            {facadeMat(0.9)}
          </mesh>
          {/* Twin Assay Chimneys */}
          <mesh position={[-0.48, 1.04, -0.45]} castShadow>
            <cylinderGeometry args={[0.08, 0.1, 0.46, 10]} />
            <meshStandardMaterial color="#3a2f26" roughness={0.85} />
          </mesh>
          <mesh position={[-0.24, 0.98, -0.45]} castShadow>
            <cylinderGeometry args={[0.07, 0.09, 0.36, 10]} />
            <meshStandardMaterial color="#3a2f26" roughness={0.85} />
          </mesh>
          <mesh position={[-0.22, 0.87, 0.15]} castShadow>
            <boxGeometry args={[0.62, 0.09, 0.68]} />
            <meshStandardMaterial
              map={skylightTex.map}
              emissive={emissiveTint}
              emissiveMap={skylightTex.emissiveMap}
              emissiveIntensity={emissiveStrength * 0.65}
            />
          </mesh>
        </group>
      );

    // 2 · Telegraph Relay — Tall Art-Deco radio spire + rotating dish + crimson strobe
    case 2:
      return (
        <group position={[0, 0.09, 0]}>
          <mesh position={[0, 0.5, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.38, 1.0, 1.38]} />
            {facadeMat()}
          </mesh>
          <mesh position={[0, 1.24, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.92, 0.54, 0.92]} />
            {facadeMat(1.1)}
          </mesh>
          <mesh position={[0, 1.62, 0]} castShadow>
            <boxGeometry args={[0.52, 0.24, 0.52]} />
            <meshStandardMaterial color={trimColor} roughness={0.55} metalness={0.35} />
          </mesh>
          {/* Tall Lattice Radio Mast */}
          <mesh position={[0, 2.28, 0]}>
            <cylinderGeometry args={[0.015, 0.055, 1.15, 6]} />
            <meshStandardMaterial color="#8f7852" metalness={0.8} roughness={0.3} />
          </mesh>
          <BlinkingBeacon position={[0, 2.88, 0]} color="#ff4747" />
          <RotatingRadarDish position={[0.42, 1.02, 0.42]} />
        </group>
      );

    // 3 · East Watchtower — Octagonal security tower + cantilevered glass deck + searchlight
    case 3:
      return (
        <group position={[0, 0.09, 0]}>
          <mesh position={[0, 0.34, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.74, 0.84, 0.68, 8]} />
            {facadeMat(0.9)}
          </mesh>
          <mesh position={[0, 0.96, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.56, 0.62, 0.62, 8]} />
            {facadeMat(1.05)}
          </mesh>
          {/* Cantilevered Observation Deck */}
          <mesh position={[0, 1.34, 0]} castShadow>
            <cylinderGeometry args={[0.68, 0.58, 0.16, 8]} />
            <meshStandardMaterial color={trimColor} roughness={0.6} metalness={0.3} />
          </mesh>
          <mesh position={[0, 1.48, 0]}>
            <cylinderGeometry args={[0.58, 0.58, 0.14, 8]} />
            <meshStandardMaterial
              color="#3a2f22"
              emissive={emissiveTint}
              emissiveIntensity={emissiveStrength * 0.75}
              roughness={0.2}
            />
          </mesh>
          <mesh position={[0, 1.6, 0]} castShadow>
            <cylinderGeometry args={[0.64, 0.64, 0.08, 8]} />
            <meshStandardMaterial color={darkMetal} metalness={0.6} roughness={0.4} />
          </mesh>
          <RooftopSearchlight position={[0, 1.64, 0]} beamTex={beamTex} />
        </group>
      );

    // 4 · Bullion Annex — Reinforced sawtooth skylight vault bunker
    case 4:
      return (
        <group position={[0, 0.09, 0]}>
          <mesh position={[0, 0.4, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.56, 0.8, 1.36]} />
            {facadeMat(0.95)}
          </mesh>
          <mesh position={[0, 0.84, 0]} castShadow>
            <boxGeometry args={[1.64, 0.08, 1.44]} />
            <meshStandardMaterial color={trimColor} roughness={0.65} />
          </mesh>
          {/* Triple Sawtooth Skylight Ridges */}
          {[-0.44, 0, 0.44].map((sx, i) => (
            <mesh key={i} position={[sx, 0.96, 0]} rotation={[0, 0, 0.28]} castShadow>
              <boxGeometry args={[0.34, 0.14, 1.1]} />
              <meshStandardMaterial
                map={skylightTex.map}
                emissive={emissiveTint}
                emissiveMap={skylightTex.emissiveMap}
                emissiveIntensity={emissiveStrength * 0.7}
              />
            </mesh>
          ))}
        </group>
      );

    // 5 · Grand Rotunda — Flagship Beaux-Arts Reserve Bank + 6-column portico + verdigris dome
    case 5:
      return (
        <group position={[0, 0.09, 0]}>
          <mesh position={[0, 0.5, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.52, 1.0, 1.52]} />
            {facadeMat(1.1)}
          </mesh>
          {/* Grand Staircase + 6 Columns */}
          <mesh position={[0, 0.05, 0.86]} receiveShadow>
            <boxGeometry args={[1.18, 0.1, 0.28]} />
            <meshStandardMaterial color="#42392f" roughness={0.78} />
          </mesh>
          {[-0.45, -0.27, -0.09, 0.09, 0.27, 0.45].map((cx, i) => (
            <mesh key={i} position={[cx, 0.34, 0.82]} castShadow>
              <cylinderGeometry args={[0.036, 0.044, 0.58, 10]} />
              <meshStandardMaterial color="#594e3f" roughness={0.65} />
            </mesh>
          ))}
          <mesh position={[0, 0.66, 0.82]} castShadow>
            <boxGeometry args={[1.14, 0.09, 0.24]} />
            <meshStandardMaterial color={trimColor} roughness={0.62} />
          </mesh>
          <mesh position={[0, 1.04, 0]} castShadow>
            <boxGeometry args={[1.6, 0.09, 1.6]} />
            <meshStandardMaterial color={trimColor} roughness={0.6} />
          </mesh>
          <mesh position={[0, 1.18, 0]} castShadow>
            <cylinderGeometry args={[0.6, 0.62, 0.22, 24]} />
            <meshStandardMaterial color="#3b342b" roughness={0.68} />
          </mesh>
          <mesh position={[0, 1.29, 0]} castShadow>
            <sphereGeometry args={[0.58, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color="#2e4a42" roughness={0.44} metalness={0.5} />
          </mesh>
          {/* Gold Cupola Lantern */}
          <mesh position={[0, 1.94, 0]}>
            <cylinderGeometry args={[0.09, 0.11, 0.16, 12]} />
            <meshStandardMaterial color="#d6b672" emissive="#d6b672" emissiveIntensity={0.65} metalness={0.8} roughness={0.2} />
          </mesh>
        </group>
      );

    // 6 · Ledger Archive — Mansard-roofed classical hall with brass cresting
    case 6:
      return (
        <group position={[0, 0.09, 0]}>
          <mesh position={[0, 0.38, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.56, 0.76, 1.24]} />
            {facadeMat()}
          </mesh>
          {/* Tapered Slate Mansard Roof */}
          <mesh position={[0, 0.92, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
            <cylinderGeometry args={[0.72, 1.04, 0.34, 4]} />
            <meshStandardMaterial color="#2a2d30" roughness={0.72} metalness={0.25} />
          </mesh>
          {/* Brass Ridge Crest */}
          <mesh position={[0, 1.12, 0]}>
            <boxGeometry args={[0.88, 0.06, 0.06]} />
            <meshStandardMaterial color="#c4a35d" metalness={0.8} roughness={0.25} />
          </mesh>
        </group>
      );

    // 7 · Armored Depot — Triple recessed garage bays + rooftop jib crane
    case 7:
      return (
        <group position={[0, 0.09, 0]}>
          <mesh position={[0, 0.32, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.54, 0.64, 1.4]} />
            {facadeMat(0.85)}
          </mesh>
          {/* 3 Dark Armored Vehicle Bay Doors */}
          {[-0.44, 0, 0.44].map((bx, i) => (
            <mesh key={i} position={[bx, 0.2, 0.71]}>
              <boxGeometry args={[0.3, 0.36, 0.03]} />
              <meshStandardMaterial color="#161412" metalness={0.6} roughness={0.5} />
            </mesh>
          ))}
          <mesh position={[0, 0.67, 0]} castShadow>
            <boxGeometry args={[1.6, 0.07, 1.46]} />
            <meshStandardMaterial color={trimColor} roughness={0.7} />
          </mesh>
          {/* Rooftop Jib Crane */}
          <mesh position={[0.35, 0.9, -0.25]} castShadow>
            <cylinderGeometry args={[0.04, 0.05, 0.42, 8]} />
            <meshStandardMaterial color="#7d6437" metalness={0.7} roughness={0.35} />
          </mesh>
          <mesh position={[0.1, 1.06, -0.25]} rotation={[0, 0, 0.25]} castShadow>
            <boxGeometry args={[0.62, 0.05, 0.05]} />
            <meshStandardMaterial color="#7d6437" metalness={0.7} roughness={0.35} />
          </mesh>
        </group>
      );

    // 8 · Mint Foundry — Industrial smokestack + furnace vent + wooden water tower
    case 8:
      return (
        <group position={[0, 0.09, 0]}>
          <mesh position={[0, 0.36, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.52, 0.72, 1.42]} />
            {facadeMat(0.95)}
          </mesh>
          <mesh position={[0, 0.75, 0]} castShadow>
            <boxGeometry args={[1.58, 0.07, 1.48]} />
            <meshStandardMaterial color={trimColor} roughness={0.75} />
          </mesh>
          {/* Tall Foundry Smokestack */}
          <mesh position={[0.48, 1.38, -0.42]} castShadow>
            <cylinderGeometry args={[0.09, 0.14, 1.24, 12]} />
            <meshStandardMaterial color="#362c24" roughness={0.88} />
          </mesh>
          {/* Warm Furnace Glow Vent + Rising Smoke */}
          <mesh position={[0.48, 2.01, -0.42]}>
            <cylinderGeometry args={[0.07, 0.07, 0.03, 10]} />
            <meshBasicMaterial color="#ff8c38" toneMapped={false} />
          </mesh>
          <ChimneySmoke position={[0.48, 2.06, -0.42]} />
          <RooftopWaterTower position={[-0.42, 0.78, -0.35]} />
        </group>
      );

    // 9 · Director's Wing — Luxury stepped penthouse + illuminated rooftop pergola terrace
    case 9:
      return (
        <group position={[0, 0.09, 0]}>
          <mesh position={[0, 0.48, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.48, 0.96, 1.44]} />
            {facadeMat(1.05)}
          </mesh>
          <mesh position={[0, 1.0, 0]} castShadow>
            <boxGeometry args={[1.54, 0.08, 1.5]} />
            <meshStandardMaterial color={trimColor} roughness={0.6} />
          </mesh>
          {/* Penthouse Suite */}
          <mesh position={[-0.18, 1.24, -0.18]} castShadow receiveShadow>
            <boxGeometry args={[0.88, 0.44, 0.88]} />
            {facadeMat(1.15)}
          </mesh>
          {/* Rooftop Garden Planters */}
          <mesh position={[0.42, 1.1, 0.42]}>
            <boxGeometry args={[0.34, 0.14, 0.34]} />
            <meshStandardMaterial color="#263624" roughness={0.92} />
          </mesh>
          <mesh position={[0.42, 1.1, -0.35]}>
            <boxGeometry args={[0.32, 0.14, 0.32]} />
            <meshStandardMaterial color="#263624" roughness={0.92} />
          </mesh>
        </group>
      );

    // 10 · Vault Conservatory — Barrel-vaulted glass-and-iron atrium roof
    case 10:
      return (
        <group position={[0, 0.09, 0]}>
          <mesh position={[0, 0.34, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.54, 0.68, 1.38]} />
            {facadeMat(0.95)}
          </mesh>
          {/* Barrel-Vaulted Glass Conservatory Roof */}
          <mesh position={[0, 0.68, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.56, 0.56, 1.38, 18, 1, false, 0, Math.PI]} />
            <meshStandardMaterial
              map={skylightTex.map}
              emissive={emissiveTint}
              emissiveMap={skylightTex.emissiveMap}
              emissiveIntensity={emissiveStrength * 0.78}
              roughness={0.25}
              metalness={0.45}
            />
          </mesh>
        </group>
      );

    // 11 · Guard Barracks — U-shaped fortified courtyard + brass flagpole
    case 11:
      return (
        <group position={[0, 0.09, 0]}>
          {/* Back Wing */}
          <mesh position={[0, 0.38, -0.44]} castShadow receiveShadow>
            <boxGeometry args={[1.52, 0.76, 0.52]} />
            {facadeMat()}
          </mesh>
          {/* Left & Right Wings */}
          <mesh position={[-0.52, 0.38, 0.22]} castShadow receiveShadow>
            <boxGeometry args={[0.48, 0.76, 0.92]} />
            {facadeMat()}
          </mesh>
          <mesh position={[0.52, 0.38, 0.22]} castShadow receiveShadow>
            <boxGeometry args={[0.48, 0.76, 0.92]} />
            {facadeMat()}
          </mesh>
          {/* Courtyard Flagpole */}
          <mesh position={[0, 0.68, 0.24]}>
            <cylinderGeometry args={[0.015, 0.025, 1.36, 8]} />
            <meshStandardMaterial color="#d6b672" metalness={0.85} roughness={0.25} />
          </mesh>
          <mesh position={[0.14, 1.24, 0.24]}>
            <boxGeometry args={[0.26, 0.14, 0.02]} />
            <meshStandardMaterial color="#8f2d2d" roughness={0.8} />
          </mesh>
        </group>
      );

    // 12 · West Courtyard — Cloistered square colonnade around a glowing inner sunken court
    case 12:
      return (
        <group position={[0, 0.09, 0]}>
          <mesh position={[0, 0.3, -0.52]} castShadow receiveShadow>
            <boxGeometry args={[1.52, 0.6, 0.42]} />
            {facadeMat(0.9)}
          </mesh>
          <mesh position={[0, 0.3, 0.52]} castShadow receiveShadow>
            <boxGeometry args={[1.52, 0.6, 0.42]} />
            {facadeMat(0.9)}
          </mesh>
          <mesh position={[-0.55, 0.3, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.42, 0.6, 0.68]} />
            {facadeMat(0.9)}
          </mesh>
          <mesh position={[0.55, 0.3, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.42, 0.6, 0.68]} />
            {facadeMat(0.9)}
          </mesh>
          {/* Inner Courtyard Fountain */}
          <mesh position={[0, 0.08, 0]}>
            <cylinderGeometry args={[0.22, 0.26, 0.14, 14]} />
            <meshStandardMaterial color="#4a4033" roughness={0.65} />
          </mesh>
          <mesh position={[0, 0.16, 0]}>
            <cylinderGeometry args={[0.14, 0.14, 0.03, 12]} />
            <meshBasicMaterial color={emissiveTint} />
          </mesh>
        </group>
      );

    // 13 · Clocktower Hall — Iconic tall Art-Deco Clocktower with 4 glowing circular clock faces!
    case 13:
      return (
        <group position={[0, 0.09, 0]}>
          <mesh position={[0, 0.44, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.44, 0.88, 1.44]} />
            {facadeMat()}
          </mesh>
          <mesh position={[0, 1.38, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.84, 1.06, 0.84]} />
            {facadeMat(0.95)}
          </mesh>
          {/* 4 Glowing Circular Art-Deco Clock Faces with Animated Hands */}
          {[
            [[0, 1.66, 0.43], [0, 0, 0]],
            [[0, 1.66, -0.43], [0, Math.PI, 0]],
            [[0.43, 1.66, 0], [0, Math.PI / 2, 0]],
            [[-0.43, 1.66, 0], [0, -Math.PI / 2, 0]],
          ].map(([posArr, rotArr], idx) => (
            <AnimatedClockHands
              key={idx}
              position={posArr as [number, number, number]}
              rotation={rotArr as [number, number, number]}
            />
          ))}
          {/* Pyramidal Copper Roof + Spire */}
          <mesh position={[0, 2.18, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
            <coneGeometry args={[0.64, 0.56, 4]} />
            <meshStandardMaterial color="#2f453e" roughness={0.48} metalness={0.45} />
          </mesh>
          <mesh position={[0, 2.6, 0]}>
            <cylinderGeometry args={[0.015, 0.03, 0.34, 8]} />
            <meshStandardMaterial color="#d6b672" emissive="#d6b672" emissiveIntensity={0.5} />
          </mesh>
        </group>
      );

    // 14 · Loading Dock — Asymmetric freight depot + bullion crates + water tower
    case 14:
      return (
        <group position={[0, 0.09, 0]}>
          <mesh position={[-0.14, 0.34, -0.1]} castShadow receiveShadow>
            <boxGeometry args={[1.24, 0.68, 1.24]} />
            {facadeMat(0.9)}
          </mesh>
          {/* Cantilevered Loading Canopy */}
          <mesh position={[0.54, 0.36, 0.1]} castShadow>
            <boxGeometry args={[0.38, 0.06, 1.05]} />
            <meshStandardMaterial color={darkMetal} metalness={0.6} roughness={0.4} />
          </mesh>
          {/* Stacked Crates on Dock */}
          <mesh position={[0.56, 0.12, 0.25]} castShadow>
            <boxGeometry args={[0.22, 0.22, 0.22]} />
            <meshStandardMaterial color="#705434" roughness={0.85} />
          </mesh>
          <mesh position={[0.56, 0.1, -0.05]} castShadow>
            <boxGeometry args={[0.18, 0.18, 0.24]} />
            <meshStandardMaterial color="#5c4429" roughness={0.85} />
          </mesh>
          <RooftopWaterTower position={[-0.4, 0.68, -0.35]} />
        </group>
      );

    // 15 · South Checkpost — Fortified checkpoint pavilion + security barrier arm
    default:
      return (
        <group position={[0, 0.09, 0]}>
          <mesh position={[0, 0.34, -0.12]} castShadow receiveShadow>
            <boxGeometry args={[1.44, 0.68, 1.08]} />
            {facadeMat(0.95)}
          </mesh>
          {/* Overhanging Guard Canopy */}
          <mesh position={[0, 0.72, 0.08]} castShadow>
            <boxGeometry args={[1.56, 0.09, 1.48]} />
            <meshStandardMaterial color={trimColor} roughness={0.62} />
          </mesh>
          <mesh position={[0, 0.8, -0.12]}>
            <boxGeometry args={[1.1, 0.04, 0.82]} />
            <meshStandardMaterial color={roofColor} roughness={0.9} />
          </mesh>
          {/* Striped Security Barrier Arm */}
          <mesh position={[-0.45, 0.16, 0.68]} castShadow>
            <boxGeometry args={[0.14, 0.3, 0.14]} />
            <meshStandardMaterial color="#3b332a" roughness={0.7} />
          </mesh>
          <mesh position={[0.08, 0.24, 0.68]} castShadow>
            <boxGeometry args={[0.96, 0.045, 0.045]} />
            <meshStandardMaterial color="#c74646" roughness={0.5} />
          </mesh>
          <BlinkingBeacon position={[-0.45, 0.35, 0.68]} color="#f2b252" />
        </group>
      );
  }
}

function CompoundBuilding({
  pos,
  facade,
  courtyardTex,
  skylightTex,
  beamTex,
  shadowTex,
  isSelected,
  quadrantStatus,
  inHoverQuadrant,
  inHoverLine,
  thermalHeat,
  architectTag,
  onClick,
}: {
  pos: number;
  facade: FacadeTextureSet;
  courtyardTex: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture };
  skylightTex: { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture };
  beamTex: THREE.CanvasTexture;
  shadowTex: THREE.CanvasTexture;
  isSelected: boolean;
  quadrantStatus: "hit" | "miss" | null;
  inHoverQuadrant: boolean;
  inHoverLine: boolean;
  thermalHeat: number;
  architectTag: "vault" | "decoy" | "laser" | null;
  onClick: () => void;
}) {
  const [hovered, setHovered] = useState(false);
  const pinRef = useRef<THREE.Group>(null);
  const outlineRef = useRef<THREE.LineSegments>(null);
  const [x, z] = sectorToXZ(pos);
  const name = BUILDING_NAMES[pos];

  const isHighlighted = isSelected || hovered || inHoverQuadrant || inHoverLine;

  let emissiveTint = "#ffb85c";
  let emissiveStrength = 1.05;
  let lotOutlineColor = "#4e4131";
  let lotOutlineOpacity = 0.22;

  if (quadrantStatus === "hit") {
    emissiveTint = "#7be8a6";
    emissiveStrength = 1.35;
    lotOutlineColor = "#59b57d";
    lotOutlineOpacity = 0.85;
  } else if (quadrantStatus === "miss") {
    emissiveTint = "#6b5d4d";
    emissiveStrength = 0.22;
  }

  if (thermalHeat > 0) {
    lotOutlineColor = thermalHeat >= 2 ? "#d95555" : "#e39a3b";
    lotOutlineOpacity = 0.9;
  }

  if (architectTag === "vault") {
    emissiveTint = "#7be8a6";
    emissiveStrength = 1.5;
    lotOutlineColor = "#59b57d";
    lotOutlineOpacity = 0.98;
  } else if (architectTag === "decoy") {
    emissiveTint = "#f2b252";
    emissiveStrength = 1.4;
    lotOutlineColor = "#e39a3b";
    lotOutlineOpacity = 0.98;
  } else if (architectTag === "laser") {
    emissiveTint = "#f06565";
    emissiveStrength = 1.55;
    lotOutlineColor = "#c74646";
    lotOutlineOpacity = 0.98;
  }

  if (inHoverQuadrant) {
    lotOutlineColor = "#6ee09c";
    lotOutlineOpacity = 0.95;
  }
  if (inHoverLine) {
    lotOutlineColor = "#e39a3b";
    lotOutlineOpacity = 0.95;
  }
  if (isSelected) {
    lotOutlineColor = "#f7e5bc";
    lotOutlineOpacity = 1;
  } else if (hovered) {
    lotOutlineColor = "#d6b672";
    lotOutlineOpacity = 0.92;
  }

  useFrame((state, delta) => {
    if (pinRef.current) {
      const targetY = 2.15 + Math.sin(state.clock.elapsedTime * 2.1 + pos) * 0.06;
      pinRef.current.position.y = THREE.MathUtils.damp(pinRef.current.position.y, targetY, 6, delta);
      pinRef.current.rotation.y += delta * 0.85;
    }
    if (outlineRef.current) {
      const targetScale = isSelected ? 1.02 : hovered ? 1.01 : 1.0;
      const next = THREE.MathUtils.damp(outlineRef.current.scale.x, targetScale, 10, delta);
      outlineRef.current.scale.set(next, 1, next);
    }
  });

  const labelHeight = pos === 2 || pos === 13 ? 3.1 : pos === 5 ? 2.55 : 2.25;

  return (
    <group
      position={[x, 0, z]}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = "auto";
      }}
    >
      <mesh position={[0, 0.014, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[LOT_SIZE + 0.55, LOT_SIZE + 0.55]} />
        <meshBasicMaterial map={shadowTex} transparent opacity={0.78} depthWrite={false} />
      </mesh>

      <mesh position={[0, 0.045, 0]} receiveShadow>
        <boxGeometry args={[LOT_SIZE, 0.09, LOT_SIZE]} />
        <meshStandardMaterial
          map={courtyardTex.map}
          bumpMap={courtyardTex.bumpMap}
          bumpScale={0.025}
          roughness={0.86}
          metalness={0.08}
        />
      </mesh>

      <lineSegments ref={outlineRef} geometry={LOT_EDGES_GEO} position={[0, 0.1, 0]}>
        <lineBasicMaterial
          color={lotOutlineColor}
          transparent
          opacity={lotOutlineOpacity}
          toneMapped={false}
        />
      </lineSegments>

      <BuildingArchitecture
        pos={pos}
        facade={facade}
        skylightTex={skylightTex}
        beamTex={beamTex}
        emissiveTint={emissiveTint}
        emissiveStrength={emissiveStrength}
      />

      {(quadrantStatus === "hit" || architectTag || isSelected) && (
        <group>
          <mesh position={[0, 1.72, 0]}>
            <cylinderGeometry args={[0.012, 0.012, 0.72, 8]} />
            <meshBasicMaterial
              color={
                architectTag === "laser"
                  ? "#c74646"
                  : architectTag === "decoy"
                  ? "#e39a3b"
                  : isSelected
                  ? "#f4dfb0"
                  : "#59b57d"
              }
            />
          </mesh>
          <group ref={pinRef} position={[0, 2.15, 0]}>
            <mesh>
              <octahedronGeometry args={[0.12, 0]} />
              <meshStandardMaterial
                color={
                  architectTag === "laser"
                    ? "#eb5757"
                    : architectTag === "decoy"
                    ? "#f0a944"
                    : isSelected
                    ? "#f4dfb0"
                    : "#6ee09c"
                }
                emissive={
                  architectTag === "laser"
                    ? "#eb5757"
                    : architectTag === "decoy"
                    ? "#f0a944"
                    : isSelected
                    ? "#f4dfb0"
                    : "#6ee09c"
                }
                emissiveIntensity={0.85}
                metalness={0.5}
                roughness={0.2}
                toneMapped={false}
              />
            </mesh>
          </group>
        </group>
      )}

      {(isHighlighted || thermalHeat > 0 || architectTag) && (
        <Html
          position={[0, labelHeight, 0]}
          center
          distanceFactor={15}
          style={{ pointerEvents: "none" }}
        >
          <div
            className={`px-2.5 py-1 border whitespace-nowrap shadow-[0_6px_18px_rgba(0,0,0,0.75)] select-none ${
              isSelected
                ? "bg-[#1c1712]/95 border-[#e5c98a] text-[#f5e8cc]"
                : architectTag === "laser"
                ? "bg-[#241313]/95 border-[#c74646] text-[#f5c2c2]"
                : architectTag === "vault" || quadrantStatus === "hit"
                ? "bg-[#122018]/95 border-[#59b57d] text-[#c7f2d8]"
                : "bg-[#1a1612]/92 border-[#8c7344] text-[#e6d7ba]"
            }`}
          >
            <div className="flex items-center gap-1.5 font-mono text-[10px] leading-none">
              <span className="font-bold text-[#d6b672]">{sectorLabel(pos)}</span>
              <span className="font-sans font-medium">{name}</span>
              {thermalHeat > 0 && (
                <span className="ml-1 px-1 py-0.5 bg-[#d98e32]/25 text-[#f4b961] font-bold">
                  {thermalHeat} HAZARD
                </span>
              )}
              {architectTag && (
                <span className="ml-1 uppercase text-[9px] font-bold">[{architectTag}]</span>
              )}
            </div>
          </div>
        </Html>
      )}
    </group>
  );
}

function CompoundPerimeterWalls() {
  const half = 6.95;
  const wallH = 0.28;
  const segLen = 5.4;

  const gatePositions: { pos: [number, number, number]; rotY: number }[] = [
    { pos: [0, 0, -half], rotY: 0 },
    { pos: [0, 0, half], rotY: Math.PI },
    { pos: [-half, 0, 0], rotY: Math.PI / 2 },
    { pos: [half, 0, 0], rotY: -Math.PI / 2 },
  ];

  return (
    <group>
      {[
        [-3.85, -half, segLen, 0.14],
        [3.85, -half, segLen, 0.14],
        [-3.85, half, segLen, 0.14],
        [3.85, half, segLen, 0.14],
        [-half, -3.85, 0.14, segLen],
        [-half, 3.85, 0.14, segLen],
        [half, -3.85, 0.14, segLen],
        [half, 3.85, 0.14, segLen],
      ].map(([wx, wz, sx, sz], i) => (
        <mesh key={i} position={[wx, wallH / 2, wz]} castShadow receiveShadow>
          <boxGeometry args={[sx, wallH, sz]} />
          <meshStandardMaterial color="#2f2922" roughness={0.85} metalness={0.12} />
        </mesh>
      ))}

      {gatePositions.map((g, i) => (
        <group key={i} position={g.pos} rotation={[0, g.rotY, 0]}>
          {[-0.85, 0.85].map((px, j) => (
            <group key={j} position={[px, 0, 0]}>
              <mesh position={[0, 0.34, 0]} castShadow>
                <boxGeometry args={[0.28, 0.68, 0.28]} />
                <meshStandardMaterial color="#42392e" roughness={0.72} metalness={0.2} />
              </mesh>
              <mesh position={[0, 0.74, 0]}>
                <sphereGeometry args={[0.075, 10, 10]} />
                <meshBasicMaterial color="#ffdf9e" toneMapped={false} />
              </mesh>
            </group>
          ))}
        </group>
      ))}
    </group>
  );
}

function CentralPlazaMonument({ glowTex }: { glowTex: THREE.CanvasTexture }) {
  return (
    <group position={[0, 0.02, 0]}>
      <mesh position={[0, 0.04, 0]} receiveShadow>
        <cylinderGeometry args={[0.42, 0.46, 0.08, 24]} />
        <meshStandardMaterial color="#3a3228" roughness={0.7} metalness={0.2} />
      </mesh>
      <mesh position={[0, 0.14, 0]} castShadow>
        <cylinderGeometry args={[0.22, 0.28, 0.14, 16]} />
        <meshStandardMaterial color="#4e4334" roughness={0.6} metalness={0.3} />
      </mesh>
      <mesh position={[0, 0.38, 0]} castShadow>
        <cylinderGeometry args={[0.04, 0.09, 0.38, 8]} />
        <meshStandardMaterial color="#b59556" metalness={0.75} roughness={0.28} />
      </mesh>
      <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.6, 1.6]} />
        <meshBasicMaterial
          map={glowTex}
          transparent
          opacity={0.45}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

function ParkedSedan({
  position,
  rotY,
  shadowTex,
  color = "#1c2024",
}: {
  position: [number, number, number];
  rotY: number;
  shadowTex: THREE.CanvasTexture;
  color?: string;
}) {
  return (
    <group position={position} rotation={[0, rotY, 0]}>
      <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.75, 1.1]} />
        <meshBasicMaterial map={shadowTex} transparent opacity={0.72} depthWrite={false} />
      </mesh>
      <mesh position={[0, 0.12, 0]} castShadow>
        <boxGeometry args={[0.32, 0.16, 0.68]} />
        <meshStandardMaterial color={color} metalness={0.72} roughness={0.28} />
      </mesh>
      <mesh position={[0, 0.24, -0.04]} castShadow>
        <boxGeometry args={[0.28, 0.12, 0.36]} />
        <meshStandardMaterial color={color} metalness={0.65} roughness={0.3} />
      </mesh>
    </group>
  );
}

function DistantCityBlocks() {
  const blocks = useMemo<[number, number, number, number, number][]>(
    () => [
      [-15, -15, 2.8, 1.9, 2.4], [-11, -16, 2.2, 2.8, 2.2], [-6, -17, 3.0, 1.6, 2.5],
      [6, -17, 2.5, 2.4, 2.5],   [12, -16, 2.8, 1.8, 2.2],  [16, -14, 2.4, 2.6, 2.4],
      [-16, -9, 2.4, 2.2, 2.6],  [-17, -2, 2.6, 1.5, 2.8],  [-16, 6, 2.4, 2.4, 2.4],  [-15, 14, 2.8, 1.9, 2.6],
      [16, -8, 2.5, 2.1, 2.4],   [17, 3, 2.8, 2.7, 2.6],    [15, 13, 2.6, 1.8, 2.4],
      [-9, 16, 2.8, 2.2, 2.4],   [-2, 17, 2.4, 1.7, 2.6],   [7, 16, 2.9, 2.5, 2.4],
    ],
    []
  );
  return (
    <group>
      {blocks.map(([bx, bz, w, h, d], i) => (
        <mesh key={i} position={[bx, h / 2, bz]}>
          <boxGeometry args={[w, h, d]} />
          <meshStandardMaterial color="#1a1714" roughness={0.94} metalness={0.05} />
        </mesh>
      ))}
    </group>
  );
}

function EstateTree({
  position,
  scale = 1,
  shadowTex,
}: {
  position: [number, number, number];
  scale?: number;
  shadowTex: THREE.CanvasTexture;
}) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.15, 1.15]} />
        <meshBasicMaterial map={shadowTex} transparent opacity={0.65} depthWrite={false} />
      </mesh>
      <mesh position={[0, 0.24, 0]} castShadow>
        <cylinderGeometry args={[0.038, 0.062, 0.48, 8]} />
        <meshStandardMaterial color="#241d17" roughness={0.95} />
      </mesh>
      <mesh position={[0, 0.62, 0]} castShadow>
        <sphereGeometry args={[0.31, 14, 12]} />
        <meshStandardMaterial color="#212a20" roughness={0.92} />
      </mesh>
      <mesh position={[0.16, 0.54, 0.12]} castShadow>
        <sphereGeometry args={[0.22, 12, 10]} />
        <meshStandardMaterial color="#1c241b" roughness={0.92} />
      </mesh>
      <mesh position={[-0.15, 0.56, -0.1]} castShadow>
        <sphereGeometry args={[0.24, 12, 10]} />
        <meshStandardMaterial color="#263124" roughness={0.92} />
      </mesh>
      <mesh position={[0.04, 0.84, -0.04]} castShadow>
        <sphereGeometry args={[0.2, 12, 10]} />
        <meshStandardMaterial color="#283526" roughness={0.9} />
      </mesh>
    </group>
  );
}

function StreetLamp({
  position,
  glowTex,
}: {
  position: [number, number, number];
  glowTex: THREE.CanvasTexture;
}) {
  return (
    <group position={position}>
      <mesh position={[0, 0.06, 0]}>
        <cylinderGeometry args={[0.045, 0.065, 0.12, 8]} />
        <meshStandardMaterial color="#2d261f" metalness={0.7} roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.58, 0]}>
        <cylinderGeometry args={[0.018, 0.028, 1.05, 8]} />
        <meshStandardMaterial color="#2a241e" metalness={0.75} roughness={0.35} />
      </mesh>
      <mesh position={[0, 1.13, 0]}>
        <sphereGeometry args={[0.062, 12, 12]} />
        <meshBasicMaterial color="#ffe0a3" toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.022, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2.6, 2.6]} />
        <meshBasicMaterial
          map={glowTex}
          transparent
          opacity={0.72}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

function ArmoredPatrolCar({
  beamTex,
  shadowTex,
}: {
  beamTex: THREE.CanvasTexture;
  shadowTex: THREE.CanvasTexture;
}) {
  const carRef = useRef<THREE.Group>(null);
  const currentAngle = useRef(Math.PI / 2);
  const R = 6.18;

  useFrame((state, delta) => {
    if (!carRef.current) return;
    const t = (state.clock.elapsedTime * 0.11) % 4;
    let x = -R;
    let z = -R;
    let targetRot = Math.PI / 2;

    if (t < 1) {
      x = THREE.MathUtils.lerp(-R, R, t);
      z = -R;
      targetRot = Math.PI / 2;
    } else if (t < 2) {
      x = R;
      z = THREE.MathUtils.lerp(-R, R, t - 1);
      targetRot = 0;
    } else if (t < 3) {
      x = THREE.MathUtils.lerp(R, -R, t - 2);
      z = R;
      targetRot = -Math.PI / 2;
    } else {
      x = -R;
      z = THREE.MathUtils.lerp(R, -R, t - 3);
      targetRot = Math.PI;
    }

    let diff = targetRot - currentAngle.current;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    currentAngle.current += diff * Math.min(1, delta * 6.5);

    carRef.current.position.set(x, 0.14, z);
    carRef.current.rotation.y = currentAngle.current;
  });

  return (
    <group ref={carRef}>
      <mesh position={[0, -0.12, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.95, 1.35]} />
        <meshBasicMaterial map={shadowTex} transparent opacity={0.75} depthWrite={false} />
      </mesh>
      <mesh position={[0, 0.12, 0]} castShadow>
        <boxGeometry args={[0.38, 0.22, 0.8]} />
        <meshStandardMaterial color="#1f2326" metalness={0.65} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.27, -0.06]} castShadow>
        <boxGeometry args={[0.33, 0.14, 0.44]} />
        <meshStandardMaterial color="#2a2f34" metalness={0.55} roughness={0.3} />
      </mesh>
      <mesh position={[0.11, 0.12, 0.41]}>
        <boxGeometry args={[0.075, 0.05, 0.02]} />
        <meshBasicMaterial color="#ffe8b3" toneMapped={false} />
      </mesh>
      <mesh position={[-0.11, 0.12, 0.41]}>
        <boxGeometry args={[0.075, 0.05, 0.02]} />
        <meshBasicMaterial color="#ffe8b3" toneMapped={false} />
      </mesh>
      <mesh position={[0.11, 0.12, -0.41]}>
        <boxGeometry args={[0.07, 0.04, 0.02]} />
        <meshBasicMaterial color="#ff4747" toneMapped={false} />
      </mesh>
      <mesh position={[-0.11, 0.12, -0.41]}>
        <boxGeometry args={[0.07, 0.04, 0.02]} />
        <meshBasicMaterial color="#ff4747" toneMapped={false} />
      </mesh>
      <mesh position={[0, -0.11, 1.45]} rotation={[-Math.PI / 2, 0, Math.PI]}>
        <planeGeometry args={[1.35, 2.2]} />
        <meshBasicMaterial
          map={beamTex}
          transparent
          opacity={0.7}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

function ScanningSweep({ pulse }: { pulse: { id: number; color: string } | null }) {
  const ref = useRef<THREE.Mesh>(null);
  const progress = useRef(1);
  const lastId = useRef<number | null>(null);

  useFrame((_, delta) => {
    if (pulse && pulse.id !== lastId.current) {
      lastId.current = pulse.id;
      progress.current = 0;
    }
    if (progress.current < 1 && ref.current) {
      progress.current = Math.min(1, progress.current + delta * 0.85);
      ref.current.position.z = THREE.MathUtils.lerp(-6.2, 6.2, progress.current);
      const mat = ref.current.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.sin(progress.current * Math.PI) * 0.32;
      ref.current.visible = true;
    } else if (ref.current) {
      ref.current.visible = false;
    }
  });

  return (
    <mesh ref={ref} visible={false} position={[0, 1.1, 0]}>
      <boxGeometry args={[12.5, 2.2, 0.1]} />
      <meshBasicMaterial
        color={pulse?.color || "#59b57d"}
        transparent
        opacity={0}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
        toneMapped={false}
      />
    </mesh>
  );
}

function BreachBeaconBurst({
  flash,
}: {
  flash: { sector: number; color: string; id: number } | null;
}) {
  const ringRef = useRef<THREE.Mesh>(null);
  const beamRef = useRef<THREE.Mesh>(null);
  const progress = useRef(1);
  const lastId = useRef<number | null>(null);
  const [x, z] = flash ? sectorToXZ(flash.sector) : [0, 0];

  useFrame((_, delta) => {
    if (flash && flash.id !== lastId.current) {
      lastId.current = flash.id;
      progress.current = 0;
    }
    if (progress.current < 1 && ringRef.current && beamRef.current) {
      progress.current = Math.min(1, progress.current + delta * 0.6);
      const s = 0.5 + progress.current * 4.8;
      ringRef.current.scale.set(s, s, 1);
      (ringRef.current.material as THREE.MeshBasicMaterial).opacity = (1 - progress.current) * 0.85;
      (beamRef.current.material as THREE.MeshBasicMaterial).opacity =
        Math.sin(progress.current * Math.PI) * 0.5;
      ringRef.current.visible = true;
      beamRef.current.visible = true;
    } else if (ringRef.current && beamRef.current) {
      ringRef.current.visible = false;
      beamRef.current.visible = false;
    }
  });

  return (
    <group position={[x, 0.15, z]}>
      <mesh ref={ringRef} visible={false} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.85, 1.05, 48]} />
        <meshBasicMaterial
          color={flash?.color || "#59b57d"}
          transparent
          opacity={0}
          side={THREE.DoubleSide}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <mesh ref={beamRef} visible={false} position={[0, 3.2, 0]}>
        <cylinderGeometry args={[0.16, 0.82, 6.4, 24, 1, true]} />
        <meshBasicMaterial
          color={flash?.color || "#59b57d"}
          transparent
          opacity={0}
          side={THREE.DoubleSide}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}

function ReserveCompound(props: VaultScene3DProps) {
  const {
    mode,
    session,
    selectedSector,
    onSelectSector,
    hoverQuadrant,
    hoverLine,
    architectDraft,
    scanPulse,
    breachFlash,
  } = props;

  const {
    facades,
    courtyardTex,
    roadTex,
    skylightTex,
    groundTex,
    lampGlow,
    shadowTex,
    beamTex,
  } = useMemo(
    () => ({
      facades: [0, 1, 2, 3].map((seed) => createFacadeTextures(seed)),
      courtyardTex: createCourtyardTexture(),
      roadTex: createRoadTexture(12),
      skylightTex: createSkylightTexture(),
      groundTex: createGroundTexture(),
      lampGlow: createSoftRadialGlow("rgba(255, 214, 138, 0.52)", "rgba(245, 180, 88, 0.18)"),
      shadowTex: createSoftShadowTexture(),
      beamTex: createHeadlightBeamTexture(),
    }),
    []
  );

  const { quadStatus, lineHeat } = useMemo(() => {
    const qMap: Record<number, "hit" | "miss"> = {};
    const rowHeat: Record<number, number> = {};
    const colHeat: Record<number, number> = {};

    if (session && mode === "crew") {
      for (const c of session.clues) {
        if (c.type === "ping") {
          qMap[c.index] = c.decryptedValue ? "hit" : "miss";
        } else if (c.type === "thermal-row") {
          rowHeat[c.index] = Math.max(rowHeat[c.index] ?? 0, Number(c.decryptedValue));
        } else if (c.type === "thermal-col") {
          colHeat[c.index] = Math.max(colHeat[c.index] ?? 0, Number(c.decryptedValue));
        }
      }
    }
    return { quadStatus: qMap, lineHeat: { rowHeat, colHeat } };
  }, [session, mode]);

  const trees = useMemo<[number, number, number, number][]>(
    () => [
      [-8.0, 0, -7.8, 1.15], [-5.2, 0, -8.2, 0.92], [-2.5, 0, -8.0, 1.2], [2.4, 0, -8.1, 1.0], [5.5, 0, -7.9, 1.1], [8.1, 0, -7.5, 0.95],
      [-8.2, 0, -4.3, 1.05], [-8.1, 0, -1.7, 1.25], [-8.0, 0, 1.8, 0.95], [-8.2, 0, 4.7, 1.15], [-7.8, 0, 7.9, 1.05],
      [8.2, 0, -4.0, 1.12],  [8.1, 0, -1.6, 0.96],  [8.3, 0, 2.2, 1.22],  [8.0, 0, 5.0, 1.02],  [7.9, 0, 7.8, 1.15],
      [-4.9, 0, 8.1, 1.02],  [-2.2, 0, 8.0, 1.22],  [2.2, 0, 8.2, 0.98],  [5.0, 0, 8.0, 1.12],
      [-10.2, 0, -5.6, 1.3], [-10.4, 0, 2.4, 1.15], [-9.8, 0, 6.2, 1.25], [10.0, 0, -5.3, 1.2], [10.3, 0, 2.8, 1.3], [9.6, 0, 6.4, 1.08],
    ],
    []
  );

  const lamps: [number, number, number][] = [
    [-5.55, 0, -5.55], [0, 0, -5.55], [5.55, 0, -5.55],
    [-5.55, 0, 0],                    [5.55, 0, 0],
    [-5.55, 0, 5.55],  [0, 0, 5.55],  [5.55, 0, 5.55],
    [-0.62, 0, -2.6],  [0.62, 0, 2.6], [-2.6, 0, 0.62], [2.6, 0, -0.62],
  ];

  const sectors = useMemo(() => Array.from({ length: 16 }, (_, i) => i), []);

  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow>
        <planeGeometry args={[76, 76]} />
        <meshStandardMaterial
          map={groundTex.map}
          roughnessMap={groundTex.roughnessMap}
          roughness={0.9}
          metalness={0.06}
        />
      </mesh>

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]} receiveShadow>
        <planeGeometry args={[13.9, 13.9]} />
        <meshStandardMaterial color="#151311" roughness={0.85} metalness={0.12} />
      </mesh>

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.008, 0]} receiveShadow>
        <planeGeometry args={[1.05, 36]} />
        <meshStandardMaterial
          map={roadTex.map}
          roughnessMap={roadTex.roughnessMap}
          roughness={0.82}
          metalness={0.14}
        />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, Math.PI / 2]} position={[0, 0.009, 0]} receiveShadow>
        <planeGeometry args={[1.05, 36]} />
        <meshStandardMaterial
          map={roadTex.map}
          roughnessMap={roadTex.roughnessMap}
          roughness={0.82}
          metalness={0.14}
        />
      </mesh>

      <CentralPlazaMonument glowTex={lampGlow} />
      <CompoundPerimeterWalls />
      <DistantCityBlocks />

      <ParkedSedan position={[-5.7, 0, -2.2]} rotY={0} shadowTex={shadowTex} color="#1a1f24" />
      <ParkedSedan position={[5.7, 0, 2.4]} rotY={Math.PI} shadowTex={shadowTex} color="#261c1a" />
      <ParkedSedan position={[-2.1, 0, 5.7]} rotY={Math.PI / 2} shadowTex={shadowTex} color="#1b221e" />

      {sectors.map((pos) => {
        const row = Math.floor(pos / 4);
        const col = pos % 4;
        const q = (row >> 1) * 2 + (col >> 1);
        const qStatus = quadStatus[q] ?? null;
        const inHoverQuad = hoverQuadrant !== null && sectorInQuadrant(pos, hoverQuadrant);
        const inHoverLn =
          hoverLine !== null &&
          (hoverLine.isRow ? row === hoverLine.index : col === hoverLine.index);
        const heat = Math.max(lineHeat.rowHeat[row] ?? 0, lineHeat.colHeat[col] ?? 0);

        let architectTag: "vault" | "decoy" | "laser" | null = null;
        if (mode === "architect") {
          if (architectDraft.vaultPos === pos) architectTag = "vault";
          else if (architectDraft.decoyPos === pos) architectTag = "decoy";
          else if (architectDraft.laser1Pos === pos || architectDraft.laser2Pos === pos)
            architectTag = "laser";
        }

        return (
          <CompoundBuilding
            key={pos}
            pos={pos}
            facade={facades[pos % facades.length]}
            courtyardTex={courtyardTex}
            skylightTex={skylightTex}
            beamTex={beamTex}
            shadowTex={shadowTex}
            isSelected={mode === "crew" && selectedSector === pos}
            quadrantStatus={qStatus}
            inHoverQuadrant={inHoverQuad}
            inHoverLine={inHoverLn}
            thermalHeat={heat}
            architectTag={architectTag}
            onClick={() => onSelectSector(pos)}
          />
        );
      })}

      {lamps.map((p, idx) => (
        <StreetLamp key={idx} position={p} glowTex={lampGlow} />
      ))}

      {trees.map(([tx, ty, tz, sc], idx) => (
        <EstateTree key={idx} position={[tx, ty, tz]} scale={sc} shadowTex={shadowTex} />
      ))}

      <ArmoredPatrolCar beamTex={beamTex} shadowTex={shadowTex} />
      <ReconGroundProjector hoverQuadrant={hoverQuadrant} hoverLine={hoverLine} />
      <BreachLockingRing sector={props.breachingSector} />
      <NocturnalRain />
      <ScanningSweep pulse={scanPulse} />
      <BreachBeaconBurst flash={breachFlash} />
    </group>
  );
}

export const VaultScene3D: React.FC<VaultScene3DProps> = (props) => {
  return (
    <div className="fixed inset-0 z-0">
      <Canvas
        shadows="percentage"
        dpr={[1, 2]}
        camera={{ position: [10.6, 10.4, 11.4], fov: 33, near: 0.1, far: 120 }}
        gl={{
          antialias: true,
          powerPreference: "high-performance",
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.08,
        }}
      >
        <color attach="background" args={["#151311"]} />
        <fog attach="fog" args={["#151311", 20, 46]} />

        <hemisphereLight args={["#9fb2c7", "#231c15", 0.54]} />
        <directionalLight
          position={[13, 20, 10]}
          intensity={1.38}
          color="#ffebd0"
          castShadow
          shadow-mapSize-width={2048}
          shadow-mapSize-height={2048}
          shadow-bias={-0.0004}
          shadow-camera-left={-13}
          shadow-camera-right={13}
          shadow-camera-top={13}
          shadow-camera-bottom={-13}
        />
        <pointLight position={[0, 5.8, 0]} intensity={1.65} color="#f5bd60" distance={20} decay={1.6} />
        <pointLight position={[-9, 4.5, 9]} intensity={0.78} color="#7e9ec2" distance={26} />

        <ReserveCompound {...props} />

        <CameraRig entered={props.entered} cameraResetNonce={props.cameraResetNonce} />

        <EffectComposer multisampling={4}>
          <Bloom luminanceThreshold={0.92} mipmapBlur intensity={0.48} radius={0.5} />
          <Vignette eskil={false} offset={0.22} darkness={0.55} />
        </EffectComposer>
      </Canvas>
    </div>
  );
};
