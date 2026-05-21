import {
  Download,
  Github,
  Lock,
  RefreshCw,
  Search,
  Share2,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Trophy,
} from "lucide-react";
import { FormEvent, ReactNode, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { getLeaderboard, getProfile, recordRender } from "./api";
import { ThreeMechScene as R3FMechScene } from "./MechScene";
import type { BuilderProfile, LeaderboardEntry } from "./types";

const DEFAULT_USER = "octocat";

function getInitialUsername() {
  if (typeof window === "undefined") return DEFAULT_USER;
  return new URLSearchParams(window.location.search).get("user")?.trim().replace(/^@/, "") || DEFAULT_USER;
}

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

export function App() {
  const [initialUsername] = useState(getInitialUsername);
  const [username, setUsername] = useState(initialUsername);
  const [profile, setProfile] = useState<BuilderProfile | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function loadProfile(nextUsername = username) {
    const clean = nextUsername.trim().replace(/^@/, "");
    if (!clean) return;
    setLoading(true);
    setError("");
    try {
      const data = await getProfile(clean);
      setProfile(data);
      setUsername(data.username);
      await recordRender(data.username, "builder-mech");
      setLeaderboard(await getLeaderboard());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load profile");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadProfile(initialUsername);
    getLeaderboard().then(setLeaderboard).catch(() => undefined);
  }, []);

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    loadProfile();
  }

  return (
    <main className="app-shell">
      <section className="workbench">
        <div className="control-bar">
          <div className="brand">
            <Github size={18} />
            <div>
              <span>Builder Mech</span>
              <small>GitHub-powered mech identity</small>
            </div>
          </div>
          <form className="search-form" onSubmit={onSubmit}>
            <Search size={16} />
            <input
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              aria-label="GitHub username"
              placeholder="GitHub username"
            />
            <button type="submit" disabled={loading}>
              {loading ? <RefreshCw size={16} className="spin" /> : <Sparkles size={16} />}
              <span>Generate</span>
            </button>
          </form>
        </div>

        {error ? <div className="error-line">{error}</div> : null}

        {profile ? (
          <>
            <FeatureStrip profile={profile} />
            <div className="experience-grid">
              <BuilderCard profile={profile} />
              <MechPanel profile={profile} />
              <Leaderboard entries={leaderboard} activeUsername={profile.username} onSelect={loadProfile} />
            </div>
          </>
        ) : (
          <div className="empty-state">Loading builder profile...</div>
        )}
      </section>
    </main>
  );
}

function FeatureStrip({ profile }: { profile: BuilderProfile }) {
  const spec = useMemo(() => buildMechSpec(profile), [profile]);
  return (
    <section className="feature-strip">
      <div className="feature-copy">
        <div className="eyebrow">Prototype Preview</div>
        <h2>Generate a GitHub-powered mech card. Rank it, export it, and prepare it for profile claiming.</h2>
      </div>
      <div className="flow-grid">
        <FlowStep icon={<Sparkles size={16} />} label="Generate" value={`@${profile.username}`} state="Ready" />
        <FlowStep icon={<Shield size={16} />} label="Frame" value={spec.frame} state="Active" />
        <FlowStep icon={<Download size={16} />} label="Export" value="PNG card" state="Ready" />
        <FlowStep icon={<SlidersHorizontal size={16} />} label="Customize" value="Color and parts" state="Next" muted />
        <FlowStep icon={<Lock size={16} />} label="Claim" value="Public profile" state="Next" muted />
      </div>
    </section>
  );
}

function FlowStep({
  icon,
  label,
  value,
  state,
  muted = false,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  state: string;
  muted?: boolean;
}) {
  return (
    <div className={`flow-step ${muted ? "is-muted" : ""}`}>
      <span className="flow-icon">{icon}</span>
      <div>
        <small>{label}</small>
        <strong>{value}</strong>
      </div>
      <em>{state}</em>
    </div>
  );
}

function BuilderCard({ profile }: { profile: BuilderProfile }) {
  const language = profile.languages[0];
  const spec = useMemo(() => buildMechSpec(profile), [profile]);
  return (
    <section className="builder-card">
      <div className="section-caption">
        <div>
          <div className="eyebrow">Pilot Console</div>
          <h2>Identity and build stats</h2>
        </div>
        <div className="source-pill">{profile.source === "mock" ? "Mock Data" : "Live Data"}</div>
      </div>

      <div className="identity-row">
        <img src={profile.avatar_url} alt="" className="avatar" />
        <div className="identity-copy">
          <h1>{profile.display_name}</h1>
          <a href={profile.html_url} target="_blank" rel="noreferrer">
            @{profile.username}
          </a>
          <small>{spec.generation} / {spec.core}</small>
        </div>
        <div className="rank-badge">{profile.rank}</div>
      </div>

      <div className="power-card">
        <span>Total Power</span>
        <strong>{profile.score.toLocaleString()}</strong>
        <small>{profile.total_contributions.toLocaleString()} contributions mapped into mech armor</small>
      </div>

      <div className="stat-stack">
        <StatBar label="Armor" value={`${spec.armor}%`} percent={spec.armor} note="Contributions" color={spec.primary} />
        <StatBar label="Reactor" value={`${spec.reactor}%`} percent={spec.reactor} note="Longest streak" color={spec.accent} />
        <StatBar label="Modules" value={`${spec.modules}%`} percent={spec.modules} note="Public repositories" color={spec.secondary} />
        <StatBar label="Signal" value={`${spec.signal}%`} percent={spec.signal} note="Stars and followers" color="#8aa4ff" />
      </div>

      <div className="loadout-card">
        <div className="loadout-row">
          <span>Armor Kit</span>
          <strong>{chassisNameForRank(profile.rank)}</strong>
        </div>
        <div className="loadout-row">
          <span>Frame</span>
          <strong>{spec.frame}</strong>
        </div>
        <div className="loadout-row">
          <span>Weapon</span>
          <strong>{spec.weapon}</strong>
        </div>
        <div className="loadout-row">
          <span>Seed</span>
          <strong>{profile.city_seed}</strong>
        </div>
      </div>

      <div className="language-strip">
        {profile.languages.map((item) => (
          <div key={item.name} className="language-item">
            <div className="language-head">
              <span className="swatch" style={{ background: item.color }} />
              <strong>{item.name}</strong>
              <em>{Math.round(item.share * 100)}%</em>
            </div>
            <div className="bar-track">
              <i style={{ width: `${Math.max(8, Math.round(item.share * 100))}%`, background: item.color }} />
            </div>
          </div>
        ))}
      </div>

      <div className="card-footer">
        <span style={{ background: language?.color || "#24d18f" }} />
        <p>{spec.frame} built from current GitHub activity signals</p>
      </div>
    </section>
  );
}

function StatBar({
  label,
  value,
  percent,
  note,
  color,
}: {
  label: string;
  value: string;
  percent: number;
  note: string;
  color: string;
}) {
  return (
    <div className="stat-bar">
      <div className="stat-bar-head">
        <span>{label}</span>
        <strong>{value}</strong>
      </div>
      <div className="bar-track">
        <i style={{ width: `${percent}%`, background: color }} />
      </div>
      <small>{note}</small>
    </div>
  );
}

function MechPanel({ profile }: { profile: BuilderProfile }) {
  const spec = useMemo(() => buildMechSpec(profile), [profile]);
  return (
    <section className="mech-panel">
      <div className="panel-head">
        <div>
          <div className="eyebrow">Main Output</div>
          <h2>@{profile.username}'s Builder Mech</h2>
        </div>
        <div className="panel-actions">
          <button type="button" className="ghost-button" disabled>
            <Share2 size={16} />
            <span>Share</span>
          </button>
          <button type="button" className="icon-button" onClick={() => exportMechOutput(profile.username)}>
            <Download size={16} />
            <span>PNG</span>
          </button>
        </div>
      </div>
      <div className="legend-row">
        <span><i className="legend-block rank" /> Rank = armor kit</span>
        <span><i className="legend-block tall" /> Armor = contributions</span>
        <span><i className="legend-block low" /> Reactor = streak</span>
        <span><i className="legend-block dark" /> Signal = stars + followers</span>
      </div>
      <R3FMechScene profile={profile} spec={spec} />
    </section>
  );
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

function scalePoints(points: Array<[number, number]>, sx: number, sy: number): Array<[number, number]> {
  return points.map(([x, y]) => [x * sx, y * sy]);
}

function ThreeMechScene({ profile, spec }: { profile: BuilderProfile; spec: MechSpec }) {
  const stageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#05080d");
    scene.fog = new THREE.Fog("#05080d", 8.6, 15);

    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
    camera.position.set(0.42, 1.24, 7.85);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true,
    });
    renderer.domElement.id = "mech-canvas";
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    stage.appendChild(renderer.domElement);

    const primary = new THREE.Color(spec.primary);
    const secondary = new THREE.Color(spec.secondary);
    const accent = new THREE.Color(spec.accent);
    const variant = buildMechVariant(profile, spec);
    const armorPlateCount = Math.max(2, Math.min(6, Math.round(spec.armor / 18)));
    const armor = new THREE.MeshStandardMaterial({
      color: "#122136",
      metalness: 0.68,
      roughness: 0.29,
    });
    const armorDeep = new THREE.MeshStandardMaterial({
      color: "#071019",
      metalness: 0.8,
      roughness: 0.24,
    });
    const primaryPlate = new THREE.MeshStandardMaterial({
      color: primary,
      emissive: primary,
      emissiveIntensity: 0.13,
      metalness: 0.58,
      roughness: 0.34,
    });
    const secondaryPlate = new THREE.MeshStandardMaterial({
      color: secondary,
      emissive: secondary,
      emissiveIntensity: 0.12,
      metalness: 0.58,
      roughness: 0.36,
    });
    const glow = new THREE.MeshStandardMaterial({
      color: accent,
      emissive: accent,
      emissiveIntensity: 1.25,
      metalness: 0.05,
      roughness: 0.2,
    });
    const glass = new THREE.MeshStandardMaterial({
      color: "#cffff0",
      emissive: accent,
      emissiveIntensity: 1.7,
      transparent: true,
      opacity: 0.9,
      metalness: 0.1,
      roughness: 0.12,
    });
    const darkLine = new THREE.MeshStandardMaterial({
      color: "#02060a",
      metalness: 0.5,
      roughness: 0.38,
    });
    const edgeLine = new THREE.LineBasicMaterial({
      color: "#9ebcff",
      transparent: true,
      opacity: 0.24,
    });
    const hangarPanel = new THREE.MeshStandardMaterial({
      color: "#071019",
      emissive: "#0b2230",
      emissiveIntensity: 0.18,
      metalness: 0.28,
      roughness: 0.72,
    });
    const neonRail = new THREE.MeshBasicMaterial({
      color: accent,
      transparent: true,
      opacity: 0.68,
    });
    const energyHalo = new THREE.MeshBasicMaterial({
      color: accent,
      transparent: true,
      opacity: 0.18,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const scanBeamMaterial = new THREE.MeshBasicMaterial({
      color: accent,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const pedestalMaterial = new THREE.MeshStandardMaterial({
      color: "#0b1624",
      emissive: "#0a1f2e",
      emissiveIntensity: 0.28,
      metalness: 0.66,
      roughness: 0.38,
    });

    const rig = new THREE.Group();
    rig.name = "github-data-mech";
    rig.scale.setScalar(0.93);
    scene.add(rig);

    const addBox = (
      name: string,
      size: [number, number, number],
      position: [number, number, number],
      material: THREE.Material,
      rotation: [number, number, number] = [0, 0, 0],
    ) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(size[0], size[1], size[2]), material);
      mesh.name = name;
      mesh.position.set(...position);
      mesh.rotation.set(...rotation);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      rig.add(mesh);
      return mesh;
    };

    const addCylinder = (
      name: string,
      radiusTop: number,
      radiusBottom: number,
      height: number,
      segments: number,
      position: [number, number, number],
      material: THREE.Material,
      rotation: [number, number, number] = [0, 0, 0],
    ) => {
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments), material);
      mesh.name = name;
      mesh.position.set(...position);
      mesh.rotation.set(...rotation);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      rig.add(mesh);
      return mesh;
    };

    const addSphere = (
      name: string,
      radius: number,
      position: [number, number, number],
      material: THREE.Material,
      scale: [number, number, number] = [1, 1, 1],
    ) => {
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 20, 12), material);
      mesh.name = name;
      mesh.position.set(...position);
      mesh.scale.set(...scale);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      rig.add(mesh);
      return mesh;
    };

    const addCable = (
      name: string,
      points: Array<[number, number, number]>,
      material: THREE.Material,
      radius = 0.018,
    ) => {
      const curve = new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point)));
      const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 32, radius, 8, false), material);
      mesh.name = name;
      mesh.castShadow = true;
      rig.add(mesh);
      return mesh;
    };

    const addPlate = (
      name: string,
      points: Array<[number, number]>,
      depth: number,
      position: [number, number, number],
      material: THREE.Material,
      rotation: [number, number, number] = [0, 0, 0],
    ) => {
      const shape = new THREE.Shape();
      points.forEach(([x, y], index) => {
        if (index === 0) {
          shape.moveTo(x, y);
        } else {
          shape.lineTo(x, y);
        }
      });
      shape.closePath();

      const geometry = new THREE.ExtrudeGeometry(shape, {
        depth,
        bevelEnabled: true,
        bevelSize: 0.035,
        bevelThickness: 0.035,
        bevelSegments: 1,
      });
      geometry.center();

      const mesh = new THREE.Mesh(geometry, material);
      mesh.name = name;
      mesh.position.set(...position);
      mesh.rotation.set(...rotation);
      mesh.castShadow = true;
      mesh.receiveShadow = true;

      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geometry), edgeLine.clone());
      edges.name = `${name}-edges`;
      mesh.add(edges);

      rig.add(mesh);
      return mesh;
    };

    const addWorldBox = (
      name: string,
      size: [number, number, number],
      position: [number, number, number],
      material: THREE.Material,
      rotation: [number, number, number] = [0, 0, 0],
    ) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(size[0], size[1], size[2]), material);
      mesh.name = name;
      mesh.position.set(...position);
      mesh.rotation.set(...rotation);
      mesh.receiveShadow = true;
      scene.add(mesh);
      return mesh;
    };

    addPlate(
      "torso-back-armor",
      scalePoints([[-0.94, 1.02], [0.94, 1.02], [1.6, 0.3], [1.24, -1.04], [0.54, -1.5], [-0.54, -1.5], [-1.24, -1.04], [-1.6, 0.3]], variant.torsoX, variant.torsoY),
      0.88,
      [0, 0.03, 0.02],
      armor,
    );
    addPlate(
      "torso-main-plate",
      scalePoints([[-0.72, 0.78], [0.72, 0.78], [1.1, 0.22], [0.82, -0.8], [0.36, -1.08], [-0.36, -1.08], [-0.82, -0.8], [-1.1, 0.22]], variant.torsoX * 0.96, variant.torsoY),
      0.22,
      [-0.17, 0.03, 0.56],
      primaryPlate,
      [0, 0.04, 0],
    );
    addPlate(
      "torso-secondary-plate",
      scalePoints([[-0.72, 0.78], [0.72, 0.78], [1.1, 0.22], [0.82, -0.8], [0.36, -1.08], [-0.36, -1.08], [-0.82, -0.8], [-1.1, 0.22]], variant.torsoX * 0.96, variant.torsoY),
      0.22,
      [0.22, 0.03, 0.59],
      secondaryPlate,
      [0, -0.04, 0],
    );
    addPlate(
      "reactor-housing",
      [[-0.56, 0.24], [0.56, 0.24], [0.74, -0.08], [0.46, -0.5], [-0.46, -0.5], [-0.74, -0.08]],
      0.18,
      [0, 0.11, 0.86],
      armorDeep,
    );
    addBox("torso-center-slit", [1.28, 0.16, 0.13], [0, 0.82, 0.74], darkLine);
    addBox("lower-reactor-rail", [0.7, 0.1, 0.16], [0, -0.88, 0.78], glass);
    addBox("left-chest-vent", [0.42, 0.08, 0.08], [-0.54, 0.54, 0.82], darkLine, [0, 0, 0.06]);
    addBox("right-chest-vent", [0.42, 0.08, 0.08], [0.54, 0.54, 0.82], darkLine, [0, 0, -0.06]);
    addBox("left-chest-light", [0.24, 0.07, 0.06], [-0.68, 0.34, 0.86], scanBeamMaterial);
    addBox("right-chest-light", [0.24, 0.07, 0.06], [0.68, 0.34, 0.86], scanBeamMaterial);
    addBox("abdomen-slat-top", [0.72, 0.055, 0.08], [0, -0.56, 0.86], darkLine);
    addBox("abdomen-slat-mid", [0.62, 0.05, 0.08], [0, -0.68, 0.86], darkLine);
    addBox("abdomen-slat-low", [0.46, 0.045, 0.08], [0, -0.79, 0.86], darkLine);

    const core = new THREE.Mesh(new THREE.SphereGeometry(0.33 + spec.activity / 420, 32, 20), glow);
    core.name = "activity-core";
    core.position.set(0, 0.09, 0.83);
    core.castShadow = true;
    rig.add(core);

    const coreGlow = new THREE.Mesh(new THREE.SphereGeometry(0.72 + spec.reactor / 420, 32, 16), energyHalo);
    coreGlow.name = "reactor-glow-shell";
    coreGlow.position.copy(core.position);
    rig.add(coreGlow);

    const coreRing = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.028, 10, 72), glass);
    coreRing.name = "core-ring";
    coreRing.position.copy(core.position);
    coreRing.rotation.x = Math.PI / 2;
    rig.add(coreRing);

    const coreVerticalRing = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.018, 8, 72), neonRail);
    coreVerticalRing.name = "core-vertical-ring";
    coreVerticalRing.position.copy(core.position);
    coreVerticalRing.rotation.y = Math.PI / 2;
    rig.add(coreVerticalRing);

    const coreDataRing = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.012, 8, 96), new THREE.MeshBasicMaterial({
      color: secondary,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    coreDataRing.name = "core-data-ring";
    coreDataRing.position.copy(core.position);
    coreDataRing.rotation.x = Math.PI / 2.35;
    rig.add(coreDataRing);

    addCylinder("neck", 0.34, 0.44, 0.36, 8, [0, 1.18, 0.02], armorDeep);
    addPlate(
      "helmet-shell",
      scalePoints([[-0.7, 0.26], [-0.42, 0.58], [0.42, 0.58], [0.7, 0.26], [0.56, -0.34], [0.24, -0.56], [-0.24, -0.56], [-0.56, -0.34]], variant.headX, variant.headY),
      0.82,
      [0, 1.67, 0.08],
      armor,
    );
    addPlate(
      "helmet-faceplate",
      scalePoints([[-0.52, 0.12], [0.52, 0.12], [0.46, -0.18], [0.22, -0.34], [-0.22, -0.34], [-0.46, -0.18]], variant.headX, variant.headY),
      0.12,
      [0, 1.6, 0.57],
      armorDeep,
    );
    addBox("visor", [variant.visorX, 0.11, 0.08], [0, 1.6, 0.66], glass);
    addBox("visor-glow", [variant.visorX + 0.22, 0.2, 0.04], [0, 1.6, 0.72], scanBeamMaterial);
    addBox("left-eye-hotspot", [0.22, 0.05, 0.05], [-0.26, 1.62, 0.76], glass);
    addBox("right-eye-hotspot", [0.22, 0.05, 0.05], [0.26, 1.62, 0.76], glass);
    addBox("left-cheek-plate", [0.22, 0.1, 0.08], [-0.42, 1.38, 0.62], primaryPlate, [0, 0, -0.16]);
    addBox("right-cheek-plate", [0.22, 0.1, 0.08], [0.42, 1.38, 0.62], secondaryPlate, [0, 0, 0.16]);
    addBox("chin-light", [0.42, 0.08, 0.08], [0, 1.24, 0.62], glass);
    addPlate("helmet-crown", [[-0.34, 0.18], [0.34, 0.18], [0.22, -0.18], [-0.22, -0.18]], 0.58, [0, 2.12, 0.03], primaryPlate);
    addPlate("left-antenna", [[-0.22, 0.08], [0.2, 0.08], [0.12, -0.1], [-0.14, -0.22]], 0.42, [-0.62, 2.0 + variant.antennaLift, 0.08], primaryPlate, [0, 0, -0.42]);
    addPlate("right-antenna", [[-0.2, 0.08], [0.22, 0.08], [0.14, -0.22], [-0.12, -0.1]], 0.42, [0.62, 2.0 + variant.antennaLift, 0.08], secondaryPlate, [0, 0, 0.42]);

    addPlate(
      "left-shoulder-shell",
      [[-0.72, 0.3], [0.52, 0.42], [0.82, -0.12], [0.2, -0.58], [-0.72, -0.36]],
      0.72,
      [-variant.shoulderSpread, 0.56 - variant.shoulderDrop, 0.02],
      armor,
      [0, 0.16, -variant.shoulderTilt],
    );
    addPlate(
      "right-shoulder-shell",
      [[-0.52, 0.42], [0.72, 0.3], [0.72, -0.36], [-0.2, -0.58], [-0.82, -0.12]],
      0.72,
      [variant.shoulderSpread, 0.56 - variant.shoulderDrop, 0.02],
      armor,
      [0, -0.16, variant.shoulderTilt],
    );
    addPlate("left-shoulder-color", [[-0.56, 0.18], [0.38, 0.22], [0.48, -0.22], [-0.46, -0.3]], 0.2, [-(variant.shoulderSpread + 0.48), 0.18 - variant.shoulderDrop, 0.5], primaryPlate, [0, 0.12, -0.26]);
    addPlate("right-shoulder-color", [[-0.38, 0.22], [0.56, 0.18], [0.46, -0.3], [-0.48, -0.22]], 0.2, [variant.shoulderSpread + 0.48, 0.18 - variant.shoulderDrop, 0.5], secondaryPlate, [0, -0.12, 0.26]);
    addPlate("left-forearm", [[-0.28, 0.46], [0.26, 0.36], [0.18, -0.54], [-0.36, -0.42]], 0.54, [-(variant.shoulderSpread + 0.58), -0.46 - variant.shoulderDrop, 0.12], armorDeep, [0, 0.08, -0.34]);
    addPlate("right-forearm", [[-0.26, 0.36], [0.28, 0.46], [0.36, -0.42], [-0.18, -0.54]], 0.54, [variant.shoulderSpread + 0.58, -0.46 - variant.shoulderDrop, 0.12], armorDeep, [0, -0.08, 0.34]);
    addBox("left-emitter", [0.24 + variant.cannonLength * 0.38, 0.14, 0.17], [-(variant.shoulderSpread + 0.9), -0.58 - variant.shoulderDrop, 0.5], glass, [0, 0.08, -0.04]);
    addBox("right-emitter", [0.24 + variant.cannonLength * 0.38, 0.14, 0.17], [variant.shoulderSpread + 0.9, -0.58 - variant.shoulderDrop, 0.5], glass, [0, -0.08, 0.04]);
    addCylinder("left-cannon-shell", 0.14, 0.16, 0.56 + variant.cannonLength * 0.28, 16, [-(variant.shoulderSpread + 0.98), -0.58 - variant.shoulderDrop, 0.38], armor, [0, 0, Math.PI / 2]);
    addCylinder("right-cannon-shell", 0.14, 0.16, 0.56 + variant.cannonLength * 0.28, 16, [variant.shoulderSpread + 0.98, -0.58 - variant.shoulderDrop, 0.38], armor, [0, 0, Math.PI / 2]);
    addCylinder("left-cannon-core", 0.06, 0.06, 0.62 + variant.cannonLength * 0.24, 16, [-(variant.shoulderSpread + 1.02), -0.58 - variant.shoulderDrop, 0.39], scanBeamMaterial, [0, 0, Math.PI / 2]);
    addCylinder("right-cannon-core", 0.06, 0.06, 0.62 + variant.cannonLength * 0.24, 16, [variant.shoulderSpread + 1.02, -0.58 - variant.shoulderDrop, 0.39], scanBeamMaterial, [0, 0, Math.PI / 2]);
    addSphere("left-shoulder-status", 0.07, [-1.38, 0.85, 0.54], glass, [1.4, 0.7, 0.7]);
    addSphere("right-shoulder-status", 0.07, [1.38, 0.85, 0.54], glass, [1.4, 0.7, 0.7]);
    addCable("left-data-cable", [[-0.56, 0.9, 0.34], [-1.16, 1.1, 0.08], [-(variant.shoulderSpread + 0.26), 0.78, 0.28]], neonRail, 0.014);
    addCable("right-data-cable", [[0.56, 0.9, 0.34], [1.16, 1.1, 0.08], [variant.shoulderSpread + 0.26, 0.78, 0.28]], neonRail, 0.014);

    for (let index = 0; index < armorPlateCount; index += 1) {
      const side = index % 2 === 0 ? -1 : 1;
      const row = Math.floor(index / 2);
      addBox(
        `stat-armor-plate-${index}`,
        [0.24 - row * 0.02, 0.07, 0.08],
        [side * (0.42 + row * 0.24), 0.16 - row * 0.24, 0.92],
        index % 3 === 0 ? primaryPlate : armor,
        [0, 0, side * 0.2],
      );
    }

    if (variant.family === "strider") {
      addPlate("left-rail-fin", [[-0.08, 0.54], [0.18, 0.42], [0.1, -0.52], [-0.2, -0.38]], 0.18, [-2.22, 0.72, -0.32], primaryPlate, [0.15, 0.36, -0.42]);
      addPlate("right-rail-fin", [[-0.18, 0.42], [0.08, 0.54], [0.2, -0.38], [-0.1, -0.52]], 0.18, [2.22, 0.72, -0.32], secondaryPlate, [0.15, -0.36, 0.42]);
      addBox("left-long-rail", [0.12, 1.22, 0.14], [-(variant.shoulderSpread + 0.74), -0.07, 0.58], primaryPlate, [0.05, 0, -0.22]);
      addBox("right-long-rail", [0.12, 1.22, 0.14], [variant.shoulderSpread + 0.74, -0.07, 0.58], secondaryPlate, [0.05, 0, 0.22]);
    } else if (variant.family === "automation") {
      addCylinder("left-sensor-pod", 0.22, 0.22, 0.18, 24, [-1.08, 1.28, 0.42], glass, [Math.PI / 2, 0, 0]);
      addCylinder("right-sensor-pod", 0.22, 0.22, 0.18, 24, [1.08, 1.28, 0.42], glass, [Math.PI / 2, 0, 0]);
      addSphere("left-drone-node", 0.18, [-2.34, 1.14, -0.1], secondaryPlate, [1, 0.68, 1]);
      addSphere("right-drone-node", 0.18, [2.34, 1.14, -0.1], primaryPlate, [1, 0.68, 1]);
      addCable("automation-loop", [[-0.74, 1.54, 0.05], [0, 1.9, -0.18], [0.74, 1.54, 0.05]], neonRail, 0.012);
    } else if (variant.family === "sentinel") {
      addPlate("left-heavy-pauldron", [[-0.72, 0.42], [0.78, 0.34], [1.02, -0.16], [0.08, -0.68], [-0.92, -0.38]], 0.32, [-1.95, 0.65, 0.62], primaryPlate, [0, 0.1, -0.2]);
      addPlate("right-heavy-pauldron", [[-0.78, 0.34], [0.72, 0.42], [0.92, -0.38], [-0.08, -0.68], [-1.02, -0.16]], 0.32, [1.95, 0.65, 0.62], secondaryPlate, [0, -0.1, 0.2]);
      addBox("sentinel-brow", [1.08, 0.16, 0.12], [0, 1.84, 0.72], armorDeep);
    } else if (variant.family === "walker") {
      addCylinder("left-turbine", 0.36, 0.32, 0.24, 32, [-1.86, 0.92, 0.28], primaryPlate, [Math.PI / 2, 0, 0]);
      addCylinder("right-turbine", 0.36, 0.32, 0.24, 32, [1.86, 0.92, 0.28], secondaryPlate, [Math.PI / 2, 0, 0]);
      addCylinder("left-turbine-core", 0.14, 0.14, 0.28, 24, [-1.86, 0.92, 0.44], glass, [Math.PI / 2, 0, 0]);
      addCylinder("right-turbine-core", 0.14, 0.14, 0.28, 24, [1.86, 0.92, 0.44], glass, [Math.PI / 2, 0, 0]);
    } else if (variant.family === "guardian") {
      addPlate("left-chain-shield", [[-0.38, 0.56], [0.38, 0.56], [0.66, 0], [0.38, -0.56], [-0.38, -0.56], [-0.66, 0]], 0.16, [-2.18, 0.04, 0.66], primaryPlate, [0, 0.18, -0.18]);
      addPlate("right-chain-shield", [[-0.38, 0.56], [0.38, 0.56], [0.66, 0], [0.38, -0.56], [-0.38, -0.56], [-0.66, 0]], 0.16, [2.18, 0.04, 0.66], secondaryPlate, [0, -0.18, 0.18]);
      addBox("ledger-core-slit", [0.86, 0.08, 0.08], [0, 0.42, 0.96], glass);
    } else if (variant.family === "pixel") {
      for (let index = 0; index < 7; index += 1) {
        const side = index % 2 === 0 ? -1 : 1;
        addBox(`pixel-block-${index}`, [0.18, 0.18, 0.18], [side * (1.1 + index * 0.09), 1.12 - index * 0.11, -0.48], index % 2 ? secondaryPlate : primaryPlate);
      }
    } else {
      addPlate("builder-back-fin-left", [[-0.16, 0.52], [0.18, 0.42], [0.12, -0.42], [-0.18, -0.54]], 0.16, [-1.72, 0.95, -0.36], primaryPlate, [0.1, 0.22, -0.28]);
      addPlate("builder-back-fin-right", [[-0.18, 0.42], [0.16, 0.52], [0.18, -0.54], [-0.12, -0.42]], 0.16, [1.72, 0.95, -0.36], secondaryPlate, [0.1, -0.22, 0.28]);
    }

    const moduleCount = Math.max(4, Math.min(10, Math.round(profile.public_repos / 8)));
    for (let index = 0; index < moduleCount; index += 1) {
      const side = index % 2 === 0 ? -1 : 1;
      const row = Math.floor(index / 2);
      const material = index % 3 === 0 ? primaryPlate : secondaryPlate;
      addBox(
        `repo-module-${index}`,
        [0.22, 0.42, 0.2],
        [side * (1.04 + row * 0.16), 1.08 + row * 0.22, -0.55 - row * 0.03],
        material,
        [0.22, 0, side * 0.22],
      );
    }

    const activityBars = new THREE.Group();
    activityBars.name = "activity-bars";
    const recent = profile.calendar.slice(-24);
    recent.forEach((day, index) => {
      const height = 0.12 + Math.min(0.9, day.count / 18 + day.level * 0.12);
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(0.05, height, 0.05),
        day.count ? primaryPlate : armorDeep,
      );
      const angle = (index / recent.length) * Math.PI * 2;
      const radius = 2.95;
      bar.position.set(Math.cos(angle) * radius, -1.28 + height / 2, Math.sin(angle) * radius - 0.2);
      bar.rotation.y = -angle;
      bar.castShadow = true;
      activityBars.add(bar);
    });
    scene.add(activityBars);

    const scanBeam = new THREE.Mesh(new THREE.BoxGeometry(4.35, 0.026, 0.03), scanBeamMaterial.clone());
    scanBeam.name = "mech-scan-beam";
    scanBeam.position.set(0, 0.22, 1.02);
    rig.add(scanBeam);

    addWorldBox("rear-hangar-wall", [7.8, 3.8, 0.08], [0, 0.58, -2.95], hangarPanel);
    addWorldBox("left-hangar-wing", [0.08, 3.1, 4.2], [-4.05, 0.2, -1.05], hangarPanel, [0, 0.18, 0]);
    addWorldBox("right-hangar-wing", [0.08, 3.1, 4.2], [4.05, 0.2, -1.05], hangarPanel, [0, -0.18, 0]);
    addWorldBox("top-light-rail", [3.8, 0.05, 0.05], [0, 2.82, -2.86], neonRail);
    addWorldBox("left-light-rail", [0.05, 1.9, 0.05], [-3.25, 0.82, -2.84], neonRail);
    addWorldBox("right-light-rail", [0.05, 1.9, 0.05], [3.25, 0.82, -2.84], neonRail);
    addWorldBox("rear-center-beam", [0.06, 2.8, 0.05], [0, 0.85, -2.78], new THREE.MeshBasicMaterial({
      color: primary,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));

    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(1.8, 0.018, 8, 128),
      new THREE.MeshBasicMaterial({
        color: secondary,
        transparent: true,
        opacity: 0.34,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    halo.name = "rear-halo";
    halo.position.set(0, 0.66, -1.38);
    halo.rotation.x = Math.PI / 2;
    scene.add(halo);

    const stars = new THREE.BufferGeometry();
    const starPositions = new Float32Array(150 * 3);
    for (let index = 0; index < 150; index += 1) {
      const seed = Math.sin((index + profile.city_seed.length) * 12.9898) * 43758.5453;
      const drift = seed - Math.floor(seed);
      starPositions[index * 3] = (drift - 0.5) * 8.2;
      starPositions[index * 3 + 1] = 0.1 + ((index * 37) % 100) / 28;
      starPositions[index * 3 + 2] = -3.25 - ((index * 19) % 100) / 44;
    }
    stars.setAttribute("position", new THREE.BufferAttribute(starPositions, 3));
    const starField = new THREE.Points(
      stars,
      new THREE.PointsMaterial({
        color: "#8aa4c7",
        size: 0.015,
        transparent: true,
        opacity: 0.54,
      }),
    );
    starField.name = "background-data-points";
    scene.add(starField);

    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(4.4, 96),
      new THREE.MeshStandardMaterial({
        color: "#071019",
        metalness: 0.4,
        roughness: 0.7,
        transparent: true,
        opacity: 0.7,
      }),
    );
    floor.name = "hangar-floor";
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -1.38;
    floor.receiveShadow = true;
    scene.add(floor);

    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(2.16, 2.52, 0.34, 64), pedestalMaterial);
    pedestal.name = "mech-pedestal";
    pedestal.position.y = -1.5;
    pedestal.castShadow = true;
    pedestal.receiveShadow = true;
    scene.add(pedestal);

    const pedestalLip = new THREE.Mesh(
      new THREE.TorusGeometry(2.2, 0.035, 8, 128),
      new THREE.MeshBasicMaterial({
        color: primary,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    pedestalLip.name = "pedestal-light-lip";
    pedestalLip.position.y = -1.31;
    pedestalLip.rotation.x = Math.PI / 2;
    scene.add(pedestalLip);

    const grid = new THREE.GridHelper(9, 18, "#25543f", "#1d2b3a");
    grid.name = "floor-grid";
    grid.position.y = -1.36;
    scene.add(grid);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(2.18, 0.018, 8, 112),
      new THREE.MeshBasicMaterial({ color: primary, transparent: true, opacity: 0.52 }),
    );
    ring.name = "scan-ring";
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -1.16;
    scene.add(ring);

    const hemi = new THREE.HemisphereLight("#9ed0ff", "#050505", 2.1);
    scene.add(hemi);
    const key = new THREE.DirectionalLight("#ffffff", 3.2);
    key.position.set(3, 5, 5);
    key.castShadow = true;
    key.shadow.mapSize.width = 1024;
    key.shadow.mapSize.height = 1024;
    scene.add(key);
    const rim = new THREE.PointLight(spec.secondary, 3.3, 8);
    rim.position.set(-3.4, 2.2, 2.7);
    scene.add(rim);
    const coreLight = new THREE.PointLight(spec.accent, 3.8 + spec.reactor / 34, 4.6);
    coreLight.position.copy(core.position);
    rig.add(coreLight);

    let width = 0;
    let height = 0;
    const resize = () => {
      const rect = stage.getBoundingClientRect();
      width = Math.max(320, Math.floor(rect.width));
      height = Math.max(280, Math.floor(rect.height));
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(stage);

    const pointer = { x: 0, y: 0 };
    const onPointerMove = (event: PointerEvent) => {
      const rect = stage.getBoundingClientRect();
      pointer.x = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
      pointer.y = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
    };
    stage.addEventListener("pointermove", onPointerMove);

    let animationId = 0;
    const clock = new THREE.Clock();
    const animate = () => {
      const elapsed = clock.getElapsedTime();
      rig.rotation.y = 0.24 + Math.sin(elapsed * 0.55) * 0.09 + pointer.x * 0.18;
      rig.rotation.x = -0.04 + pointer.y * 0.045;
      rig.position.y = Math.sin(elapsed * 1.2) * 0.035;
      core.scale.setScalar(1 + Math.sin(elapsed * 3.1) * 0.05);
      coreGlow.scale.setScalar(1 + Math.sin(elapsed * 2.6) * 0.07);
      coreRing.rotation.z = elapsed * 0.9;
      coreVerticalRing.rotation.x = elapsed * 0.45;
      coreDataRing.rotation.z = -elapsed * 0.55;
      scanBeam.position.y = -0.78 + ((elapsed * 0.28) % 1) * 1.35;
      (scanBeam.material as THREE.MeshBasicMaterial).opacity = 0.12 + Math.sin(elapsed * 4.2) * 0.05;
      ring.scale.setScalar(1 + Math.sin(elapsed * 1.5) * 0.035);
      pedestalLip.rotation.z = -elapsed * 0.2;
      halo.rotation.z = elapsed * 0.08;
      activityBars.rotation.y = elapsed * 0.16;
      camera.lookAt(0, 0.38, 0);
      renderer.render(scene, camera);
      animationId = requestAnimationFrame(animate);
    };
    animate();

    return () => {
      cancelAnimationFrame(animationId);
      observer.disconnect();
      stage.removeEventListener("pointermove", onPointerMove);
      renderer.dispose();
      scene.traverse((object) => {
        const disposable = object as THREE.Object3D & {
          geometry?: THREE.BufferGeometry;
          material?: THREE.Material | THREE.Material[];
        };
        disposable.geometry?.dispose();
        if (disposable.material) {
          const materials = Array.isArray(disposable.material) ? disposable.material : [disposable.material];
          materials.forEach((material) => material.dispose());
        }
      });
      stage.removeChild(renderer.domElement);
    };
  }, [profile.username, profile.public_repos, profile.calendar, profile.city_seed, spec.frame, spec.primary, spec.secondary, spec.accent, spec.armor, spec.modules, spec.activity, spec.reactor]);

  return (
    <div className="three-stage" ref={stageRef}>
      <div className="scene-hud">
        <span>{spec.generation}</span>
        <strong>{spec.frame}</strong>
        <em>Power {profile.score.toLocaleString()}</em>
      </div>
    </div>
  );
}

function MechSvg({ profile, spec }: { profile: BuilderProfile; spec: MechSpec }) {
  const recentSpark = useMemo(() => profile.calendar.slice(-35), [profile.calendar]);
  const moduleCount = Math.max(4, Math.min(10, Math.round(profile.public_repos / 8)));
  const glowOpacity = 0.16 + spec.reactor / 170;
  const secondaryOpacity = 0.56 + spec.signal / 250;
  const languageRows = profile.languages.slice(0, 4);
  const recentTotal = recentSpark.reduce((sum, day) => sum + day.count, 0);
  const shortName = profile.display_name.length > 18 ? `${profile.display_name.slice(0, 17)}...` : profile.display_name;

  return (
    <svg
      id="mech-svg"
      className="mech-art"
      viewBox="0 0 1200 720"
      role="img"
      aria-label={`${profile.username} builder mech card`}
    >
      <defs>
        <linearGradient id="mechBg" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0%" stopColor="#071019" />
          <stop offset="42%" stopColor="#101522" />
          <stop offset="100%" stopColor="#040507" />
        </linearGradient>
        <linearGradient id="mechPlate" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0%" stopColor={spec.primary} />
          <stop offset="100%" stopColor={spec.secondary} />
        </linearGradient>
        <linearGradient id="mechCore" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#f3fff9" />
          <stop offset="100%" stopColor={spec.accent} />
        </linearGradient>
        <linearGradient id="cardShine" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="48%" stopColor="#ffffff" stopOpacity="0.12" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <filter id="softGlow">
          <feGaussianBlur stdDeviation="8" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <filter id="cardShadow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="18" stdDeviation="18" floodColor="#000000" floodOpacity="0.45" />
        </filter>
      </defs>

      <rect width="1200" height="720" fill="#050505" />
      <rect x="18" y="18" width="1164" height="684" rx="8" fill="url(#mechBg)" filter="url(#cardShadow)" />
      <rect x="18" y="18" width="1164" height="684" rx="8" fill="none" stroke="#2a3852" strokeWidth="2" />
      <path d="M18 152 H1182" stroke={spec.primary} strokeOpacity="0.55" strokeWidth="2" />
      <path d="M790 18 L1182 410 V18 Z" fill={spec.primary} opacity="0.08" />
      <path d="M18 548 L178 702 H18 Z" fill={spec.secondary} opacity="0.1" />

      <g opacity="0.14">
        {Array.from({ length: 19 }).map((_, index) => (
          <path key={index} d={`M${index * 70} 674 L${250 + index * 45} 152`} stroke="#40516c" strokeWidth="1" />
        ))}
        {Array.from({ length: 11 }).map((_, index) => (
          <path key={`h-${index}`} d={`M40 ${190 + index * 44} H1160`} stroke="#2d3950" strokeWidth="1" />
        ))}
      </g>

      <rect x="42" y="42" width="1116" height="86" rx="6" fill="#08121b" opacity="0.95" stroke="#24354c" />
      <rect x="42" y="42" width="1116" height="86" rx="6" fill="url(#cardShine)" />
      <text x="70" y="74" fill="#8aa4c7" fontSize="14" fontWeight="800" letterSpacing="0">
        BUILDER MECH CARD
      </text>
      <text x="70" y="110" fill="#f8fafc" fontSize="36" fontWeight="900">
        @{profile.username}
      </text>
      <TopKpi x={520} label="Frame" value={spec.frame} />
      <TopKpi x={780} label="Power" value={profile.score.toString()} />
      <g transform="translate(1004 55)">
        <rect width="118" height="50" rx="6" fill="#102d20" stroke={spec.accent} strokeOpacity="0.62" />
        <text x="16" y="20" fill="#8b93a7" fontSize="11" fontWeight="800">RANK</text>
        <text x="16" y="43" fill="#8ff8bd" fontSize="28" fontWeight="900">{profile.rank}</text>
      </g>

      <g transform="translate(50 176)">
        <rect width="260" height="352" rx="8" fill="#08111a" stroke="#26354d" />
        <text x="24" y="36" fill="#8aa4c7" fontSize="13" fontWeight="800" letterSpacing="0">
          PILOT PROFILE
        </text>
        <rect x="24" y="58" width="78" height="78" rx="8" fill="#101a27" stroke="#324762" />
        <text x="46" y="106" fill={spec.accent} fontSize="34" fontWeight="900">{profile.rank}</text>
        <text x="118" y="86" fill="#f8fafc" fontSize="21" fontWeight="900">{shortName}</text>
        <text x="118" y="112" fill="#8b93a7" fontSize="13">@{profile.username}</text>
        <text x="118" y="135" fill={spec.accent} fontSize="12" fontWeight="800">{profile.source.toUpperCase()} DATA</text>
        <SvgMetric y={178} label="Contributions" value={profile.total_contributions.toLocaleString()} color={spec.primary} />
        <SvgMetric y={225} label="Longest Streak" value={`${profile.longest_streak} days`} color={spec.accent} />
        <SvgMetric y={272} label="Repositories" value={profile.public_repos.toString()} color={spec.secondary} />
        <SvgMetric y={319} label="Stars + Followers" value={(profile.total_stars + profile.followers).toString()} color="#8aa4ff" />
      </g>

      <g transform="translate(338 176)">
        <rect width="520" height="438" rx="8" fill="#071018" stroke="#26354d" />
        <path d="M26 382 C132 320 388 320 494 382" fill="none" stroke={spec.primary} strokeOpacity="0.3" strokeWidth="2" />
        <ellipse cx="260" cy="378" rx="185" ry="34" fill="#02050a" opacity="0.72" />
        <circle cx="260" cy="214" r={124 + spec.reactor / 3} fill={spec.primary} opacity={glowOpacity} filter="url(#softGlow)" />
        <circle cx="260" cy="214" r="154" fill="none" stroke={spec.primary} strokeOpacity="0.13" strokeWidth="2" />
        <circle cx="260" cy="214" r="206" fill="none" stroke={spec.secondary} strokeOpacity="0.09" strokeWidth="2" />

        {Array.from({ length: moduleCount }).map((_, index) => {
          const side = index % 2 === 0 ? -1 : 1;
          const row = Math.floor(index / 2);
          return (
            <g key={index} transform={`translate(${260 + side * (126 + row * 14)} ${118 + row * 34})`}>
              <polygon points="-17,0 0,-17 19,-7 19,22 -11,25" fill={spec.secondary} opacity={secondaryOpacity} stroke="#d8fff0" strokeOpacity="0.26" />
              <circle cx="2" cy="4" r="4" fill="#e9fff7" opacity="0.78" />
            </g>
          );
        })}

        <g transform="translate(260 258)">
          <g opacity="0.4">
            <path d="M-206 88 L-108 -22 M206 88 L108 -22" stroke="#8aa4c7" strokeOpacity="0.28" strokeWidth="2" />
            <path d="M-190 130 H190" stroke={spec.primary} strokeOpacity="0.22" strokeWidth="2" />
          </g>

          <polygon points="-118,-132 -172,-98 -182,-12 -134,-28 -92,-86" fill="#0a1624" stroke="#314765" strokeWidth="3" />
          <polygon points="118,-132 172,-98 182,-12 134,-28 92,-86" fill="#0a1624" stroke="#314765" strokeWidth="3" />
          <polygon points="-118,-132 -72,-156 -42,-96 -92,-86" fill={spec.primary} opacity="0.82" stroke="#d8fff0" strokeOpacity="0.18" />
          <polygon points="118,-132 72,-156 42,-96 92,-86" fill={spec.secondary} opacity="0.82" stroke="#d8fff0" strokeOpacity="0.18" />

          <polygon points="-152,-52 -236,-8 -218,66 -150,70 -104,8" fill="#0d1828" stroke="#36506f" strokeWidth="4" />
          <polygon points="152,-52 236,-8 218,66 150,70 104,8" fill="#0d1828" stroke="#36506f" strokeWidth="4" />
          <polygon points="-214,2 -252,38 -238,92 -178,74 -158,20" fill={spec.primary} opacity="0.88" />
          <polygon points="214,2 252,38 238,92 178,74 158,20" fill={spec.secondary} opacity="0.88" />
          <rect x="-268" y="42" width="74" height="18" rx="4" fill={spec.accent} opacity="0.42" />
          <rect x="194" y="42" width="74" height="18" rx="4" fill={spec.accent} opacity="0.42" />

          <polygon points="-104,-94 104,-94 158,-16 122,120 56,166 -56,166 -122,120 -158,-16" fill="#0c1421" stroke="#3a5576" strokeWidth="5" />
          <polygon points="-84,-76 84,-76 124,-14 96,95 44,136 -44,136 -96,95 -124,-14" fill="url(#mechPlate)" opacity="0.96" />
          <path d="M-78 -66 L-36 126 M78 -66 L36 126" stroke="#ffffff" strokeOpacity="0.2" strokeWidth="3" />
          <path d="M-124 -14 H124 M-96 95 H96" stroke="#0b1119" strokeOpacity="0.45" strokeWidth="5" />

          <polygon points="-48,-18 48,-18 68,26 42,76 -42,76 -68,26" fill="#071018" stroke="#dfffee" strokeOpacity="0.52" strokeWidth="3" />
          <circle cx="0" cy="31" r={31 + spec.activity / 8} fill="url(#mechCore)" opacity="0.98" filter="url(#softGlow)" />
          <circle cx="0" cy="31" r="12" fill="#04100c" opacity="0.86" />
          <path d="M-29 31 H-54 M29 31 H54 M0 2 V-22 M0 60 V88" stroke={spec.accent} strokeOpacity="0.62" strokeWidth="4" strokeLinecap="round" />

          <g transform="translate(0 -144)">
            <rect x="-44" y="70" width="88" height="26" rx="4" fill="#0b1521" stroke="#36506f" strokeWidth="3" />
            <polygon points="-74,-24 -38,-58 38,-58 74,-24 62,38 28,64 -28,64 -62,38" fill="#101a2a" stroke="#3a5576" strokeWidth="5" />
            <polygon points="-50,-12 -24,-35 24,-35 50,-12 38,24 -38,24" fill="#172840" stroke="#5f7fa8" strokeOpacity="0.65" strokeWidth="2" />
            <rect x="-44" y="1" width="88" height="16" rx="3" fill={spec.accent} opacity="0.9" />
            <rect x="-25" y="6" width="50" height="6" rx="3" fill="#f4fff9" opacity="0.78" />
            <polygon points="-30,-58 30,-58 18,-86 -18,-86" fill={spec.primary} opacity="0.88" />
            <circle cx="-58" cy="18" r="5" fill={spec.primary} opacity="0.84" />
            <circle cx="58" cy="18" r="5" fill={spec.secondary} opacity="0.84" />
          </g>

          <g transform="translate(0 136)">
            <polygon points="-74,0 74,0 98,44 58,66 -58,66 -98,44" fill="#0b1521" stroke="#36506f" strokeWidth="4" />
            <polygon points="-42,10 42,10 58,38 -58,38" fill="#101f32" />
            <rect x="-24" y="19" width="48" height="8" rx="4" fill={spec.accent} opacity="0.58" />
          </g>
        </g>

        <text x="30" y="38" fill="#8aa4c7" fontSize="13" fontWeight="800" letterSpacing="0">
          MECH CREST
        </text>
        <text x="30" y="62" fill="#8b93a7" fontSize="13">{spec.weapon} / {spec.core}</text>
      </g>

      <g transform="translate(884 176)">
        <rect width="266" height="438" rx="8" fill="#08111a" stroke="#26354d" />
        <text x="24" y="36" fill="#8aa4c7" fontSize="13" fontWeight="800" letterSpacing="0">
          COMBAT TELEMETRY
        </text>
        <SvgGauge y={72} label="Armor" value={spec.armor} color={spec.primary} />
        <SvgGauge y={128} label="Reactor" value={spec.reactor} color={spec.accent} />
        <SvgGauge y={184} label="Modules" value={spec.modules} color={spec.secondary} />
        <SvgGauge y={240} label="Signal" value={spec.signal} color="#8aa4ff" />

        <text x="24" y="319" fill="#8aa4c7" fontSize="12" fontWeight="800" letterSpacing="0">
          ACTIVITY PULSE
        </text>
        <rect x="24" y="336" width="218" height="52" rx="5" fill="#0b1119" stroke="#213049" />
        {recentSpark.map((day, index) => {
          const x = 36 + index * 5.6;
          const h = Math.max(6, Math.min(40, day.count * 3 + day.level * 6));
          return (
            <rect
              key={day.date}
              x={x}
              y={378 - h}
              width="3.6"
              height={h}
              rx="1.8"
              fill={day.count ? spec.primary : "#1b2738"}
              opacity={day.count ? 0.52 + day.level * 0.11 : 0.36}
            />
          );
        })}
        <text x="24" y="416" fill="#8b93a7" fontSize="12">
          Last 35 days: {recentTotal.toLocaleString()} contribution events
        </text>
      </g>

      <g transform="translate(50 636)">
        <text x="0" y="0" fill="#8aa4c7" fontSize="13" fontWeight="800" letterSpacing="0">
          LANGUAGE CORE
        </text>
        {languageRows.map((item, index) => (
          <g key={item.name} transform={`translate(${index * 214} 22)`}>
            <rect width="190" height="38" rx="6" fill="#08111a" stroke="#26354d" />
            <rect x="12" y="12" width="14" height="14" rx="3" fill={item.color} />
            <text x="36" y="24" fill="#f8fafc" fontSize="13" fontWeight="800">{item.name}</text>
            <text x="148" y="24" fill="#8b93a7" fontSize="12">{Math.round(item.share * 100)}%</text>
          </g>
        ))}
        <text x="900" y="46" fill="#657087" fontSize="13">
          builder.mech / {spec.generation}
        </text>
      </g>
    </svg>
  );
}

function TopKpi({ x, label, value }: { x: number; label: string; value: string }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <text y="75" fill="#8b93a7" fontSize="13" fontWeight="800">{label}</text>
      <text y="106" fill="#f8fafc" fontSize={value.length > 12 ? "18" : "28"} fontWeight="900">
        {value}
      </text>
    </g>
  );
}

function SvgMetric({ y, label, value, color }: { y: number; label: string; value: string; color: string }) {
  return (
    <g transform={`translate(24 ${y})`}>
      <rect width="212" height="34" rx="5" fill="#0b1119" stroke="#213049" />
      <rect x="12" y="10" width="8" height="14" rx="2" fill={color} />
      <text x="30" y="14" fill="#8b93a7" fontSize="11">{label}</text>
      <text x="30" y="28" fill="#f8fafc" fontSize="13" fontWeight="800">{value}</text>
    </g>
  );
}

function SvgGauge({ y, label, value, color }: { y: number; label: string; value: number; color: string }) {
  return (
    <g transform={`translate(24 ${y})`}>
      <text x="0" y="0" fill="#8b93a7" fontSize="12" fontWeight="800">{label}</text>
      <text x="188" y="0" fill="#f8fafc" fontSize="13" fontWeight="900">{value}%</text>
      <rect x="0" y="13" width="218" height="11" rx="5.5" fill="#172235" />
      <rect x="0" y="13" width={Math.max(12, value * 2.18)} height="11" rx="5.5" fill={color} opacity="0.9" />
    </g>
  );
}

function Leaderboard({
  entries,
  activeUsername,
  onSelect,
}: {
  entries: LeaderboardEntry[];
  activeUsername: string;
  onSelect: (username: string) => void;
}) {
  const topEntry = entries[0];
  const restEntries = entries.slice(1, 12);

  return (
    <section className="leaderboard">
      <div className="panel-head">
        <div>
          <div className="eyebrow">Retention Loop</div>
          <h2>Mech Leaderboard</h2>
        </div>
        <Trophy size={18} />
      </div>
      {topEntry ? (
        <button
          type="button"
          className={`leader-feature ${topEntry.username === activeUsername ? "is-active" : ""}`}
          onClick={() => onSelect(topEntry.username)}
        >
          <span className="position">1</span>
          <img src={topEntry.avatar_url} alt="" />
          <div>
            <strong>{topEntry.display_name}</strong>
            <small>@{topEntry.username} / Rank {topEntry.rank}</small>
          </div>
          <em>{topEntry.score.toLocaleString()}</em>
        </button>
      ) : null}
      <div className="leader-list">
        {entries.length ? (
          restEntries.map((entry, index) => (
            <button
              type="button"
              className={`leader-row ${entry.username === activeUsername ? "is-active" : ""}`}
              key={entry.username}
              onClick={() => onSelect(entry.username)}
            >
              <span className="position">{index + 2}</span>
              <img src={entry.avatar_url} alt="" />
              <div>
                <strong>{entry.display_name}</strong>
                <small>@{entry.username} / {entry.rank} / {entry.renders} renders</small>
              </div>
              <em>{entry.score.toLocaleString()}</em>
            </button>
          ))
        ) : (
          <div className="muted-row">No renders yet</div>
        )}
      </div>
    </section>
  );
}

function exportMechOutput(username: string) {
  const canvas = document.getElementById("mech-canvas");
  if (canvas instanceof HTMLCanvasElement) {
    const link = document.createElement("a");
    link.download = `${username}-builder-mech-3d.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
    return;
  }
  exportSvg(username);
}

function exportSvg(username: string) {
  const svg = document.getElementById("mech-svg");
  if (!(svg instanceof SVGElement)) return;
  const xml = new XMLSerializer().serializeToString(svg);
  const image = new Image();
  const blob = new Blob([xml], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  image.onload = () => {
    const canvas = document.createElement("canvas");
    canvas.width = 2000;
    canvas.height = 1200;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#050505";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    URL.revokeObjectURL(url);
    const link = document.createElement("a");
    link.download = `${username}-builder-mech.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  };
  image.src = url;
}

function buildMechSpec(profile: BuilderProfile): MechSpec {
  const main = profile.languages[0];
  const secondary = profile.languages[1];
  const language = main?.name || "Code";
  const loadout = languageLoadout(language);
  const recent = profile.calendar.slice(-30).reduce((sum, day) => sum + day.count, 0);
  return {
    ...loadout,
    generation: `GEN-${profile.city_seed.slice(0, 4).toUpperCase()}`,
    primary: main?.color || "#2f80d0",
    secondary: secondary?.color || "#7c5cff",
    accent: "#8ff8bd",
    armor: clamp(Math.round((profile.total_contributions / 2400) * 100), 12, 100),
    reactor: clamp(Math.round((profile.longest_streak / 120) * 100), 8, 100),
    modules: clamp(Math.round((profile.public_repos / 80) * 100), 10, 100),
    signal: clamp(Math.round(((profile.total_stars + profile.followers) / 1200) * 100), 8, 100),
    activity: clamp(Math.round((recent / 220) * 100), 8, 100),
  };
}

function languageLoadout(language: string): Pick<MechSpec, "core" | "frame" | "weapon"> {
  const key = language.toLowerCase();
  if (key.includes("typescript") || key.includes("javascript")) {
    return { core: "Interface Core", frame: "Frontend Strider", weapon: "Typed Railgun" };
  }
  if (key.includes("python")) {
    return { core: "Signal Core", frame: "Automation Unit", weapon: "Data Cannon" };
  }
  if (key.includes("rust")) {
    return { core: "Memory Core", frame: "Iron Sentinel", weapon: "Borrow Blade" };
  }
  if (key.includes("go")) {
    return { core: "Concurrency Core", frame: "Goroutine Walker", weapon: "Channel Lance" };
  }
  if (key.includes("solidity")) {
    return { core: "Contract Core", frame: "On-chain Guardian", weapon: "Ledger Lance" };
  }
  if (key.includes("css")) {
    return { core: "Style Core", frame: "Pixel Shell", weapon: "Gradient Shield" };
  }
  return { core: `${language} Core`, frame: "Builder Frame", weapon: "Commit Cannon" };
}

function chassisNameForRank(rank: string): string {
  if (rank === "S" || rank === "A+") return "Guardian Armor Kit";
  if (rank === "A" || rank === "B") return "Builder Exo Kit";
  return "Scout Speed Kit";
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
