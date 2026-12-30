import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries, toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";

/** Unidad de modelado: 1 = 10 cm. */
export type V3 = [number, number, number];
type Axis = "x" | "y" | "z" | "-x" | "-y" | "-z";
type Place = { at?: V3; rot?: V3; axis?: Axis };

const std = (color: string, roughness: number, metalness = 0, extra: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
/** Pintura horneada: una capa brillante sobre color mate. */
const paint = (color: string, roughness: number, clearcoat: number) =>
  new THREE.MeshPhysicalMaterial({ color, roughness, clearcoat, clearcoatRoughness: 0.22 });

export type Mats = ReturnType<typeof createMaterials>;
export function createMaterials() {
  return {
    body: paint("#1d2025", 0.62, 0.35),
    blue: paint("#0b55e8", 0.55, 0.9),
    steel: std("#c6ccd4", 0.27, 1),
    cast: std("#878e98", 0.5, 0.85),
    dark: std("#3e434b", 0.4, 0.85),
    chrome: std("#eef1f5", 0.07, 1),
    rubber: std("#141517", 0.88),
    brass: std("#cf9f45", 0.3, 1),
    copper: std("#b8643a", 0.35, 1),
    white: std("#f3f5f8", 0.45),
    abrasive: std("#4a3a33", 0.95),
    red: std("#da1e28", 0.45),
    green: std("#00c853", 0.3, 0, { emissive: "#00e25b", emissiveIntensity: 0.9 }),
    screen: std("#0b1220", 0.15, 0, { emissive: "#0f62fe", emissiveIntensity: 0.25 }),
    glass: std("#7fd6a5", 0.05, 0, { transparent: true, opacity: 0.45 }),
    board: std("#0b5a3c", 0.55),
    wood: std("#b98d5b", 0.8),
  };
}
export type MatName = keyof Mats;

const EULER: Record<Axis, V3> = {
  y: [0, 0, 0],
  "-y": [Math.PI, 0, 0],
  x: [0, 0, -Math.PI / 2],
  "-x": [0, 0, Math.PI / 2],
  z: [Math.PI / 2, 0, 0],
  "-z": [-Math.PI / 2, 0, 0],
};

/** Construye un equipo por partes; cada parte sabe hacia dónde se separa en el despiece. */
export class Builder {
  readonly root = new THREE.Group();
  private geos = new Map<string, { group: THREE.Group; byMat: Map<MatName, THREE.BufferGeometry[]> }>();
  private current!: { group: THREE.Group; byMat: Map<MatName, THREE.BufferGeometry[]> };

  constructor(private mats: Mats) {}

  part(id: string, explode: V3, hot?: V3) {
    const known = this.geos.get(id);
    if (known) {
      this.current = known;
      return this;
    }
    const group = new THREE.Group();
    group.name = id;
    group.userData = { explode: new THREE.Vector3(...explode), hot: hot && new THREE.Vector3(...hot) };
    this.root.add(group);
    this.current = { group, byMat: new Map() };
    this.geos.set(id, this.current);
    return this;
  }

  add(geo: THREE.BufferGeometry, mat: MatName, { at = [0, 0, 0], rot = [0, 0, 0], axis = "y" }: Place = {}) {
    const m = new THREE.Matrix4()
      .compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(1, 1, 1))
      .multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...EULER[axis])));
    let g = geo.index ? geo.toNonIndexed() : geo;
    g = g.applyMatrix4(m);
    for (const name of Object.keys(g.attributes)) if (!["position", "normal", "uv"].includes(name)) g.deleteAttribute(name);
    const list = this.current.byMat.get(mat) ?? [];
    list.push(g);
    this.current.byMat.set(mat, list);
    return this;
  }

  box(size: V3, mat: MatName, place: Place & { r?: number } = {}) {
    const r = Math.min(place.r ?? 0.06, Math.min(...size) / 2 - 1e-3);
    return this.add(new RoundedBoxGeometry(...size, 3, Math.max(r, 0.001)), mat, place);
  }

  /** Cilindro o cono con aristas biseladas, centrado en `at`. */
  cyl(r: number, h: number, mat: MatName, place: Place & { r2?: number; seg?: number; bevel?: number } = {}) {
    const r2 = place.r2 ?? r;
    const b = Math.min(place.bevel ?? 0.03, h / 3, Math.max(Math.min(r, r2) / 2, 0.004));
    return this.lathe(
      [
        [0, -h / 2],
        [r - b, -h / 2],
        [r, -h / 2 + b],
        [r2, h / 2 - b],
        [r2 - b, h / 2],
        [0, h / 2],
      ],
      mat,
      place,
    );
  }

  lathe(profile: [number, number][], mat: MatName, place: Place & { seg?: number; crease?: number } = {}) {
    const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(Math.max(r, 0), y)), place.seg ?? 40);
    return this.add(toCreasedNormals(g, place.crease ?? 0.5), mat, place);
  }

  /** Anillo hueco (tubo corto con pared). */
  ring(rOut: number, rIn: number, h: number, mat: MatName, place: Place & { seg?: number } = {}) {
    return this.lathe([[rIn, -h / 2], [rOut, -h / 2], [rOut, h / 2], [rIn, h / 2], [rIn, -h / 2]], mat, place);
  }

  torus(r: number, tube: number, mat: MatName, place: Place & { arc?: number } = {}) {
    // TorusGeometry nace en el plano XY; se acuesta para que `axis` signifique lo mismo que en cyl.
    const g = new THREE.TorusGeometry(r, tube, 14, 48, place.arc ?? Math.PI * 2);
    g.rotateX(Math.PI / 2);
    return this.add(g, mat, place);
  }

  tube(points: V3[], r: number, mat: MatName, place: Place & { closed?: boolean; tension?: number; seg?: number } = {}) {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), place.closed, "catmullrom", place.tension ?? 0.35);
    return this.add(new THREE.TubeGeometry(curve, place.seg ?? points.length * 12, r, 14, place.closed), mat, place);
  }

  /** Extruye un perfil XY (centrado en Z). `round` suaviza las esquinas del polígono. */
  ext(points: [number, number][], depth: number, mat: MatName, place: Place & { bevel?: number; round?: number; holes?: [number, number, number][] } = {}) {
    const bevel = place.bevel ?? 0.05;
    const shape = roundedShape(points, place.round ?? 0.12);
    for (const [x, y, r] of place.holes ?? []) shape.holes.push(new THREE.Path().absarc(x, y, r, 0, Math.PI * 2, true));
    const d = Math.max(depth - bevel * 2, 0.01);
    const g = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 14 });
    g.translate(0, 0, -d / 2);
    return this.add(toCreasedNormals(g, 0.55), mat, place);
  }

  bolt(at: V3, axis: Axis = "z", r = 0.07, mat: MatName = "steel") {
    this.cyl(r, r * 0.7, mat, { at, axis, seg: 6, bevel: r * 0.15 });
    return this;
  }

  /** Rejilla de ventilación: n ranuras oscuras paralelas. */
  vents(n: number, size: V3, step: V3, at: V3, rot: V3 = [0, 0, 0], mat: MatName = "rubber") {
    for (let i = 0; i < n; i++) {
      const k = i - (n - 1) / 2;
      this.box(size, mat, { at: [at[0] + step[0] * k, at[1] + step[1] * k, at[2] + step[2] * k], rot, r: 0.02 });
    }
    return this;
  }

  /** Eslabones de cadena entre dos puntos. */
  chain(from: V3, to: V3, link: number, mat: MatName) {
    const a = new THREE.Vector3(...from);
    const b = new THREE.Vector3(...to);
    const n = Math.max(1, Math.round(a.distanceTo(b) / (link * 1.35)));
    const dir = b.clone().sub(a).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    for (let i = 0; i <= n; i++) {
      const p = a.clone().lerp(b, i / n);
      const g = linkGeometry(link).clone();
      if (i % 2) g.rotateY(Math.PI / 2);
      g.applyQuaternion(q);
      this.add(g, mat, { at: [p.x, p.y, p.z] });
    }
    return this;
  }

  /** Calcomanía con texto. Se apoya apenas sobre la superficie. */
  label(text: string, height: number, place: { at: V3; rot?: V3; color?: string; weight?: number; mono?: boolean; spacing?: number; bend?: number }) {
    const { mesh, w } = textPlane(text, height, place.color ?? "#ffffff", place.weight ?? 600, place.mono, place.spacing);
    if (place.bend) {
      // Envuelve la calcomanía sobre un cilindro vertical de radio `bend`.
      const g = new THREE.PlaneGeometry(w, height * 1.2, 24, 1);
      const pos = g.attributes.position;
      const nor = g.attributes.normal;
      for (let i = 0; i < pos.count; i++) {
        const a = pos.getX(i) / place.bend;
        pos.setXYZ(i, Math.sin(a) * place.bend, pos.getY(i), (Math.cos(a) - 1) * place.bend);
        nor.setXYZ(i, Math.sin(a), 0, Math.cos(a));
      }
      mesh.geometry.dispose();
      mesh.geometry = g;
    }
    mesh.position.set(...place.at);
    mesh.rotation.set(...(place.rot ?? [0, 0, 0]));
    this.current.group.add(mesh);
    return this;
  }

  finish() {
    for (const { group, byMat } of this.geos.values()) {
      for (const [mat, list] of byMat) {
        const mesh = new THREE.Mesh(mergeGeometries(list), this.mats[mat]);
        mesh.castShadow = mesh.receiveShadow = mat !== "glass";
        group.add(mesh);
      }
    }
    // El modelo queda apoyado en y=0 y centrado en x/z.
    const box = new THREE.Box3().setFromObject(this.root);
    const c = box.getCenter(new THREE.Vector3());
    for (const child of this.root.children) child.position.set(-c.x, -box.min.y, -c.z);
    this.root.traverse((o) => (o.userData.home = o.position.clone()));
    this.root.userData.size = box.getSize(new THREE.Vector3());
    return this.root;
  }
}

let cachedLink: { size: number; geo: THREE.BufferGeometry } | null = null;
export function linkGeometry(size: number) {
  if (cachedLink?.size === size) return cachedLink.geo;
  const w = size * 0.34;
  const h = size * 0.5;
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < 20; i++) {
    const t = (i / 20) * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(t) * w, Math.sin(t) * w + Math.sign(Math.sin(t)) * (h - w * 0.5), 0));
  }
  const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 28, size * 0.12, 8, true);
  cachedLink = { size, geo };
  return geo;
}

function roundedShape(points: [number, number][], radius: number) {
  const shape = new THREE.Shape();
  const n = points.length;
  points.forEach((p, i) => {
    const prev = points[(i + n - 1) % n];
    const next = points[(i + 1) % n];
    const toward = (q: [number, number]) => {
      const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const k = Math.min(radius, d / 2.05) / d;
      return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k] as const;
    };
    const a = toward(prev);
    const b = toward(next);
    if (i === 0) shape.moveTo(...a);
    else shape.lineTo(...a);
    shape.quadraticCurveTo(p[0], p[1], ...b);
  });
  shape.closePath();
  return shape;
}

/** Plano con texto dibujado en canvas (requiere navegador). */
export function textPlane(text: string, height: number, color: string, weight = 600, mono = false, spacing = 0) {
  const px = 96;
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d")!;
  const font = `${weight} ${px}px "IBM Plex ${mono ? "Mono" : "Sans"}", sans-serif`;
  ctx.font = font;
  if (spacing) ctx.letterSpacing = `${spacing}px`;
  canvas.width = Math.ceil(ctx.measureText(text).width) + 16;
  canvas.height = Math.ceil(px * 1.2);
  ctx.font = font;
  if (spacing) ctx.letterSpacing = `${spacing}px`;
  ctx.fillStyle = color;
  ctx.textBaseline = "middle";
  ctx.fillText(text, 8, canvas.height / 2 + 4);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const h = height * 1.2;
  const w = (canvas.width / canvas.height) * h;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false }),
  );
  mesh.userData.decal = true;
  return { mesh, w, h };
}
