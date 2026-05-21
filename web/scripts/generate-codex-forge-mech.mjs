import fs from "node:fs/promises";
import path from "node:path";
import * as THREE from "three";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";

const outFile = path.resolve("public/models/CodexForgeMech.glb");

globalThis.FileReader = class NodeFileReader {
  result = null;
  onloadend = null;

  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend?.();
  }

  async readAsDataURL(blob) {
    const buffer = Buffer.from(await blob.arrayBuffer());
    this.result = `data:${blob.type || "application/octet-stream"};base64,${buffer.toString("base64")}`;
    this.onloadend?.();
  }
};

const materials = {
  dark: new THREE.MeshStandardMaterial({
    name: "forge_dark",
    color: "#111923",
    metalness: 0.88,
    roughness: 0.26,
  }),
  primary: new THREE.MeshStandardMaterial({
    name: "forge_primary",
    color: "#2d7dd2",
    metalness: 0.74,
    roughness: 0.24,
  }),
  secondary: new THREE.MeshStandardMaterial({
    name: "forge_secondary",
    color: "#9a7cff",
    metalness: 0.68,
    roughness: 0.28,
  }),
  trim: new THREE.MeshStandardMaterial({
    name: "forge_rank",
    color: "#d8a545",
    metalness: 0.82,
    roughness: 0.2,
  }),
  glass: new THREE.MeshStandardMaterial({
    name: "forge_glass",
    color: "#a8ffdd",
    emissive: "#3dffbd",
    emissiveIntensity: 1.1,
    metalness: 0.08,
    roughness: 0.08,
  }),
};

function box(name, size, position, material, rotation = [0, 0, 0]) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.name = name;
  mesh.position.set(...position);
  mesh.rotation.set(...rotation);
  return mesh;
}

function cylinder(name, radiusTop, radiusBottom, height, position, material, rotation = [0, 0, 0], segments = 20) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments), material);
  mesh.name = name;
  mesh.position.set(...position);
  mesh.rotation.set(...rotation);
  return mesh;
}

function sphere(name, radius, position, material, scale = [1, 1, 1]) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 24, 16), material);
  mesh.name = name;
  mesh.position.set(...position);
  mesh.scale.set(...scale);
  return mesh;
}

function hardpoint(name, position) {
  const group = new THREE.Group();
  group.name = name;
  group.position.set(...position);
  return group;
}

const scene = new THREE.Scene();
scene.name = "CodexForgeMechScene";

const root = new THREE.Group();
root.name = "CodexForgeMech";
scene.add(root);

const body = hardpoint("Body", [0, 1.22, 0]);
body.add(box("forge-torso-back", [0.74, 0.9, 0.42], [0, 0, -0.06], materials.dark));
body.add(box("forge-torso-front", [0.58, 0.76, 0.38], [0, 0.02, 0.16], materials.primary));
body.add(box("forge-chest-rank-plate", [0.5, 0.14, 0.08], [0, 0.21, 0.38], materials.trim));
body.add(box("forge-core-glow", [0.32, 0.12, 0.08], [0, -0.12, 0.39], materials.glass));
body.add(cylinder("forge-left-back-reactor", 0.11, 0.11, 0.18, [-0.29, 0.08, -0.34], materials.secondary, [Math.PI / 2, 0, 0]));
body.add(cylinder("forge-right-back-reactor", 0.11, 0.11, 0.18, [0.29, 0.08, -0.34], materials.secondary, [Math.PI / 2, 0, 0]));
root.add(body);

const head = hardpoint("Head", [0, 1.9, 0.08]);
head.add(box("forge-helmet", [0.54, 0.42, 0.5], [0, 0, 0], materials.dark));
head.add(box("forge-faceplate", [0.44, 0.2, 0.08], [0, -0.02, 0.28], materials.primary));
head.add(box("forge-visor", [0.36, 0.08, 0.08], [0, 0.03, 0.34], materials.glass));
head.add(box("forge-crest", [0.24, 0.18, 0.08], [0, 0.28, 0.02], materials.trim));
root.add(head);

for (const side of [-1, 1]) {
  const suffix = side < 0 ? "L" : "R";
  const shoulder = hardpoint(`Shoulder${suffix}`, [side * 0.55, 1.53, 0.02]);
  shoulder.add(box(`forge-shoulder-${suffix}`, [0.42, 0.2, 0.32], [0, 0, 0.03], materials.trim, [0.02, side * -0.08, side * -0.12]));
  root.add(shoulder);

  const upperArm = hardpoint(`UpperArm${suffix}`, [side * 0.75, 1.2, 0.08]);
  upperArm.add(box(`forge-upper-arm-${suffix}`, [0.18, 0.5, 0.2], [0, 0, 0], materials.primary, [0, 0, side * 0.08]));
  root.add(upperArm);

  const lowerArm = hardpoint(`LowerArm${suffix}`, [side * 0.82, 0.78, 0.12]);
  lowerArm.add(box(`forge-lower-arm-${suffix}`, [0.22, 0.48, 0.22], [0, 0, 0], side < 0 ? materials.secondary : materials.primary, [0, 0, side * -0.06]));
  lowerArm.add(box(`forge-gauntlet-${suffix}`, [0.28, 0.2, 0.26], [0, -0.25, 0.04], materials.dark));
  root.add(lowerArm);

  const thigh = hardpoint(`UpperLeg${suffix}`, [side * 0.25, 0.72, 0.02]);
  thigh.add(box(`forge-thigh-${suffix}`, [0.22, 0.52, 0.24], [0, 0, 0], materials.primary, [0, 0, side * -0.04]));
  root.add(thigh);

  const lowerLeg = hardpoint(`LowerLeg${suffix}`, [side * 0.28, 0.3, 0.05]);
  lowerLeg.add(box(`forge-shin-${suffix}`, [0.24, 0.54, 0.22], [0, 0, 0], materials.secondary));
  lowerLeg.add(box(`forge-knee-${suffix}`, [0.22, 0.12, 0.08], [0, 0.24, 0.14], materials.trim));
  root.add(lowerLeg);

  const foot = hardpoint(`Foot${suffix}`, [side * 0.28, -0.02, 0.16]);
  foot.add(box(`forge-foot-${suffix}`, [0.34, 0.16, 0.54], [0, 0, 0.08], materials.dark));
  root.add(foot);
}

root.add(cylinder("forge-neck", 0.13, 0.16, 0.22, [0, 1.63, 0.02], materials.dark));
root.add(sphere("forge-left-eye-sensor", 0.05, [-0.14, 1.93, 0.42], materials.glass, [1, 0.65, 1]));
root.add(sphere("forge-right-eye-sensor", 0.05, [0.14, 1.93, 0.42], materials.glass, [1, 0.65, 1]));
root.add(cylinder("forge-antenna-left", 0.015, 0.025, 0.42, [-0.18, 2.22, 0.02], materials.trim, [0.16, 0, -0.22], 8));
root.add(cylinder("forge-antenna-right", 0.015, 0.025, 0.42, [0.18, 2.22, 0.02], materials.trim, [0.16, 0, 0.22], 8));

root.traverse((object) => {
  if (object instanceof THREE.Mesh) {
    object.castShadow = true;
    object.receiveShadow = true;
  }
});

const exporter = new GLTFExporter();
const glb = await exporter.parseAsync(scene, { binary: true });
await fs.mkdir(path.dirname(outFile), { recursive: true });
await fs.writeFile(outFile, Buffer.from(glb));
console.log(`Generated ${outFile}`);
