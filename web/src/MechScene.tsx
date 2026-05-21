import { Canvas, useFrame } from "@react-three/fiber";
import {
  ContactShadows,
  Edges,
  Float,
  PerspectiveCamera,
  PresentationControls,
  RoundedBox,
  useAnimations,
  useGLTF,
} from "@react-three/drei";
import { Bloom, EffectComposer, Vignette } from "@react-three/postprocessing";
import type { ReactNode, RefObject } from "react";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { BuilderProfile } from "./types";

const ROBOT_MODEL_URL = `${import.meta.env.BASE_URL}models/RobotExpressive.glb`;
const CODEX_FORGE_MODEL_URL = `${import.meta.env.BASE_URL}models/CodexForgeMech.glb`;

type MechSpec = {
  core: string;
  frame: string;
  weapon: string;
  generation: string;
  primary: string;
  secondary: string;
  accent: string;
  armor: number;
  reactor: number;
  modules: number;
  signal: number;
  activity: number;
};

type MechVariant = {
  family: "strider" | "automation" | "sentinel" | "walker" | "guardian" | "pixel" | "builder";
  torsoX: number;
  torsoY: number;
  shoulderSpread: number;
  shoulderDrop: number;
  shoulderTilt: number;
  headX: number;
  headY: number;
  visorX: number;
  cannonLength: number;
  antennaLift: number;
};

type RankChassis = {
  kind: "scout" | "builder" | "guardian";
  name: string;
  modelUrl: string;
  bodyScale: number;
  baseY: number;
  baseZ: number;
  rotationY: number;
  dark: string;
  metalness: number;
  roughness: number;
  accentBoost: number;
};

type VectorTuple = [number, number, number];
type PointTuple = [number, number];

export function ThreeMechScene({ profile, spec }: { profile: BuilderProfile; spec: MechSpec }) {
  const useCodexForge = useMemo(() => isCodexForgePreview(), []);
  const chassis = useMemo(() => getRankChassis(profile, useCodexForge), [profile.rank, profile.score, useCodexForge]);

  return (
    <div className="three-stage">
      <Canvas
        shadows
        dpr={[1, 1.35]}
        gl={{
          antialias: true,
          alpha: false,
          preserveDrawingBuffer: true,
          powerPreference: "high-performance",
        }}
        onCreated={({ gl }) => {
          gl.domElement.id = "mech-canvas";
          gl.outputColorSpace = THREE.SRGBColorSpace;
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 1.18;
          gl.shadowMap.enabled = true;
          gl.shadowMap.type = THREE.PCFSoftShadowMap;
        }}
      >
        <MechStage profile={profile} spec={spec} chassis={chassis} />
      </Canvas>
      <div className="scene-hud">
        <span>{profile.rank} Rank / {spec.generation}</span>
        <strong>{chassis.name}</strong>
        <small>{spec.frame}</small>
        <em>Power {profile.score.toLocaleString()}</em>
      </div>
    </div>
  );
}

function MechStage({ profile, spec, chassis }: { profile: BuilderProfile; spec: MechSpec; chassis: RankChassis }) {
  return (
    <>
      <color attach="background" args={["#05080d"]} />
      <fog attach="fog" args={["#05080d", 8.4, 15.5]} />
      <PerspectiveCamera makeDefault fov={35} near={0.1} far={100} position={[0.35, 1.18, 7.45]} />
      <ambientLight intensity={0.35} />
      <hemisphereLight args={["#b7dfff", "#050505", 2.25]} />
      <directionalLight
        castShadow
        color="#ffffff"
        intensity={3.6}
        position={[3.2, 4.8, 4.6]}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />
      <spotLight color={spec.primary} intensity={2.2} angle={0.35} penumbra={0.7} position={[-3.2, 2.5, 3.5]} />
      <pointLight color={spec.secondary} intensity={2.5} distance={8} position={[3.5, 1.6, 2.4]} />
      <MechBayEnvironment spec={spec} chassis={chassis} />
      <PresentationControls
        global
        snap
        cursor
        rotation={[0, 0.22, 0]}
        polar={[-0.22, 0.24]}
        azimuth={[-0.55, 0.55]}
      >
        <Float speed={1.15} rotationIntensity={0.06} floatIntensity={0.16}>
          <MechRig profile={profile} spec={spec} chassis={chassis} />
        </Float>
      </PresentationControls>
      <ContactShadows position={[0, -1.35, 0]} opacity={0.42} scale={7.2} blur={2.4} far={3.2} resolution={512} frames={1} />
      <EffectComposer multisampling={0}>
        <Bloom luminanceThreshold={0.28} luminanceSmoothing={0.44} intensity={0.38} />
        <Vignette eskil={false} offset={0.2} darkness={0.66} />
      </EffectComposer>
    </>
  );
}

function MechRig({ profile, spec, chassis }: { profile: BuilderProfile; spec: MechSpec; chassis: RankChassis }) {
  const rig = useRef<THREE.Group>(null);
  const variant = useMemo(() => buildMechVariant(profile, spec), [profile, spec]);

  useFrame(({ clock, pointer, camera }) => {
    const elapsed = clock.getElapsedTime();
    if (rig.current) {
      rig.current.rotation.y = Math.sin(elapsed * 0.55) * 0.08 + pointer.x * 0.12;
      rig.current.rotation.x = -0.035 + pointer.y * 0.035;
      rig.current.position.y = Math.sin(elapsed * 1.1) * 0.035;
    }
    camera.lookAt(0, 0.22, 0.45);
  });

  return (
    <group ref={rig} scale={0.94} name="github-data-mech">
      <RankBody profile={profile} spec={spec} variant={variant} chassis={chassis} />
      <pointLight color={spec.accent} intensity={3.2 + spec.reactor / 36} distance={4.8} position={[0, 0.18, 1.05]} />
    </group>
  );
}

function RankBody({
  profile,
  spec,
  variant,
  chassis,
}: {
  profile: BuilderProfile;
  spec: MechSpec;
  variant: MechVariant;
  chassis: RankChassis;
}) {
  return <AssetPilotMech profile={profile} spec={spec} variant={variant} chassis={chassis} />;
}

function GuardianHeavyBody({ profile, spec }: { profile: BuilderProfile; spec: MechSpec }) {
  const group = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    if (!group.current) return;
    const elapsed = clock.getElapsedTime();
    group.current.position.y = -0.04 + Math.sin(elapsed * 0.9) * 0.012;
    group.current.rotation.y = Math.sin(elapsed * 0.34 + profile.score * 0.001) * 0.025;
  });

  return (
    <group ref={group} name="guardian-heavy-body" position={[0, -0.04, 1.18]} scale={0.98}>
      <ArmorBox name="guardian-heavy-back-core" size={[1.14, 1.12, 0.58]} position={[0, 0.12, -0.02]} materialKind="deep" spec={spec} />
      <ArmorBox name="guardian-heavy-front-core" size={[0.86, 0.92, 0.46]} position={[0, 0.13, 0.34]} materialKind="primary" spec={spec} />
      <ArmorBox name="guardian-heavy-rank-plastron" size={[0.64, 0.18, 0.09]} position={[0, 0.38, 0.62]} materialKind="rank" spec={spec} />
      <ArmorBox name="guardian-heavy-reactor" size={[0.42, 0.12, 0.08]} position={[0, -0.16, 0.62]} materialKind="glass" spec={spec} />

      <ArmorBox name="guardian-heavy-neck" size={[0.38, 0.22, 0.32]} position={[0, 0.78, 0.03]} materialKind="deep" spec={spec} />
      <ArmorBox name="guardian-heavy-helmet" size={[0.82, 0.48, 0.58]} position={[0, 1.13, 0.08]} materialKind="armor" spec={spec} />
      <ArmorBox name="guardian-heavy-crown" size={[0.62, 0.13, 0.12]} position={[0, 1.42, 0.08]} materialKind="rank" spec={spec} />
      <ArmorBox name="guardian-heavy-visor" size={[0.58, 0.1, 0.08]} position={[0, 1.13, 0.43]} materialKind="glass" spec={spec} />

      <ArmorBox name="guardian-left-pauldron-static" size={[0.62, 0.36, 0.48]} position={[-0.86, 0.48, 0.04]} rotation={[0, 0.08, -0.12]} materialKind="rank" spec={spec} />
      <ArmorBox name="guardian-right-pauldron-static" size={[0.62, 0.36, 0.48]} position={[0.86, 0.48, 0.04]} rotation={[0, -0.08, 0.12]} materialKind="rank" spec={spec} />
      <ArmorBox name="guardian-left-upper-arm" size={[0.32, 0.58, 0.28]} position={[-0.98, 0.02, 0.12]} rotation={[0, 0, -0.08]} materialKind="secondary" spec={spec} />
      <ArmorBox name="guardian-right-upper-arm" size={[0.32, 0.58, 0.28]} position={[0.98, 0.02, 0.12]} rotation={[0, 0, 0.08]} materialKind="secondary" spec={spec} />
      <ArmorBox name="guardian-left-gauntlet-static" size={[0.42, 0.62, 0.34]} position={[-0.94, -0.58, 0.2]} rotation={[0, 0, 0.1]} materialKind="rank" spec={spec} />
      <ArmorBox name="guardian-right-gauntlet-static" size={[0.42, 0.62, 0.34]} position={[0.94, -0.58, 0.2]} rotation={[0, 0, -0.1]} materialKind="rank" spec={spec} />
      <Sphere name="guardian-left-fist" radius={0.18} position={[-0.88, -1.0, 0.26]} scale={[1.1, 0.82, 1]} materialKind="deep" spec={spec} />
      <Sphere name="guardian-right-fist" radius={0.18} position={[0.88, -1.0, 0.26]} scale={[1.1, 0.82, 1]} materialKind="deep" spec={spec} />

      <ArmorBox name="guardian-left-hip-static" size={[0.24, 0.24, 0.22]} position={[-0.34, -0.62, 0.12]} materialKind="rank" spec={spec} />
      <ArmorBox name="guardian-right-hip-static" size={[0.24, 0.24, 0.22]} position={[0.34, -0.62, 0.12]} materialKind="rank" spec={spec} />
      <ArmorBox name="guardian-left-thigh" size={[0.3, 0.5, 0.28]} position={[-0.32, -0.92, 0.08]} rotation={[0, 0, 0.04]} materialKind="primary" spec={spec} />
      <ArmorBox name="guardian-right-thigh" size={[0.3, 0.5, 0.28]} position={[0.32, -0.92, 0.08]} rotation={[0, 0, -0.04]} materialKind="primary" spec={spec} />
      <ArmorBox name="guardian-left-shin-static" size={[0.38, 0.58, 0.32]} position={[-0.34, -1.34, 0.11]} materialKind="rank" spec={spec} />
      <ArmorBox name="guardian-right-shin-static" size={[0.38, 0.58, 0.32]} position={[0.34, -1.34, 0.11]} materialKind="rank" spec={spec} />
      <ArmorBox name="guardian-left-foot-static" size={[0.52, 0.16, 0.68]} position={[-0.34, -1.72, 0.24]} materialKind="deep" spec={spec} />
      <ArmorBox name="guardian-right-foot-static" size={[0.52, 0.16, 0.68]} position={[0.34, -1.72, 0.24]} materialKind="deep" spec={spec} />

      <pointLight color={spec.accent} intensity={1.8} distance={2.6} position={[0, 0.1, 0.92]} />
    </group>
  );
}

function ScoutLightBody({ profile, spec }: { profile: BuilderProfile; spec: MechSpec }) {
  const group = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    if (!group.current) return;
    const elapsed = clock.getElapsedTime();
    group.current.position.y = -0.32 + Math.sin(elapsed * 1.5 + profile.score * 0.002) * 0.025;
    group.current.rotation.y = Math.sin(elapsed * 0.55) * 0.045;
  });

  return (
    <group ref={group} name="scout-light-body" position={[0, -0.32, 1.18]} scale={0.96}>
      <ArmorBox name="scout-torso-core" size={[0.58, 0.76, 0.42]} position={[0, -0.02, 0.14]} materialKind="primary" spec={spec} />
      <ArmorBox name="scout-torso-pack" size={[0.34, 0.5, 0.28]} position={[0, -0.02, -0.18]} materialKind="deep" spec={spec} />
      <ArmorBox name="scout-reactor-strip" size={[0.32, 0.08, 0.06]} position={[0, -0.06, 0.42]} materialKind="glass" spec={spec} />

      <ArmorBox name="scout-head" size={[0.64, 0.34, 0.42]} position={[0, 0.63, 0.1]} rotation={[0, 0, 0.02]} materialKind="armor" spec={spec} />
      <ArmorBox name="scout-visor" size={[0.4, 0.08, 0.06]} position={[0, 0.64, 0.38]} materialKind="glass" spec={spec} />
      <Sphere name="scout-left-sensor" radius={0.12} position={[-0.43, 0.34, 0.12]} scale={[1, 0.72, 1]} materialKind="glass" spec={spec} />
      <Sphere name="scout-right-sensor" radius={0.12} position={[0.43, 0.34, 0.12]} scale={[1, 0.72, 1]} materialKind="glass" spec={spec} />

      <ArmorBox name="scout-left-arm" size={[0.12, 0.52, 0.12]} position={[-0.48, -0.22, 0.14]} rotation={[0, 0, -0.16]} materialKind="secondary" spec={spec} />
      <ArmorBox name="scout-right-arm" size={[0.12, 0.52, 0.12]} position={[0.48, -0.22, 0.14]} rotation={[0, 0, 0.16]} materialKind="secondary" spec={spec} />
      <Sphere name="scout-left-hand" radius={0.09} position={[-0.55, -0.55, 0.18]} scale={[1, 0.78, 1]} materialKind="deep" spec={spec} />
      <Sphere name="scout-right-hand" radius={0.09} position={[0.55, -0.55, 0.18]} scale={[1, 0.78, 1]} materialKind="deep" spec={spec} />

      <ArmorBox name="scout-left-leg" size={[0.14, 0.7, 0.14]} position={[-0.22, -0.78, 0.08]} rotation={[0, 0, 0.08]} materialKind="primary" spec={spec} />
      <ArmorBox name="scout-right-leg" size={[0.14, 0.7, 0.14]} position={[0.22, -0.78, 0.08]} rotation={[0, 0, -0.08]} materialKind="primary" spec={spec} />
      <ArmorBox name="scout-left-foot" size={[0.28, 0.1, 0.42]} position={[-0.26, -1.18, 0.2]} materialKind="deep" spec={spec} />
      <ArmorBox name="scout-right-foot" size={[0.28, 0.1, 0.42]} position={[0.26, -1.18, 0.2]} materialKind="deep" spec={spec} />
    </group>
  );
}

function AssetPilotMech({
  profile,
  spec,
  variant,
  chassis,
}: {
  profile: BuilderProfile;
  spec: MechSpec;
  variant: MechVariant;
  chassis: RankChassis;
}) {
  const group = useRef<THREE.Group>(null);
  const { scene, animations } = useGLTF(chassis.modelUrl);
  const { actions, names } = useAnimations(animations, group);
  const modelScale = getAssetModelScale(variant.family, spec.armor, chassis);

  useEffect(() => {
    const preferred = chooseModelAnimation(spec.frame, names, chassis.kind);
    const action = actions[preferred] || actions.Idle || actions.Standing || actions.Wave || Object.values(actions)[0];
    Object.values(actions).forEach((nextAction) => nextAction?.fadeOut(0.16));
    action?.reset().fadeIn(0.28).play();
    return () => {
      action?.fadeOut(0.2);
    };
  }, [actions, names, spec.frame, profile.username, chassis.kind]);

  useEffect(() => {
    const primary = new THREE.Color(spec.primary);
    const secondary = new THREE.Color(spec.secondary);
    const accent = new THREE.Color(spec.accent);
    const dark = new THREE.Color(chassis.dark);
    scene.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      object.castShadow = true;
      object.receiveShadow = true;
      object.frustumCulled = false;

      const materials = Array.isArray(object.material) ? object.material : [object.material];
      materials.forEach((material) => {
        if (!(material instanceof THREE.MeshStandardMaterial) && !(material instanceof THREE.MeshPhysicalMaterial)) return;
        const materialName = material.name.toLowerCase();
        const objectName = object.name.toLowerCase();
        material.metalness = materialName.includes("black") ? chassis.metalness : 0.58;
        material.roughness = materialName.includes("black") ? chassis.roughness : 0.34;
        if (materialName.includes("forge_glass")) {
          material.color.set("#cffff0");
          material.emissive.copy(accent);
          material.emissiveIntensity = 1.2 + chassis.accentBoost;
          material.metalness = 0.08;
          material.roughness = 0.08;
        } else if (materialName.includes("forge_rank")) {
          material.color.set("#f1b85b");
          material.emissive.set("#ffd166");
          material.emissiveIntensity = 0.14 + chassis.accentBoost;
          material.metalness = 0.78;
          material.roughness = 0.22;
        } else if (materialName.includes("forge_primary")) {
          material.color.copy(primary);
          material.emissive.copy(primary);
          material.emissiveIntensity = 0.08 + chassis.accentBoost;
          material.metalness = chassis.metalness;
          material.roughness = chassis.roughness;
        } else if (materialName.includes("forge_secondary")) {
          material.color.copy(secondary);
          material.emissive.copy(secondary);
          material.emissiveIntensity = 0.08 + chassis.accentBoost;
          material.metalness = chassis.metalness;
          material.roughness = chassis.roughness;
        } else if (materialName.includes("forge_dark")) {
          material.color.copy(dark);
          material.emissive.copy(accent);
          material.emissiveIntensity = 0.05 + chassis.accentBoost * 0.4;
          material.metalness = chassis.metalness;
          material.roughness = chassis.roughness;
        } else if (materialName.includes("visor")) {
          material.color.set("#cffff0");
          material.emissive.copy(accent);
          material.emissiveIntensity = 0.9 + chassis.accentBoost;
          material.metalness = 0.1;
          material.roughness = 0.12;
        } else if (materialName.includes("joint") || materialName.includes("black")) {
          material.color.copy(dark);
          material.emissive.copy(accent);
          material.emissiveIntensity = 0.04 + chassis.accentBoost * 0.4;
        } else if (materialName.includes("limb") || objectName.includes("mesh.001")) {
          material.color.copy(chassis.kind === "scout" ? secondary : primary);
          material.emissive.copy(chassis.kind === "scout" ? secondary : primary);
          material.emissiveIntensity = (chassis.kind === "scout" ? 0.2 : 0.08) + chassis.accentBoost;
          material.metalness = chassis.metalness;
          material.roughness = chassis.roughness;
        } else if (chassis.kind === "guardian" && (materialName.includes("vanguardbody") || objectName.includes("vanguard_mesh"))) {
          material.map = null;
          material.color.set("#566273");
          material.emissive.set("#0b1622");
          material.emissiveIntensity = 0.18;
          material.metalness = 0.84;
          material.roughness = 0.26;
        } else if (materialName.includes("vanguard") || objectName.includes("vanguard")) {
          material.color.set(chassis.kind === "guardian" ? "#3d4656" : secondary);
          material.emissive.copy(accent);
          material.emissiveIntensity = 0.06 + chassis.accentBoost;
          material.metalness = chassis.metalness;
          material.roughness = chassis.roughness;
        } else if (materialName.includes("main")) {
          material.color.copy(primary);
          material.emissive.copy(primary);
          material.emissiveIntensity = 0.1 + spec.signal / 720 + chassis.accentBoost;
        } else if (materialName.includes("grey")) {
          material.color.copy(secondary);
          material.emissive.copy(secondary);
          material.emissiveIntensity = 0.08 + spec.modules / 820 + chassis.accentBoost * 0.75;
        } else {
          material.color.set("#25374c");
          material.emissive.copy(accent);
          material.emissiveIntensity = 0.1 + chassis.accentBoost * 0.5;
        }
        material.needsUpdate = true;
      });
    });
  }, [scene, spec.primary, spec.secondary, spec.accent, spec.signal, spec.modules, chassis]);

  useFrame(({ clock }) => {
    if (!group.current) return;
    const elapsed = clock.getElapsedTime();
    group.current.position.y = chassis.baseY + Math.sin(elapsed * 1.18) * 0.018;
    group.current.rotation.y = chassis.rotationY + Math.sin(elapsed * 0.42) * 0.035;
  });

  return (
    <group ref={group} name="glb-robot-base" position={[0, chassis.baseY, chassis.baseZ]} rotation={[0, chassis.rotationY, 0]}>
      <group name="glb-robot-model" scale={modelScale}>
        <primitive object={scene} />
      </group>
      <BoneSocket root={group} scene={scene} target="Body" offset={[0, -0.08, 0.42]}>
        <ArmorBox name="asset-chest-core" size={[0.42, 0.12, 0.07]} position={[0, 0, 0]} materialKind="glass" spec={spec} />
      </BoneSocket>
      <BoneSocket root={group} scene={scene} target="Body" offset={[0, -0.48, 0.4]}>
        <ArmorBox name="asset-belt-reactor" size={[0.38, 0.08, 0.07]} position={[0, 0, 0]} materialKind="glow" spec={spec} />
      </BoneSocket>
      <BoneSocket root={group} scene={scene} target="LowerLegL" offset={[-0.02, -0.18, 0.16]} rotation={[0.08, 0, -0.06]}>
        <ArmorBox name="asset-left-shin-plate" size={[0.12, 0.26, 0.07]} position={[0, 0, 0]} materialKind="primary" spec={spec} />
      </BoneSocket>
      <BoneSocket root={group} scene={scene} target="LowerLegR" offset={[0.02, -0.18, 0.16]} rotation={[0.08, 0, 0.06]}>
        <ArmorBox name="asset-right-shin-plate" size={[0.12, 0.26, 0.07]} position={[0, 0, 0]} materialKind="secondary" spec={spec} />
      </BoneSocket>
      <BoneSocket root={group} scene={scene} target="FootL" offset={[0, 0.04, 0.2]}>
        <ArmorBox name="asset-left-boot-light" size={[0.18, 0.05, 0.07]} position={[0, 0, 0]} materialKind="glass" spec={spec} />
      </BoneSocket>
      <BoneSocket root={group} scene={scene} target="FootR" offset={[0, 0.04, 0.2]}>
        <ArmorBox name="asset-right-boot-light" size={[0.18, 0.05, 0.07]} position={[0, 0, 0]} materialKind="glass" spec={spec} />
      </BoneSocket>
      <RankChassisLoadout root={group} scene={scene} chassis={chassis} spec={spec} />
      <AssetVariantLoadout root={group} scene={scene} variant={variant} spec={spec} />
      <pointLight color={spec.accent} intensity={1.8} distance={2.2} position={[0, 0.25, 0.6]} />
    </group>
  );
}

function BoneSocket({
  root,
  scene,
  target,
  offset = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = [1, 1, 1],
  children,
}: {
  root: RefObject<THREE.Group | null>;
  scene: THREE.Object3D;
  target: string;
  offset?: VectorTuple;
  rotation?: VectorTuple;
  scale?: VectorTuple;
  children: ReactNode;
}) {
  const socket = useRef<THREE.Group>(null);
  const targetNames = useMemo(() => getBoneTargetNames(target), [target]);
  const node = useMemo(() => targetNames.map((targetName) => scene.getObjectByName(targetName)).find(Boolean), [scene, targetNames]);
  const worldPosition = useMemo(() => new THREE.Vector3(), []);
  const localPosition = useMemo(() => new THREE.Vector3(), []);
  const worldQuaternion = useMemo(() => new THREE.Quaternion(), []);
  const rootQuaternion = useMemo(() => new THREE.Quaternion(), []);
  const localQuaternion = useMemo(() => new THREE.Quaternion(), []);
  const offsetQuaternion = useMemo(() => new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation)), [rotation]);

  useFrame(() => {
    if (!node || !socket.current || !root.current) return;
    node.getWorldPosition(worldPosition);
    localPosition.copy(worldPosition);
    root.current.worldToLocal(localPosition);
    socket.current.position.set(
      localPosition.x + offset[0],
      localPosition.y + offset[1],
      localPosition.z + offset[2],
    );
    node.getWorldQuaternion(worldQuaternion);
    root.current.getWorldQuaternion(rootQuaternion);
    localQuaternion.copy(rootQuaternion.invert()).multiply(worldQuaternion).multiply(offsetQuaternion);
    socket.current.quaternion.copy(localQuaternion);
  });

  if (!node) return null;

  return (
    <group ref={socket} name={`socket-${target}`} scale={scale}>
      {children}
    </group>
  );
}

function getBoneTargetNames(target: string) {
  const aliases: Record<string, string[]> = {
    Body: ["Body", "mixamorig:Spine2", "mixamorig:Spine1", "mixamorig:Spine", "mixamorig:Hips"],
    Head: ["Head", "mixamorig:Head"],
    ShoulderL: ["ShoulderL", "mixamorig:LeftShoulder", "mixamorig:LeftArm"],
    ShoulderR: ["ShoulderR", "mixamorig:RightShoulder", "mixamorig:RightArm"],
    LowerArmL: ["LowerArmL", "mixamorig:LeftForeArm", "mixamorig:LeftHand"],
    LowerArmR: ["LowerArmR", "mixamorig:RightForeArm", "mixamorig:RightHand"],
    LowerLegL: ["LowerLegL", "mixamorig:LeftLeg", "mixamorig:LeftUpLeg"],
    LowerLegR: ["LowerLegR", "mixamorig:RightLeg", "mixamorig:RightUpLeg"],
    FootL: ["FootL", "mixamorig:LeftFoot"],
    FootR: ["FootR", "mixamorig:RightFoot"],
  };
  return aliases[target] || [target];
}

function DataOrbit({ profile, spec }: { profile: BuilderProfile; spec: MechSpec }) {
  const orbit = useRef<THREE.Group>(null);
  const moduleCount = Math.max(4, Math.min(8, Math.round(profile.public_repos / 10)));
  const armorPlateCount = Math.max(2, Math.min(5, Math.round(spec.armor / 22)));

  useFrame(({ clock }) => {
    if (!orbit.current) return;
    orbit.current.rotation.y = clock.getElapsedTime() * 0.14;
  });

  return (
    <group ref={orbit} name="github-data-orbit">
      <mesh name="data-orbit-primary" position={[0, -1.03, 0.22]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.76, 0.01, 8, 80]} />
        <meshBasicMaterial color={spec.primary} transparent opacity={0.3} blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>
      <mesh name="data-orbit-secondary" position={[0, -0.78, 0.28]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.22, 0.008, 8, 64]} />
        <meshBasicMaterial color={spec.secondary} transparent opacity={0.22} blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>
      {Array.from({ length: moduleCount }).map((_, index) => {
        const angle = (index / moduleCount) * Math.PI * 2;
        const radius = 1.72 + (index % 3) * 0.08;
        const height = 0.02 + (index % 4) * 0.02;
        return (
          <ArmorBox
            key={`repo-orbit-${index}`}
            name={`repo-orbit-module-${index}`}
            size={[0.08, 0.045 + height, 0.05]}
            position={[Math.cos(angle) * radius, -0.96 + (index % 2) * 0.08, Math.sin(angle) * radius + 0.22]}
            rotation={[0.04, -angle, 0]}
            materialKind={index % 3 === 0 ? "primary" : "secondary"}
            spec={spec}
          />
        );
      })}
      {Array.from({ length: armorPlateCount }).map((_, index) => {
        const angle = (index / armorPlateCount) * Math.PI * 2 + 0.35;
        const radius = 1.32;
        return (
          <ArmorBox
            key={`armor-orbit-${index}`}
            name={`armor-orbit-chip-${index}`}
            size={[0.1, 0.04, 0.06]}
            position={[Math.cos(angle) * radius, -0.72 + (index % 2) * 0.06, Math.sin(angle) * radius + 0.25]}
            rotation={[0, -angle, 0.04]}
            materialKind={index % 2 === 0 ? "glass" : "primary"}
            spec={spec}
          />
        );
      })}
    </group>
  );
}

function RankChassisLoadout({
  root,
  scene,
  chassis,
  spec,
}: {
  root: RefObject<THREE.Group | null>;
  scene: THREE.Object3D;
  chassis: RankChassis;
  spec: MechSpec;
}) {
  if (chassis.kind === "guardian") {
    return (
      <group name="rank-guardian-armor-kit">
        <BoneSocket root={root} scene={scene} target="Body" offset={[0, -0.02, 0.42]} rotation={[0.04, 0, 0]} scale={[1.08, 1.08, 1.08]}>
          <ArmorBox name="guardian-chest-plastron" size={[0.58, 0.2, 0.11]} position={[0, -0.03, 0]} materialKind="rank" spec={spec} />
          <ArmorBox name="guardian-left-collar-guard" size={[0.26, 0.12, 0.1]} position={[-0.38, 0.08, -0.02]} rotation={[0, 0, -0.16]} materialKind="rank" spec={spec} />
          <ArmorBox name="guardian-right-collar-guard" size={[0.26, 0.12, 0.1]} position={[0.38, 0.08, -0.02]} rotation={[0, 0, 0.16]} materialKind="rank" spec={spec} />
          <ArmorBox name="guardian-left-rib-plate" size={[0.2, 0.16, 0.1]} position={[-0.32, -0.13, -0.01]} rotation={[0, 0, -0.12]} materialKind="primary" spec={spec} />
          <ArmorBox name="guardian-right-rib-plate" size={[0.2, 0.16, 0.1]} position={[0.32, -0.13, -0.01]} rotation={[0, 0, 0.12]} materialKind="secondary" spec={spec} />
          <ArmorBox name="guardian-reactor-gem" size={[0.24, 0.09, 0.08]} position={[0, -0.28, 0.02]} materialKind="glass" spec={spec} />
          <ArmorBox name="guardian-left-hip-guard" size={[0.18, 0.24, 0.11]} position={[-0.34, -0.56, -0.02]} rotation={[0, 0, -0.18]} materialKind="rank" spec={spec} />
          <ArmorBox name="guardian-right-hip-guard" size={[0.18, 0.24, 0.11]} position={[0.34, -0.56, -0.02]} rotation={[0, 0, 0.18]} materialKind="rank" spec={spec} />
        </BoneSocket>
        <BoneSocket root={root} scene={scene} target="Body" offset={[0, 0.18, -0.38]} rotation={[0.06, 0, 0]}>
          <ArmorBox name="guardian-back-spine" size={[0.18, 0.64, 0.12]} position={[0, -0.06, 0]} materialKind="deep" spec={spec} />
          <ArmorBox name="guardian-back-core" size={[0.22, 0.18, 0.13]} position={[0, 0.24, 0.03]} materialKind="glass" spec={spec} />
          <ArmorBox name="guardian-left-back-wing" size={[0.11, 0.86, 0.08]} position={[-0.54, 0.02, 0.06]} rotation={[0.08, 0, -0.3]} materialKind="primary" spec={spec} />
          <ArmorBox name="guardian-right-back-wing" size={[0.11, 0.86, 0.08]} position={[0.54, 0.02, 0.06]} rotation={[0.08, 0, 0.3]} materialKind="secondary" spec={spec} />
          <Cylinder name="guardian-left-shoulder-cannon" args={[0.035, 0.05, 0.52, 12]} position={[-0.62, 0.34, 0.08]} rotation={[0.12, 0, -0.08]} materialKind="rank" spec={spec} />
          <Cylinder name="guardian-right-shoulder-cannon" args={[0.035, 0.05, 0.52, 12]} position={[0.62, 0.34, 0.08]} rotation={[0.12, 0, 0.08]} materialKind="rank" spec={spec} />
        </BoneSocket>
        <BoneSocket root={root} scene={scene} target="ShoulderL" offset={[-0.22, 0.05, 0.18]} rotation={[0.04, 0.12, -0.16]} scale={[1.26, 1.26, 1.26]}>
          <ArmorBox name="guardian-left-pauldron-main" size={[0.56, 0.22, 0.2]} position={[0, 0, 0]} materialKind="rank" spec={spec} />
          <ArmorBox name="guardian-left-pauldron-flare" size={[0.34, 0.1, 0.14]} position={[-0.24, -0.16, 0.03]} rotation={[0, 0, -0.14]} materialKind="primary" spec={spec} />
          <ArmorBox name="guardian-left-pauldron-lens" size={[0.2, 0.06, 0.12]} position={[0.05, -0.16, 0.08]} materialKind="glass" spec={spec} />
        </BoneSocket>
        <BoneSocket root={root} scene={scene} target="ShoulderR" offset={[0.22, 0.05, 0.18]} rotation={[0.04, -0.12, 0.16]} scale={[1.26, 1.26, 1.26]}>
          <ArmorBox name="guardian-right-pauldron-main" size={[0.56, 0.22, 0.2]} position={[0, 0, 0]} materialKind="rank" spec={spec} />
          <ArmorBox name="guardian-right-pauldron-flare" size={[0.34, 0.1, 0.14]} position={[0.24, -0.16, 0.03]} rotation={[0, 0, 0.14]} materialKind="secondary" spec={spec} />
          <ArmorBox name="guardian-right-pauldron-lens" size={[0.2, 0.06, 0.12]} position={[-0.05, -0.16, 0.08]} materialKind="glass" spec={spec} />
        </BoneSocket>
        <BoneSocket root={root} scene={scene} target="LowerArmL" offset={[0.06, -0.05, 0.16]} rotation={[0, 0.16, -0.08]} scale={[0.86, 0.86, 0.86]}>
          <ArmorBox name="guardian-left-gauntlet-core" size={[0.22, 0.34, 0.14]} position={[0, 0, 0]} materialKind="rank" spec={spec} />
          <Plate name="guardian-left-forearm-shield" points={[[-0.2, 0.36], [0.2, 0.36], [0.34, 0], [0.2, -0.36], [-0.2, -0.36], [-0.34, 0]]} depth={0.05} position={[0.08, -0.02, 0.12]} materialKind="primary" spec={spec} />
        </BoneSocket>
        <BoneSocket root={root} scene={scene} target="LowerArmR" offset={[-0.06, -0.05, 0.16]} rotation={[0, -0.16, 0.08]} scale={[0.86, 0.86, 0.86]}>
          <ArmorBox name="guardian-right-gauntlet-core" size={[0.22, 0.34, 0.14]} position={[0, 0, 0]} materialKind="rank" spec={spec} />
          <Plate name="guardian-right-forearm-shield" points={[[-0.2, 0.36], [0.2, 0.36], [0.34, 0], [0.2, -0.36], [-0.2, -0.36], [-0.34, 0]]} depth={0.05} position={[-0.08, -0.02, 0.12]} materialKind="secondary" spec={spec} />
        </BoneSocket>
        <BoneSocket root={root} scene={scene} target="LowerLegL" offset={[0.02, -0.15, 0.15]} rotation={[0.08, 0, -0.06]}>
          <ArmorBox name="guardian-left-shin-greave" size={[0.18, 0.34, 0.1]} position={[0, 0, 0]} materialKind="rank" spec={spec} />
          <ArmorBox name="guardian-left-knee-lens" size={[0.1, 0.08, 0.08]} position={[0, 0.2, 0.04]} materialKind="glass" spec={spec} />
        </BoneSocket>
        <BoneSocket root={root} scene={scene} target="LowerLegR" offset={[-0.02, -0.15, 0.15]} rotation={[0.08, 0, 0.06]}>
          <ArmorBox name="guardian-right-shin-greave" size={[0.18, 0.34, 0.1]} position={[0, 0, 0]} materialKind="rank" spec={spec} />
          <ArmorBox name="guardian-right-knee-lens" size={[0.1, 0.08, 0.08]} position={[0, 0.2, 0.04]} materialKind="glass" spec={spec} />
        </BoneSocket>
        <BoneSocket root={root} scene={scene} target="Head" offset={[0, 0.25, 0.02]} rotation={[0, 0, 0]} scale={[0.88, 0.88, 0.88]}>
          <ArmorBox name="guardian-head-crown" size={[0.42, 0.09, 0.07]} position={[0, 0.02, 0]} materialKind="rank" spec={spec} />
          <Cylinder name="guardian-left-antenna" args={[0.014, 0.014, 0.3, 8]} position={[-0.19, 0.16, -0.01]} rotation={[0, 0, -0.12]} materialKind="glass" spec={spec} />
          <Cylinder name="guardian-right-antenna" args={[0.014, 0.014, 0.3, 8]} position={[0.19, 0.16, -0.01]} rotation={[0, 0, 0.12]} materialKind="glass" spec={spec} />
        </BoneSocket>
      </group>
    );
  }

  if (chassis.kind === "builder") {
    return (
      <group name="rank-builder-exo-kit">
        <BoneSocket root={root} scene={scene} target="Body" offset={[0, -0.04, 0.4]} rotation={[0.04, 0, 0]}>
          <ArmorBox name="builder-chest-binder" size={[0.46, 0.15, 0.09]} position={[0, -0.02, 0]} materialKind="primary" spec={spec} />
          <ArmorBox name="builder-left-collar-rail" size={[0.18, 0.08, 0.08]} position={[-0.31, 0.06, -0.01]} rotation={[0, 0, -0.12]} materialKind="primary" spec={spec} />
          <ArmorBox name="builder-right-collar-rail" size={[0.18, 0.08, 0.08]} position={[0.31, 0.06, -0.01]} rotation={[0, 0, 0.12]} materialKind="secondary" spec={spec} />
          <ArmorBox name="builder-reactor-slot" size={[0.24, 0.08, 0.08]} position={[0, -0.22, 0.02]} materialKind="glass" spec={spec} />
          <ArmorBox name="builder-utility-belt" size={[0.52, 0.08, 0.08]} position={[0, -0.46, -0.01]} materialKind="secondary" spec={spec} />
        </BoneSocket>
        <BoneSocket root={root} scene={scene} target="Body" offset={[0, 0.12, -0.34]} rotation={[0.06, 0, 0]}>
          <ArmorBox name="builder-backpack-frame" size={[0.44, 0.32, 0.12]} position={[0, 0, 0]} materialKind="deep" spec={spec} />
          <Cylinder name="builder-left-reactor-pod" args={[0.11, 0.11, 0.14, 16]} position={[-0.2, -0.02, 0.08]} rotation={[Math.PI / 2, 0, 0]} materialKind="primary" spec={spec} />
          <Cylinder name="builder-right-reactor-pod" args={[0.11, 0.11, 0.14, 16]} position={[0.2, -0.02, 0.08]} rotation={[Math.PI / 2, 0, 0]} materialKind="secondary" spec={spec} />
          <ArmorBox name="builder-left-stabilizer" size={[0.09, 0.48, 0.07]} position={[-0.44, 0.04, 0.04]} rotation={[0, 0, -0.24]} materialKind="primary" spec={spec} />
          <ArmorBox name="builder-right-stabilizer" size={[0.09, 0.48, 0.07]} position={[0.44, 0.04, 0.04]} rotation={[0, 0, 0.24]} materialKind="secondary" spec={spec} />
          <ArmorBox name="builder-top-service-rail" size={[0.5, 0.06, 0.08]} position={[0, 0.24, 0.06]} materialKind="glass" spec={spec} />
        </BoneSocket>
        <BoneSocket root={root} scene={scene} target="ShoulderL" offset={[-0.1, 0, 0.17]} rotation={[0.04, 0.08, -0.1]}>
          <ArmorBox name="builder-left-shoulder-cap" size={[0.32, 0.14, 0.12]} position={[0, 0, 0]} materialKind="primary" spec={spec} />
          <ArmorBox name="builder-left-shoulder-chip" size={[0.14, 0.06, 0.1]} position={[-0.12, -0.12, 0.04]} materialKind="glass" spec={spec} />
        </BoneSocket>
        <BoneSocket root={root} scene={scene} target="ShoulderR" offset={[0.1, 0, 0.17]} rotation={[0.04, -0.08, 0.1]}>
          <ArmorBox name="builder-right-shoulder-cap" size={[0.32, 0.14, 0.12]} position={[0, 0, 0]} materialKind="secondary" spec={spec} />
          <ArmorBox name="builder-right-shoulder-chip" size={[0.14, 0.06, 0.1]} position={[0.12, -0.12, 0.04]} materialKind="glass" spec={spec} />
        </BoneSocket>
        <BoneSocket root={root} scene={scene} target="LowerArmR" offset={[-0.05, -0.1, 0.18]} rotation={[0, -0.14, 0.05]} scale={[0.96, 0.96, 0.96]}>
          <ArmorBox name="builder-forearm-rail" size={[0.15, 0.44, 0.1]} position={[0, 0, 0]} materialKind="deep" spec={spec} />
          <ArmorBox name="builder-forearm-emitter" size={[0.11, 0.18, 0.08]} position={[0, -0.31, 0.03]} materialKind="glass" spec={spec} />
          <Cylinder name="builder-forearm-bit" args={[0.025, 0.035, 0.22, 10]} position={[0, -0.43, 0.03]} rotation={[0, 0, Math.PI / 2]} materialKind="primary" spec={spec} />
        </BoneSocket>
        <BoneSocket root={root} scene={scene} target="Head" offset={[0.18, 0.07, 0.14]} rotation={[0, 0, -0.12]}>
          <Cylinder name="builder-head-antenna" args={[0.012, 0.012, 0.26, 8]} position={[0, 0.1, 0]} materialKind="glass" spec={spec} />
          <Sphere name="builder-head-antenna-node" radius={0.04} position={[0, 0.25, 0]} scale={[1, 0.8, 1]} materialKind="glass" spec={spec} />
        </BoneSocket>
      </group>
    );
  }

  return (
    <group name="rank-scout-speed-kit">
      <BoneSocket root={root} scene={scene} target="Body" offset={[0, -0.05, 0.38]} rotation={[0.04, 0, 0]}>
        <ArmorBox name="scout-chest-sensor-band" size={[0.34, 0.1, 0.08]} position={[0, -0.02, 0]} materialKind="glass" spec={spec} />
        <ArmorBox name="scout-waist-pack" size={[0.36, 0.08, 0.07]} position={[0, -0.38, -0.02]} materialKind="secondary" spec={spec} />
      </BoneSocket>
      <BoneSocket root={root} scene={scene} target="Body" offset={[0, 0.16, -0.32]} rotation={[0.06, 0, 0]}>
        <ArmorBox name="scout-back-sensor-pack" size={[0.26, 0.22, 0.1]} position={[0, 0, 0]} materialKind="deep" spec={spec} />
        <ArmorBox name="scout-left-sprint-fin" size={[0.06, 0.46, 0.06]} position={[-0.34, 0.02, 0.04]} rotation={[0, 0, -0.32]} materialKind="primary" spec={spec} />
        <ArmorBox name="scout-right-sprint-fin" size={[0.06, 0.46, 0.06]} position={[0.34, 0.02, 0.04]} rotation={[0, 0, 0.32]} materialKind="secondary" spec={spec} />
      </BoneSocket>
      <BoneSocket root={root} scene={scene} target="LowerLegL" offset={[0.06, -0.12, 0.13]} rotation={[0.08, 0, -0.1]}>
        <ArmorBox name="scout-left-knee-pod" size={[0.1, 0.16, 0.08]} position={[0, 0.06, 0]} materialKind="primary" spec={spec} />
        <ArmorBox name="scout-left-calf-blade" size={[0.06, 0.32, 0.06]} position={[0.08, -0.1, -0.01]} rotation={[0, 0, -0.18]} materialKind="primary" spec={spec} />
      </BoneSocket>
      <BoneSocket root={root} scene={scene} target="LowerLegR" offset={[-0.06, -0.12, 0.13]} rotation={[0.08, 0, 0.1]}>
        <ArmorBox name="scout-right-knee-pod" size={[0.1, 0.16, 0.08]} position={[0, 0.06, 0]} materialKind="secondary" spec={spec} />
        <ArmorBox name="scout-right-calf-blade" size={[0.06, 0.32, 0.06]} position={[-0.08, -0.1, -0.01]} rotation={[0, 0, 0.18]} materialKind="secondary" spec={spec} />
      </BoneSocket>
      <BoneSocket root={root} scene={scene} target="ShoulderL" offset={[-0.08, -0.02, 0.15]} rotation={[0.04, 0.1, -0.1]}>
        <ArmorBox name="scout-left-shoulder-trim" size={[0.22, 0.08, 0.09]} position={[0, 0, 0]} materialKind="primary" spec={spec} />
      </BoneSocket>
      <BoneSocket root={root} scene={scene} target="ShoulderR" offset={[0.08, -0.02, 0.15]} rotation={[0.04, -0.1, 0.1]}>
        <ArmorBox name="scout-right-shoulder-trim" size={[0.22, 0.08, 0.09]} position={[0, 0, 0]} materialKind="secondary" spec={spec} />
      </BoneSocket>
      <BoneSocket root={root} scene={scene} target="Head" offset={[0.17, 0.05, 0.14]} rotation={[0, 0, -0.08]}>
        <Sphere name="scout-head-sensor" radius={0.065} position={[0, 0, 0]} scale={[1, 0.76, 1]} materialKind="glass" spec={spec} />
        <Cylinder name="scout-head-whip-antenna" args={[0.01, 0.01, 0.2, 8]} position={[0.04, 0.12, 0]} rotation={[0, 0, -0.22]} materialKind="glass" spec={spec} />
      </BoneSocket>
    </group>
  );
}

function AssetVariantLoadout({
  root,
  scene,
  variant,
  spec,
}: {
  root: RefObject<THREE.Group | null>;
  scene: THREE.Object3D;
  variant: MechVariant;
  spec: MechSpec;
}) {
  if (variant.family === "strider") {
    return (
      <group name="asset-strider-kit">
        <BoneSocket root={root} scene={scene} target="LowerLegL" offset={[0.08, -0.05, 0.06]} rotation={[0.12, 0, -0.28]}>
          <ArmorBox name="asset-left-strider-calf-fin" size={[0.07, 0.32, 0.06]} position={[0, 0, 0]} materialKind="primary" spec={spec} />
        </BoneSocket>
        <BoneSocket root={root} scene={scene} target="LowerLegR" offset={[-0.08, -0.05, 0.06]} rotation={[0.12, 0, 0.28]}>
          <ArmorBox name="asset-right-strider-calf-fin" size={[0.07, 0.32, 0.06]} position={[0, 0, 0]} materialKind="secondary" spec={spec} />
        </BoneSocket>
        <BoneSocket root={root} scene={scene} target="Body" offset={[0, 0.28, -0.24]}>
          <ArmorBox name="asset-strider-spine" size={[0.34, 0.05, 0.06]} position={[0, 0, 0]} materialKind="glass" spec={spec} />
        </BoneSocket>
      </group>
    );
  }

  if (variant.family === "automation") {
    return (
      <group name="asset-automation-kit">
        <BoneSocket root={root} scene={scene} target="ShoulderL" offset={[-0.08, -0.02, 0.16]}>
          <Sphere name="asset-left-sensor-pod" radius={0.09} position={[0, 0, 0]} scale={[1, 0.72, 1]} materialKind="glass" spec={spec} />
        </BoneSocket>
        <BoneSocket root={root} scene={scene} target="ShoulderR" offset={[0.08, -0.02, 0.16]}>
          <Sphere name="asset-right-sensor-pod" radius={0.09} position={[0, 0, 0]} scale={[1, 0.72, 1]} materialKind="glass" spec={spec} />
        </BoneSocket>
      </group>
    );
  }

  if (variant.family === "sentinel") {
    return (
      <group name="asset-sentinel-kit">
        <BoneSocket root={root} scene={scene} target="ShoulderL" offset={[-0.08, 0, 0.16]} rotation={[0.04, 0.12, -0.08]}>
          <ArmorBox name="asset-left-heavy-shoulder" size={[0.26, 0.14, 0.12]} position={[0, 0, 0]} materialKind="primary" spec={spec} />
        </BoneSocket>
        <BoneSocket root={root} scene={scene} target="ShoulderR" offset={[0.08, 0, 0.16]} rotation={[0.04, -0.12, 0.08]}>
          <ArmorBox name="asset-right-heavy-shoulder" size={[0.26, 0.14, 0.12]} position={[0, 0, 0]} materialKind="secondary" spec={spec} />
        </BoneSocket>
        <BoneSocket root={root} scene={scene} target="Head" offset={[0, -0.1, 0.2]}>
          <ArmorBox name="asset-sentinel-brow" size={[0.42, 0.05, 0.05]} position={[0, 0, 0]} materialKind="deep" spec={spec} />
        </BoneSocket>
      </group>
    );
  }

  if (variant.family === "walker") {
    return (
      <group name="asset-walker-kit">
        <BoneSocket root={root} scene={scene} target="Body" offset={[0.25, 0.04, -0.34]}>
          <Cylinder name="asset-left-turbine" args={[0.12, 0.12, 0.08, 20]} position={[0, 0, 0]} rotation={[Math.PI / 2, 0, 0]} materialKind="primary" spec={spec} />
          <Cylinder name="asset-left-turbine-core" args={[0.045, 0.045, 0.09, 14]} position={[0, 0, 0.07]} rotation={[Math.PI / 2, 0, 0]} materialKind="glass" spec={spec} />
        </BoneSocket>
        <BoneSocket root={root} scene={scene} target="Body" offset={[-0.25, 0.04, -0.34]}>
          <Cylinder name="asset-right-turbine" args={[0.12, 0.12, 0.08, 20]} position={[0, 0, 0]} rotation={[Math.PI / 2, 0, 0]} materialKind="secondary" spec={spec} />
          <Cylinder name="asset-right-turbine-core" args={[0.045, 0.045, 0.09, 14]} position={[0, 0, 0.07]} rotation={[Math.PI / 2, 0, 0]} materialKind="glass" spec={spec} />
        </BoneSocket>
      </group>
    );
  }

  if (variant.family === "guardian") {
    return (
      <group name="asset-guardian-kit">
        <BoneSocket root={root} scene={scene} target="LowerArmL" offset={[0.06, -0.04, 0.16]} rotation={[0, 0.18, -0.08]} scale={[0.72, 0.72, 0.72]}>
          <Plate name="asset-left-hex-shield" points={[[-0.22, 0.34], [0.22, 0.34], [0.38, 0], [0.22, -0.34], [-0.22, -0.34], [-0.38, 0]]} depth={0.06} materialKind="primary" spec={spec} />
        </BoneSocket>
        <BoneSocket root={root} scene={scene} target="LowerArmR" offset={[-0.06, -0.04, 0.16]} rotation={[0, -0.18, 0.08]} scale={[0.72, 0.72, 0.72]}>
          <Plate name="asset-right-hex-shield" points={[[-0.22, 0.34], [0.22, 0.34], [0.38, 0], [0.22, -0.34], [-0.22, -0.34], [-0.38, 0]]} depth={0.06} materialKind="secondary" spec={spec} />
        </BoneSocket>
      </group>
    );
  }

  if (variant.family === "pixel") {
    return (
      <group name="asset-pixel-kit">
        <BoneSocket root={root} scene={scene} target="Head" offset={[0, 0.06, 0.18]} scale={[0.58, 0.58, 0.58]}>
          {Array.from({ length: 4 }).map((_, index) => {
            const side = index % 2 === 0 ? -1 : 1;
            return (
              <ArmorBox
                key={index}
                name={`asset-pixel-cube-${index}`}
                size={[0.1, 0.1, 0.1]}
                position={[side * (0.16 + index * 0.018), 0.06 - index * 0.025, -index * 0.008]}
                materialKind={index % 2 ? "secondary" : "primary"}
                spec={spec}
              />
            );
          })}
        </BoneSocket>
      </group>
    );
  }

  return (
    <group name="asset-builder-kit">
      <BoneSocket root={root} scene={scene} target="Body" offset={[0.22, 0.24, -0.28]} rotation={[0.1, 0.12, -0.18]}>
        <ArmorBox name="asset-left-back-fin" size={[0.08, 0.34, 0.08]} position={[0, 0, 0]} materialKind="primary" spec={spec} />
      </BoneSocket>
      <BoneSocket root={root} scene={scene} target="Body" offset={[-0.22, 0.24, -0.28]} rotation={[0.1, -0.12, 0.18]}>
        <ArmorBox name="asset-right-back-fin" size={[0.08, 0.34, 0.08]} position={[0, 0, 0]} materialKind="secondary" spec={spec} />
      </BoneSocket>
    </group>
  );
}

function getAssetModelScale(family: MechVariant["family"], armor: number, chassis: RankChassis) {
  if (chassis.modelUrl === CODEX_FORGE_MODEL_URL) return chassis.bodyScale;
  const base = 0.54 + armor / 880;
  if (family === "sentinel" || family === "guardian") return base * chassis.bodyScale * 1.05;
  if (family === "strider") return base * chassis.bodyScale * 0.98;
  if (family === "pixel") return base * chassis.bodyScale * 1.02;
  return base * chassis.bodyScale;
}

function getRankChassis(profile: BuilderProfile, forceCodexForge = false): RankChassis {
  if (forceCodexForge) {
    return {
      kind: "builder",
      name: "Codex Forge Chassis",
      modelUrl: CODEX_FORGE_MODEL_URL,
      bodyScale: 1,
      baseY: -1.34,
      baseZ: 1.08,
      rotationY: 0,
      dark: "#121d29",
      metalness: 0.76,
      roughness: 0.24,
      accentBoost: 0.08,
    };
  }

  if (profile.rank === "S" || profile.rank === "A+") {
    return {
      kind: "guardian",
      name: "Guardian Armor Kit",
      modelUrl: ROBOT_MODEL_URL,
      bodyScale: 1.08,
      baseY: -1.12,
      baseZ: 1.18,
      rotationY: 0,
      dark: "#162334",
      metalness: 0.78,
      roughness: 0.24,
      accentBoost: 0.08,
    };
  }

  if (profile.rank === "A" || profile.rank === "B") {
    return {
      kind: "builder",
      name: "Builder Exo Kit",
      modelUrl: ROBOT_MODEL_URL,
      bodyScale: 1.02,
      baseY: -1.12,
      baseZ: 1.18,
      rotationY: 0,
      dark: "#1a2a3d",
      metalness: 0.7,
      roughness: 0.28,
      accentBoost: 0.04,
    };
  }

  return {
    kind: "scout",
    name: "Scout Speed Kit",
    modelUrl: ROBOT_MODEL_URL,
    bodyScale: 0.96,
    baseY: -1.12,
    baseZ: 1.18,
    rotationY: 0,
    dark: "#223044",
    metalness: 0.62,
    roughness: 0.34,
    accentBoost: 0.02,
  };
}

function chooseModelAnimation(frame: string, names: string[], chassisKind: RankChassis["kind"]) {
  if (chassisKind === "guardian") {
    return pickAnimation(names, ["ThumbsUp", "Idle", "Walking", "Wave", "Standing"]);
  }
  if (chassisKind === "scout") {
    return pickAnimation(names, ["Walking", "Running", "Idle", "Wave", "Standing"]);
  }

  const lowerFrame = frame.toLowerCase();
  const candidates = lowerFrame.includes("strider")
    ? ["walk", "idle", "run", "Walking", "Idle", "Running"]
    : lowerFrame.includes("automation")
      ? ["idle", "walk", "agree", "Wave", "Idle", "Standing"]
      : lowerFrame.includes("sentinel")
        ? ["idle", "walk", "Punch", "Standing", "Idle"]
        : lowerFrame.includes("guardian")
          ? ["idle", "walk", "ThumbsUp", "Standing", "Idle"]
          : lowerFrame.includes("pixel")
            ? ["idle", "walk", "Dance", "Jump", "Idle"]
            : ["Idle", "Standing", "Wave"];
  return pickAnimation(names, candidates);
}

function pickAnimation(names: string[], candidates: string[]) {
  for (const candidate of candidates) {
    const exact = names.find((name) => name === candidate);
    if (exact) return exact;
    const lower = names.find((name) => name.toLowerCase() === candidate.toLowerCase());
    if (lower) return lower;
  }
  return names[0] || "Idle";
}

function MechBayEnvironment({ spec, chassis }: { spec: MechSpec; chassis: RankChassis }) {
  const bayAccent = chassis.kind === "guardian" ? spec.secondary : spec.primary;
  return (
    <group name="mech-bay">
      <mesh receiveShadow name="rear-hangar-wall" position={[0, 0.58, -2.95]}>
        <boxGeometry args={[7.8, 3.8, 0.08]} />
        <meshStandardMaterial color="#071019" emissive="#0b2230" emissiveIntensity={0.14} metalness={0.24} roughness={0.76} />
      </mesh>
      <mesh receiveShadow name="rear-hangar-panel-left" position={[-1.82, 0.64, -2.88]}>
        <boxGeometry args={[1.18, 2.5, 0.06]} />
        <meshStandardMaterial color="#0a1420" emissive="#0c2430" emissiveIntensity={0.12} metalness={0.3} roughness={0.7} />
      </mesh>
      <mesh receiveShadow name="rear-hangar-panel-right" position={[1.82, 0.64, -2.88]}>
        <boxGeometry args={[1.18, 2.5, 0.06]} />
        <meshStandardMaterial color="#0a1420" emissive="#0c2430" emissiveIntensity={0.12} metalness={0.3} roughness={0.7} />
      </mesh>
      <mesh receiveShadow name="left-hangar-wing" position={[-4.02, 0.2, -1.05]} rotation={[0, 0.14, 0]}>
        <boxGeometry args={[0.08, 3.1, 4.2]} />
        <meshStandardMaterial color="#071019" emissive="#0b2230" emissiveIntensity={0.12} metalness={0.26} roughness={0.74} />
      </mesh>
      <mesh receiveShadow name="right-hangar-wing" position={[4.02, 0.2, -1.05]} rotation={[0, -0.14, 0]}>
        <boxGeometry args={[0.08, 3.1, 4.2]} />
        <meshStandardMaterial color="#071019" emissive="#0b2230" emissiveIntensity={0.12} metalness={0.26} roughness={0.74} />
      </mesh>
      <mesh name="hangar-floor" rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.39, 0.1]} receiveShadow>
        <planeGeometry args={[7.5, 5.7, 1, 1]} />
        <meshStandardMaterial color="#071019" metalness={0.38} roughness={0.74} transparent opacity={0.82} />
      </mesh>
      <mesh name="service-lift" position={[0, -1.43, 0.7]} castShadow receiveShadow>
        <boxGeometry args={[2.28, 0.18, 2.36]} />
        <meshStandardMaterial color="#0b1624" emissive="#0a1f2e" emissiveIntensity={0.22} metalness={0.62} roughness={0.42} />
      </mesh>
      <mesh name="lift-core-glow" position={[0, -1.24, 1.82]}>
        <sphereGeometry args={[0.09, 16, 10]} />
        <meshBasicMaterial color={bayAccent} transparent opacity={0.55} blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>
    </group>
  );
}

function ArmorBox({
  name,
  size,
  position,
  rotation = [0, 0, 0],
  materialKind,
  spec,
}: {
  name: string;
  size: VectorTuple;
  position: VectorTuple;
  rotation?: VectorTuple;
  materialKind: MaterialKind;
  spec: MechSpec;
}) {
  return (
    <RoundedBox name={name} args={size} radius={Math.min(size[0], size[1], size[2]) * 0.18} smoothness={4} position={position} rotation={rotation} castShadow receiveShadow>
      <MechMaterial kind={materialKind} spec={spec} />
      {materialKind !== "glow" && materialKind !== "glass" ? <Edges color="#9ebcff" transparent opacity={0.18} /> : null}
    </RoundedBox>
  );
}

function Plate({
  name,
  points,
  depth,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  materialKind,
  spec,
}: {
  name: string;
  points: PointTuple[];
  depth: number;
  position?: VectorTuple;
  rotation?: VectorTuple;
  materialKind: MaterialKind;
  spec: MechSpec;
}) {
  const geometry = useMemo(() => {
    const shape = new THREE.Shape();
    points.forEach(([x, y], index) => {
      if (index === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    });
    shape.closePath();
    const nextGeometry = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelSize: 0.035,
      bevelThickness: 0.035,
      bevelSegments: 1,
    });
    nextGeometry.center();
    return nextGeometry;
  }, [points, depth]);

  return (
    <mesh name={name} geometry={geometry} position={position} rotation={rotation} castShadow receiveShadow>
      <MechMaterial kind={materialKind} spec={spec} />
      <Edges color="#9ebcff" transparent opacity={0.22} />
    </mesh>
  );
}

function Cylinder({
  name,
  args,
  position,
  rotation = [0, 0, 0],
  materialKind,
  spec,
}: {
  name: string;
  args: [number, number, number, number];
  position: VectorTuple;
  rotation?: VectorTuple;
  materialKind: MaterialKind;
  spec: MechSpec;
}) {
  return (
    <mesh name={name} position={position} rotation={rotation} castShadow receiveShadow>
      <cylinderGeometry args={args} />
      <MechMaterial kind={materialKind} spec={spec} />
      {materialKind !== "glow" && materialKind !== "glass" ? <Edges color="#9ebcff" transparent opacity={0.14} /> : null}
    </mesh>
  );
}

function Sphere({
  name,
  radius,
  position,
  scale = [1, 1, 1],
  materialKind,
  spec,
}: {
  name: string;
  radius: number;
  position: VectorTuple;
  scale?: VectorTuple;
  materialKind: MaterialKind;
  spec: MechSpec;
}) {
  return (
    <mesh name={name} position={position} scale={scale} castShadow receiveShadow>
      <sphereGeometry args={[radius, 24, 16]} />
      <MechMaterial kind={materialKind} spec={spec} />
    </mesh>
  );
}

function Cable({ name, points, color, radius }: { name: string; points: VectorTuple[]; color: string; radius: number }) {
  const geometry = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point)));
    return new THREE.TubeGeometry(curve, 36, radius, 8, false);
  }, [points, radius]);

  return (
    <mesh name={name} geometry={geometry} castShadow>
      <meshBasicMaterial color={color} transparent opacity={0.7} blending={THREE.AdditiveBlending} depthWrite={false} />
    </mesh>
  );
}

type MaterialKind = "armor" | "deep" | "primary" | "secondary" | "dark" | "glass" | "glow" | "rank";

function MechMaterial({ kind, spec }: { kind: MaterialKind; spec: MechSpec }) {
  if (kind === "primary") {
    return <meshPhysicalMaterial color={spec.primary} emissive={spec.primary} emissiveIntensity={0.18} metalness={0.62} roughness={0.28} clearcoat={0.35} clearcoatRoughness={0.22} />;
  }
  if (kind === "secondary") {
    return <meshPhysicalMaterial color={spec.secondary} emissive={spec.secondary} emissiveIntensity={0.16} metalness={0.6} roughness={0.3} clearcoat={0.32} clearcoatRoughness={0.24} />;
  }
  if (kind === "rank") {
    return <meshPhysicalMaterial color="#f1b85b" emissive="#ffd166" emissiveIntensity={0.18} metalness={0.7} roughness={0.24} clearcoat={0.42} clearcoatRoughness={0.18} />;
  }
  if (kind === "deep") {
    return <meshStandardMaterial color="#071019" metalness={0.82} roughness={0.25} />;
  }
  if (kind === "dark") {
    return <meshStandardMaterial color="#02060a" metalness={0.52} roughness={0.38} />;
  }
  if (kind === "glass") {
    return <meshPhysicalMaterial color="#cffff0" emissive={spec.accent} emissiveIntensity={1.6} transparent opacity={0.88} metalness={0.08} roughness={0.08} transmission={0.1} clearcoat={0.9} />;
  }
  if (kind === "glow") {
    return <meshBasicMaterial color={spec.accent} transparent opacity={0.76} blending={THREE.AdditiveBlending} depthWrite={false} />;
  }
  return <meshPhysicalMaterial color="#122136" metalness={0.72} roughness={0.28} clearcoat={0.24} clearcoatRoughness={0.28} />;
}

function buildMechVariant(profile: BuilderProfile, spec: MechSpec): MechVariant {
  const frame = spec.frame.toLowerCase();
  const seed = Number.parseInt(profile.city_seed.slice(0, 4), 16) || 1;
  const armorBias = (spec.armor - 50) / 180;
  const moduleBias = (spec.modules - 50) / 240;

  if (frame.includes("frontend")) {
    return {
      family: "strider",
      torsoX: 0.9,
      torsoY: 1.04,
      shoulderSpread: 1.78,
      shoulderDrop: 0.08,
      shoulderTilt: 0.56,
      headX: 0.86,
      headY: 0.9,
      visorX: 1.05,
      cannonLength: 1.12,
      antennaLift: 0.12 + (seed % 3) * 0.03,
    };
  }
  if (frame.includes("automation")) {
    return {
      family: "automation",
      torsoX: 1.04,
      torsoY: 0.98,
      shoulderSpread: 1.55,
      shoulderDrop: 0,
      shoulderTilt: 0.28,
      headX: 1.02,
      headY: 0.88,
      visorX: 0.82,
      cannonLength: 0.82,
      antennaLift: 0.3,
    };
  }
  if (frame.includes("iron")) {
    return {
      family: "sentinel",
      torsoX: 1.16 + armorBias,
      torsoY: 1.08,
      shoulderSpread: 1.68,
      shoulderDrop: 0.03,
      shoulderTilt: 0.22,
      headX: 1.05,
      headY: 1,
      visorX: 0.7,
      cannonLength: 0.76,
      antennaLift: 0.05,
    };
  }
  if (frame.includes("goroutine")) {
    return {
      family: "walker",
      torsoX: 1.02,
      torsoY: 0.94,
      shoulderSpread: 1.62,
      shoulderDrop: -0.02,
      shoulderTilt: 0.42,
      headX: 0.92,
      headY: 0.92,
      visorX: 0.88,
      cannonLength: 0.92,
      antennaLift: 0.2,
    };
  }
  if (frame.includes("on-chain")) {
    return {
      family: "guardian",
      torsoX: 1.08,
      torsoY: 1.05,
      shoulderSpread: 1.7,
      shoulderDrop: 0.04,
      shoulderTilt: 0.32,
      headX: 0.96,
      headY: 0.96,
      visorX: 0.78,
      cannonLength: 0.86,
      antennaLift: 0.16,
    };
  }
  if (frame.includes("pixel")) {
    return {
      family: "pixel",
      torsoX: 1 + moduleBias,
      torsoY: 0.96,
      shoulderSpread: 1.58,
      shoulderDrop: 0.04,
      shoulderTilt: 0.12,
      headX: 1.08,
      headY: 0.84,
      visorX: 0.92,
      cannonLength: 0.8,
      antennaLift: 0.08,
    };
  }
  return {
    family: "builder",
    torsoX: 1,
    torsoY: 1,
    shoulderSpread: 1.6,
    shoulderDrop: 0.02,
    shoulderTilt: 0.34,
    headX: 0.96,
    headY: 0.94,
    visorX: 0.86,
    cannonLength: 0.9,
    antennaLift: 0.14,
  };
}

function fractionalNoise(seed: number) {
  const value = Math.sin(seed * 12.9898) * 43758.5453;
  return value - Math.floor(value);
}

useGLTF.preload(ROBOT_MODEL_URL);
useGLTF.preload(CODEX_FORGE_MODEL_URL);

function isCodexForgePreview() {
  if (typeof window === "undefined") return false;
  return new URLSearchParams(window.location.search).get("model") === "codex";
}
