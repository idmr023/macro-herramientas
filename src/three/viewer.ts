import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type { ModelKind } from "@/lib/types";
import { linkGeometry } from "./kit";
import { POSE } from "./models";
import { createStage, fontsReady, loadGlb, reducedMotion } from "./stage";

export type Mode = "girar" | "desarmar" | "medidas";
export type Side = "ancho" | "alto" | "fondo";
type Events = {
  onReady: (size: Record<Side, number>) => void;
  /** El usuario movió la cámara: ya no hace falta la ayuda ni el giro automático. */
  onTouch: () => void;
};

const TABLE = 2.5; // radio de la mesa giratoria
const TOP = 0; // altura de la mesa
const damp = (from: number, to: number, rate: number, dt: number) => to + (from - to) * Math.exp(-rate * dt);

/** Banco de pruebas: la grúa baja el equipo a una mesa giratoria y se puede girar, desarmar y medir. */
export function createViewer(
  canvas: HTMLCanvasElement,
  spots: Map<string, HTMLElement>,
  rulers: Map<Side, HTMLElement>,
  item: { kind: ModelKind; url: string },
  events: Events,
) {
  const stage = createStage(canvas, { fov: 30, shadow: 5 });
  const { scene, camera, mats } = stage;
  const still = reducedMotion();
  stage.key.position.set(-4, 9, 6);

  // ---------- mesa giratoria ----------
  const table = new THREE.Group();
  const own: THREE.Material[] = [];
  const mat = (m: THREE.Material) => (own.push(m), (m.transparent = true), m);
  const top = mat(new THREE.MeshStandardMaterial({ color: "#dfe3e8", roughness: 0.55, metalness: 0.1 }));
  const rim = mat(new THREE.MeshStandardMaterial({ color: "#2b2f35", roughness: 0.4, metalness: 0.8 }));
  const blue = mat(new THREE.MeshStandardMaterial({ color: "#0f62fe", roughness: 0.5 }));
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(TABLE, TABLE, 0.12, 96), top);
  disc.position.y = TOP - 0.06;
  disc.receiveShadow = true;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(TABLE + 0.06, TABLE + 0.1, 0.2, 96), rim);
  band.position.y = TOP - 0.16;
  const line = new THREE.Mesh(new THREE.TorusGeometry(TABLE + 0.085, 0.018, 8, 120), blue);
  line.rotation.x = Math.PI / 2;
  line.position.y = TOP - 0.16;
  const scale = mat(new THREE.MeshBasicMaterial({ map: dial(), depthWrite: false, toneMapped: false }));
  const dialMesh = new THREE.Mesh(new THREE.PlaneGeometry(TABLE * 2, TABLE * 2), scale);
  dialMesh.rotation.x = -Math.PI / 2;
  dialMesh.position.y = TOP + 0.004;
  table.add(disc, band, line, dialMesh);
  scene.add(table);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), mat(new THREE.ShadowMaterial({ opacity: 0.16, color: "#0b1a33" })));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = TOP - 0.27;
  floor.receiveShadow = true;
  scene.add(floor);
  const floorMat = floor.material as THREE.ShadowMaterial;

  // ---------- cadena que lo baja ----------
  const rope = new THREE.Group();
  for (let i = 0; i < 40; i++) {
    const link = new THREE.Mesh(linkGeometry(0.2), mats.steel);
    link.position.y = 0.42 + i * 0.144;
    if (i % 2) link.rotation.y = Math.PI / 2;
    rope.add(link);
  }
  const block = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.3, 0.2), mats.blue);
  block.position.y = 0.3;
  const eye = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.045, 10, 28, Math.PI * 1.55), mats.dark);
  eye.rotation.z = -Math.PI * 0.25;
  eye.position.y = 0.04;
  rope.add(block, eye);
  rope.visible = false;
  scene.add(rope);

  // ---------- controles ----------
  const controls = new OrbitControls(camera, canvas);
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.rotateSpeed = 0.9;
  controls.zoomSpeed = 0.9;
  controls.minPolarAngle = 0.02;
  controls.maxPolarAngle = Math.PI - 0.02;
  controls.autoRotate = !still;
  controls.autoRotateSpeed = 1.1;

  const holder = new THREE.Group();
  scene.add(holder);
  let model: THREE.Group | null = null;
  let parts: THREE.Object3D[] = [];
  let half = new THREE.Vector3(1.5, 1.5, 1.5);
  let fit = 10;
  let mode: Mode = "girar";
  let split = 0;
  let splitTo = 0;
  let selected: string | null = null;
  let landing = still ? 1 : 0; // 0 = arriba, 1 = apoyado
  let fallV = 0;
  let height = 6;
  let sink = 0; // cuánto baja la parte más baja al desarmar
  let flight: { t: number; from: THREE.Spherical; to: THREE.Spherical; target0: THREE.Vector3; target1: THREE.Vector3 } | null = null;
  const center = new THREE.Vector3();

  const lines = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: "#0f62fe", transparent: true, opacity: 0, depthTest: false }));
  lines.renderOrder = 5;
  scene.add(lines);
  const mids = new Map<Side, THREE.Vector3>();

  const measureFit = () => {
    const r = Math.hypot(half.x, half.y, half.z) * 1.02 + 0.35;
    const v = THREE.MathUtils.degToRad(camera.fov / 2);
    const h = Math.atan(Math.tan(v) * camera.aspect);
    fit = r / Math.sin(Math.min(v, h)) / (camera.aspect < 0.95 ? 1.16 : 1.02);
    controls.minDistance = fit * 0.28;
    controls.maxDistance = fit * 1.25;
  };
  stage.onResize(() => {
    const before = fit;
    measureFit();
    if (model && Math.abs(before - fit) > 0.01) {
      const offset = camera.position.clone().sub(controls.target);
      camera.position.copy(controls.target).add(offset.multiplyScalar(fit / before));
    }
  });

  (async () => {
    await fontsReady();
    let body: THREE.Group;
    try {
      body = item.url ? await loadGlb(item.url) : stage.model(item.kind);
    } catch {
      body = stage.model("caja");
    }
    model = body;
    const real = body.userData.size as THREE.Vector3;
    const k = 3.3 / Math.max(real.x * 0.92, real.y, real.z * 0.92);
    // El torquímetro es una barra larga: se muestra inclinado, como en la mano.
    holder.rotation.y = POSE[item.kind]?.[1] ?? -0.5;
    holder.scale.setScalar(k);
    holder.add(body);
    half = real.clone().multiplyScalar(k / 2);
    parts = body.children.filter((c) => c.userData.explode);
    sink = Math.max(0, ...parts.map((x) => -(x.userData.explode as THREE.Vector3).y)) * k;
    height = half.y * 2 + 5;
    center.set(0, half.y - 0.28, 0);
    buildRulers(real, k);
    measureFit();
    controls.target.copy(center);
    camera.position.copy(center).add(new THREE.Vector3().setFromSphericalCoords(fit, 1.28, 0.12));
    controls.update();
    rope.visible = !still;
    events.onReady({ ancho: real.x * 10, alto: real.y * 10, fondo: real.z * 10 });
    stage.wake();
  })();

  /** Cotas: tres líneas con topes alrededor de la caja del equipo. */
  function buildRulers(real: THREE.Vector3, k: number) {
    const [x, y, z] = [real.x / 2, real.y, real.z / 2];
    const gap = 0.32 / k;
    const cap = 0.09 / k;
    const p: number[] = [];
    const seg = (...n: number[]) => p.push(...n);
    seg(-x, 0, z + gap, x, 0, z + gap, -x, 0, z + gap - cap, -x, 0, z + gap + cap, x, 0, z + gap - cap, x, 0, z + gap + cap);
    seg(x + gap, 0, -z, x + gap, 0, z, x + gap - cap, 0, -z, x + gap + cap, 0, -z, x + gap - cap, 0, z, x + gap + cap, 0, z);
    seg(-x - gap, 0, z, -x - gap, y, z, -x - gap - cap, 0, z, -x - gap + cap, 0, z, -x - gap - cap, y, z, -x - gap + cap, y, z);
    lines.geometry.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    holder.add(lines);
    lines.position.y = 0.03 / k;
    mids.set("ancho", new THREE.Vector3(0, 0, z + gap));
    mids.set("fondo", new THREE.Vector3(x + gap, 0, 0));
    mids.set("alto", new THREE.Vector3(-x - gap, y / 2, z));
  }

  function fly(target: THREE.Vector3, distance: number, dir?: THREE.Vector3) {
    const now = camera.position.clone().sub(controls.target);
    const from = new THREE.Spherical().setFromVector3(now);
    const to = new THREE.Spherical().setFromVector3(dir ?? now);
    to.radius = distance;
    // Gira por el lado corto.
    to.theta = from.theta + Math.atan2(Math.sin(to.theta - from.theta), Math.cos(to.theta - from.theta));
    flight = { t: still ? 1 : 0, from, to, target0: controls.target.clone(), target1: target.clone() };
    controls.autoRotate = false;
    stage.wake();
  }

  const hotOf = (id: string) => {
    const part = parts.find((p) => p.name === id);
    if (!part?.userData.hot) return null;
    part.updateWorldMatrix(true, false);
    return part.localToWorld((part.userData.hot as THREE.Vector3).clone());
  };

  // ---------- cuadro a cuadro ----------
  const ray = new THREE.Raycaster();
  const hidden = new Map<string, boolean>();
  const p = new THREE.Vector3();
  let n = 0;
  const place = (el: HTMLElement, at: THREE.Vector3) => {
    p.copy(at).project(camera);
    const { w, h } = stage.size;
    el.style.transform = `translate(-50%, -50%) translate(${((p.x * 0.5 + 0.5) * w).toFixed(1)}px, ${((-p.y * 0.5 + 0.5) * h).toFixed(1)}px)`;
    return p.z < 1;
  };

  stage.onFrame((dt) => {
    if (!model) return true;
    n++;
    // Descenso con frenado y un pequeño asiento al tocar la mesa.
    if (landing < 1) {
      const y = (1 - landing) * height;
      fallV = damp(fallV, Math.min(3.2 + y * 0.5, y * 3.1 + 0.25), 6, dt);
      landing = Math.min(1, landing + (fallV * dt) / height);
      if (landing > 0.9995) landing = 1;
    }
    holder.position.y = (1 - landing) * height;
    if (rope.visible) {
      if (landing < 1) rope.position.y = holder.position.y + half.y * 2;
      else rope.position.y += dt * (1.4 + (rope.position.y - half.y * 2) * 2.4);
      if (rope.position.y > half.y * 2 + 9) rope.visible = false;
    }

    split = still ? splitTo : damp(split, splitTo, 7, dt);
    for (const part of parts) part.position.copy(part.userData.home).addScaledVector(part.userData.explode, split);
    if (landing === 1) holder.position.y = sink * split;

    if (flight) {
      flight.t = Math.min(flight.t + dt / 0.9, 1);
      const e = flight.t * flight.t * (3 - 2 * flight.t);
      const s = new THREE.Spherical(
        THREE.MathUtils.lerp(flight.from.radius, flight.to.radius, e),
        THREE.MathUtils.lerp(flight.from.phi, flight.to.phi, e),
        THREE.MathUtils.lerp(flight.from.theta, flight.to.theta, e),
      );
      controls.target.lerpVectors(flight.target0, flight.target1, e);
      camera.position.setFromSpherical(s).add(controls.target);
      if (flight.t === 1) flight = null;
    }
    controls.update(dt);

    // Visto desde abajo, la mesa se vuelve transparente para no tapar el equipo.
    const fade = THREE.MathUtils.clamp((camera.position.y - TOP + 0.1) / 0.5, 0, 1);
    for (const m of own) {
      m.opacity = m === floorMat ? 0.16 * fade : 0.06 + 0.94 * fade;
      m.depthWrite = fade > 0.9 && m !== scale && m !== floorMat;
    }

    const measuring = mode === "medidas" && landing === 1;
    const lm = lines.material as THREE.LineBasicMaterial;
    lm.opacity = still ? Number(measuring) : damp(lm.opacity, measuring ? 1 : 0, 9, dt);
    lines.visible = lm.opacity > 0.01;
    for (const [side, el] of rulers) {
      const mid = mids.get(side);
      const show = measuring && !!mid && place(el, lines.localToWorld(mid.clone()));
      el.dataset.on = show ? "1" : "0";
    }

    const showSpots = mode !== "medidas" && landing === 1;
    let i = 0;
    for (const [id, el] of spots) {
      const at = showSpots ? hotOf(id) : null;
      if (!at || !place(el, at)) {
        el.dataset.on = "0";
        continue;
      }
      // Un punto por cuadro revisa si algo del equipo lo está tapando.
      if (n % spots.size === i++) {
        const dir = at.clone().sub(camera.position);
        const far = dir.length();
        ray.set(camera.position, dir.normalize());
        ray.far = far - 0.12;
        hidden.set(id, ray.intersectObject(model, true).some((h) => !(h.object as THREE.Mesh).userData.decal));
      }
      el.dataset.on = id === selected ? "1" : hidden.get(id) ? "back" : "1";
    }

    return true;
  });

  // ---------- gestos ----------
  const touched = () => {
    flight = null;
    controls.autoRotate = false;
    events.onTouch();
  };
  controls.addEventListener("start", touched);
  // La rueda acerca y aleja; si ya está lejos del todo, o la página venía bajando, la deja seguir.
  let scrolledAt = 0;
  const onScroll = () => (scrolledAt = performance.now());
  const wheel = (e: WheelEvent) => {
    const away = controls.getDistance() > controls.maxDistance * 0.985;
    if (e.ctrlKey) return;
    if (performance.now() - scrolledAt < 350 || (away && e.deltaY > 0)) return e.stopImmediatePropagation();
    // Los puntos numerados flotan sobre el modelo: la rueda encima de uno también es para el modelo.
    if ((e.target as Element).closest(".spot")) {
      e.preventDefault();
      canvas.dispatchEvent(new WheelEvent("wheel", { deltaY: e.deltaY, deltaMode: e.deltaMode, clientX: e.clientX, clientY: e.clientY, cancelable: true }));
    }
  };
  // Igual con el arrastre: un toque abre el punto, pero si el dedo se mueve, gira el modelo.
  let grabbed: PointerEvent | null = null;
  const grab = (e: PointerEvent) => (grabbed = e.isPrimary && (e.target as Element).closest(".spot") ? e : null);
  const pull = (e: PointerEvent) => {
    if (!grabbed || Math.hypot(e.clientX - grabbed.clientX, e.clientY - grabbed.clientY) < 6) return;
    const { pointerId, pointerType, button, buttons, clientX, clientY } = grabbed;
    grabbed = null;
    canvas.dispatchEvent(new PointerEvent("pointerdown", { pointerId, pointerType, button, buttons, clientX, clientY, isPrimary: true }));
  };
  const drop = () => (grabbed = null);
  const host = canvas.parentElement!;
  host.addEventListener("wheel", wheel, { capture: true, passive: false });
  host.addEventListener("pointerdown", grab);
  host.addEventListener("pointermove", pull);
  addEventListener("pointerup", drop);
  addEventListener("scroll", onScroll, { passive: true });

  return {
    setMode(next: Mode) {
      mode = next;
      splitTo = next === "desarmar" ? Math.max(splitTo, 1) : 0;
      if (selected && next !== "girar") selected = null;
      if (model) fly(center, next === "desarmar" ? fit * 1.2 : fit * 1.04, next === "medidas" ? new THREE.Vector3().setFromSphericalCoords(1, 1.2, (holder.rotation.y || 0) + 0.45) : undefined);
    },
    setSplit(value: number) {
      splitTo = value;
      stage.wake();
    },
    /** Vuela hasta una parte, o vuelve a la vista general con null. */
    focus(id: string | null) {
      selected = id;
      if (!model) return;
      const at = id ? hotOf(id) : null;
      if (!at) return fly(center, fit);
      const out = at.clone().sub(center).setY((at.y - center.y) * 0.6);
      const now = camera.position.clone().sub(controls.target).normalize();
      const dir = out.normalize().multiplyScalar(1.1).add(now.multiplyScalar(0.55)).add(new THREE.Vector3(0, 0.28, 0.12)).normalize();
      fly(at.lerp(center, 0.12), fit * 0.5, dir);
    },
    zoom(step: number) {
      const d = THREE.MathUtils.clamp(controls.getDistance() * (step > 0 ? 0.72 : 1.38), controls.minDistance, controls.maxDistance);
      fly(controls.target.clone(), d);
    },
    turn(dx: number, dy = 0) {
      const s = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
      s.theta += dx;
      s.phi = THREE.MathUtils.clamp(s.phi + dy, 0.02, Math.PI - 0.02);
      fly(controls.target.clone(), s.radius, new THREE.Vector3().setFromSpherical(s));
    },
    reset() {
      selected = null;
      fly(center, fit, new THREE.Vector3().setFromSphericalCoords(1, 1.28, 0.12));
      controls.autoRotate = !still && mode === "girar";
    },
    dispose() {
      host.removeEventListener("wheel", wheel, { capture: true });
      host.removeEventListener("pointerdown", grab);
      host.removeEventListener("pointermove", pull);
      removeEventListener("pointerup", drop);
      removeEventListener("scroll", onScroll);
      controls.dispose();
      stage.dispose();
    },
  };
}
export type Viewer = ReturnType<typeof createViewer>;

/** Escala de grados impresa en la mesa. */
function dial() {
  const c = document.createElement("canvas");
  c.width = c.height = 1024;
  const x = c.getContext("2d")!;
  x.translate(512, 512);
  x.fillStyle = x.strokeStyle = "#5b6470";
  x.font = '500 24px "IBM Plex Mono", monospace';
  x.textAlign = "center";
  x.textBaseline = "middle";
  for (let d = 0; d < 360; d += 5) {
    x.save();
    x.rotate((d * Math.PI) / 180);
    const big = d % 45 === 0;
    x.lineWidth = big ? 4 : 2;
    x.globalAlpha = big ? 1 : 0.55;
    x.beginPath();
    x.moveTo(0, -498);
    x.lineTo(0, big ? -468 : -482);
    x.stroke();
    if (big) x.fillText(`${d}°`, 0, -446);
    x.restore();
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}
