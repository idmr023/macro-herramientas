import * as THREE from "three";
import type { ModelKind } from "@/lib/types";
import { Builder, linkGeometry } from "./kit";
import { POSE } from "./models";
import { createStage, fontsReady, loadGlb, reducedMotion } from "./stage";

export type CraneItem = { id: number; kind: ModelKind; url: string };
type Events = {
  /** Cambió el equipo que está al frente (null si no cuelga ninguno). */
  onFocus: (id: number | null) => void;
  /** Tocaron el equipo que ya estaba al frente. */
  onOpen: (id: number) => void;
  onReady: () => void;
};

const RADIUS = 11.5; // la viga es un arco: los equipos del costado se alejan
const BEAM_Y = 3.15;
const FLOOR_Y = -3.05;
const CHAIN = 1.25;
const G = 26;
/** Con 8 o más equipos la viga da la vuelta completa: después del último viene el primero. */
export const LOOP_FROM = 8;
const mod = (a: number, n: number) => ((a % n) + n) % n;

type Rig = {
  id: number;
  arm: THREE.Group; // gira sobre el centro del arco
  pivot: THREE.Group; // punto de donde cuelga
  load: THREE.Group; // gancho + equipo
  spin: THREE.Group;
  hit: THREE.Mesh;
  mark: THREE.Mesh;
  rank: number;
  drop: number; // distancia del gancho al centro del equipo
  slot: number; // posición pedida
  pos: number; // posición actual (animada)
  shown: boolean;
  lift: number; // 0 = colgando, 1 = izado fuera de cuadro
  chain: number;
  swing: number;
  swingV: number;
  speed: number;
  yaw: number;
  ready: boolean;
};

const damp = (from: number, to: number, rate: number, dt: number) => to + (from - to) * Math.exp(-rate * dt);
const clamp = THREE.MathUtils.clamp;

/** Catálogo como puente grúa: cada equipo cuelga de su carro y se balancea de verdad al mover la viga. */
export function createCrane(canvas: HTMLCanvasElement, tags: Map<number, HTMLElement>, events: Events) {
  const stage = createStage(canvas, { fov: 27, shadow: 10 });
  const { scene, camera, mats, renderer } = stage;
  const still = reducedMotion();
  renderer.localClippingEnabled = true;
  scene.fog = new THREE.Fog("#f1f3f6", 15.5, 27);
  stage.key.position.set(-4, 14, 8);

  // ---------- estructura fija ----------
  class Arc extends THREE.Curve<THREE.Vector3> {
    getPoint(t: number, v = new THREE.Vector3()) {
      const a = (t - 0.5) * 3;
      return v.set(Math.sin(a) * RADIUS, 0, Math.cos(a) * RADIUS - RADIUS);
    }
  }
  const beamShape = new THREE.Shape();
  const profile = [[-0.3, 0.36], [0.3, 0.36], [0.3, 0.27], [0.055, 0.22], [0.055, -0.22], [0.3, -0.27], [0.3, -0.36], [-0.3, -0.36], [-0.3, -0.27], [-0.055, -0.22], [-0.055, 0.22], [-0.3, 0.27]];
  profile.forEach(([x, y], i) => (i ? beamShape.lineTo(y, x) : beamShape.moveTo(y, x)));
  const beam = new THREE.Mesh(new THREE.ExtrudeGeometry(beamShape, { steps: 260, extrudePath: new Arc(), bevelEnabled: false }), mats.blue);
  beam.position.y = BEAM_Y + 0.62;
  beam.castShadow = true;
  scene.add(beam);

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), new THREE.ShadowMaterial({ opacity: 0.2, color: "#0b1a33" }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = FLOOR_Y;
  floor.receiveShadow = true;
  scene.add(floor);

  // ---------- piezas repetidas ----------
  const clip = new THREE.Plane(new THREE.Vector3(0, -1, 0), BEAM_Y + 0.02);
  const chainMat = mats.steel.clone();
  chainMat.clippingPlanes = [clip];
  const chainGeo = (() => {
    const link = 0.2;
    const parts: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 24; i++) {
      const g = linkGeometry(link).clone();
      if (i % 2) g.rotateY(Math.PI / 2);
      g.translate(0, i * link * 0.72, 0);
      parts.push(g);
    }
    return mergeAll(parts);
  })();
  const trolley = (() => {
    const b = new Builder(mats);
    b.part("carro", [0, 0, 0]);
    b.box([0.95, 0.3, 0.62], "body", { at: [0, 0.18, 0], r: 0.08 });
    b.cyl(0.2, 0.5, "dark", { at: [-0.62, 0.2, 0], axis: "x" });
    for (const x of [-0.28, 0.28]) for (const z of [-0.36, 0.36]) b.cyl(0.13, 0.09, "steel", { at: [x, 0.42, z], axis: "z" });
    b.cyl(0.1, 0.14, "steel", { at: [0, 0, 0] });
    return b.finish();
  })();
  const hookGroup = (() => {
    const b = new Builder(mats);
    b.part("gancho", [0, 0, 0]);
    b.box([0.24, 0.3, 0.2], "blue", { at: [0, 0.52, 0], r: 0.06 });
    b.cyl(0.05, 0.14, "steel", { at: [0, 0.32, 0] });
    b.tube([[0, 0.28, 0], [0.01, 0.17, 0], [0.13, 0.06, 0], [0.13, -0.09, 0], [0.01, -0.16, 0], [-0.12, -0.1, 0], [-0.14, 0.02, 0]], 0.052, "dark", { tension: 0.5, seg: 48 });
    const g = b.finish();
    g.children[0].position.y -= 0.17; // el lazo del gancho queda en y=0
    return g;
  })();
  const slingMat = new THREE.MeshStandardMaterial({ color: "#f1c21b", roughness: 0.75 });

  const rigs = new Map<number, Rig>();
  const world = new THREE.Group();
  scene.add(world);

  function makeRig(item: CraneItem): Rig {
    const arm = new THREE.Group();
    const pivot = new THREE.Group();
    const load = new THREE.Group();
    const spin = new THREE.Group();
    arm.position.z = -RADIUS;
    pivot.position.set(0, BEAM_Y, RADIUS);
    const cart = trolley.clone();
    cart.position.set(0, BEAM_Y, RADIUS);
    const chain = new THREE.Mesh(chainGeo, chainMat);
    chain.position.y = 0.5;
    chain.castShadow = true;
    load.add(chain, hookGroup.clone(), spin);
    pivot.add(load);
    const hit = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ visible: false }));
    hit.userData.id = item.id;
    load.add(hit);

    const mark = new THREE.Mesh(new THREE.PlaneGeometry(3, 3), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false }));
    mark.rotation.x = -Math.PI / 2;
    mark.position.set(0, FLOOR_Y + 0.01, RADIUS);

    arm.add(cart, pivot, mark);
    arm.visible = false;
    world.add(arm);
    return {
      id: item.id, arm, pivot, load, spin, hit, mark, rank: 0, drop: 1.5, slot: 0, pos: 0, shown: false, lift: 1, chain: CHAIN,
      swing: 0, swingV: 0, speed: 0, yaw: 0, ready: false,
    };
  }

  /** Cuelga el equipo: lo escala, busca con rayos dónde apoyar las eslingas y mide su caja. */
  function hang(rig: Rig, kind: ModelKind, model: THREE.Group) {
    const pose = new THREE.Group();
    pose.rotation.set(...POSE[kind]);
    pose.add(model);
    const box = new THREE.Box3().setFromObject(pose, true);
    const size = box.getSize(new THREE.Vector3());
    const biggest = Math.max(size.x, size.y, size.z);
    // Todos se ven bien, pero un generador sigue siendo algo más grande que un nivel láser.
    const scale = (2.75 / Math.max(size.x * 0.82, size.y)) * clamp((biggest / 6) ** 0.14, 0.82, 1.12);

    const ray = new THREE.Raycaster();
    const top = (side: number) => {
      let best: THREE.Vector3 | undefined;
      for (const k of [0.2, 0.26, 0.32])
        for (const t of [0.5, 0.42, 0.58, 0.34, 0.66, 0.25, 0.75]) {
          ray.set(new THREE.Vector3(cx + size.x * k * side, box.max.y + 5, box.min.z + size.z * t), new THREE.Vector3(0, -1, 0));
          const p = ray.intersectObject(pose, true)[0]?.point;
          if (p && (!best || p.y > best.y + size.y * 0.02)) best = p;
        }
      return best;
    };
    pose.updateWorldMatrix(true, true);
    const cx = (box.min.x + box.max.x) / 2;
    const lone = kind === "tecle";
    const grips = lone ? [] : ([-1, 1].map(top).filter(Boolean) as THREE.Vector3[]);
    const anchor = new THREE.Vector3(cx, box.max.y, (box.min.z + box.max.z) / 2);
    const gap = lone ? -0.12 : 0.62;

    pose.scale.setScalar(scale);
    pose.position.copy(anchor).multiplyScalar(-scale).setY(-anchor.y * scale - gap);
    rig.spin.add(pose);
    if (grips.length === 2)
      for (const g of grips) {
        const end = g.multiplyScalar(scale).add(pose.position);
        end.y -= 0.03;
        const curve = new THREE.LineCurve3(new THREE.Vector3(0, -0.02, 0), end);
        const strap = new THREE.Mesh(new THREE.TubeGeometry(curve, 1, 0.034, 8), slingMat);
        strap.castShadow = true;
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.022, 8, 20), mats.steel);
        ring.position.copy(end);
        rig.spin.add(strap, ring);
      }
    const h = size.y * scale;
    rig.drop = gap + h / 2;
    rig.hit.scale.set(Math.max(size.x * scale, 1), h + gap, Math.max(size.z * scale, 1));
    rig.hit.position.y = -(gap + h) / 2;
    // La cadena se acorta en los equipos altos para que ninguno toque el piso.
    rig.chain = clamp(BEAM_Y - FLOOR_Y - 0.55 - gap - h, 0.55, 1.55);
    rig.ready = true;
    rig.lift = still ? 0 : 1;
  }

  function paintMark(rig: Rig, rank: number) {
    if (rig.rank === rank) return;
    rig.rank = rank;
    const c = document.createElement("canvas");
    c.width = c.height = 512;
    const x = c.getContext("2d")!;
    x.strokeStyle = "#0f62fe";
    x.lineWidth = 7;
    x.globalAlpha = 0.55;
    x.beginPath();
    x.arc(256, 256, 236, 0, Math.PI * 2);
    x.stroke();
    x.setLineDash([26, 22]);
    x.lineWidth = 3;
    x.beginPath();
    x.arc(256, 256, 212, 0, Math.PI * 2);
    x.stroke();
    x.globalAlpha = 0.9;
    x.fillStyle = "#0f62fe";
    x.font = '600 150px "IBM Plex Mono", monospace';
    x.textAlign = "center";
    x.textBaseline = "middle";
    x.fillText(String(rank), 256, 356);
    const mat = rig.mark.material as THREE.MeshBasicMaterial;
    mat.map?.dispose();
    mat.map = new THREE.CanvasTexture(c);
    mat.map.colorSpace = THREE.SRGBColorSpace;
    mat.map.anisotropy = 8;
    mat.needsUpdate = true;
  }

  // ---------- estado de la viga ----------
  let order: number[] = [];
  let focus = 0; // posición continua
  let focusV = 0;
  let target = 0;
  let dragging = false;
  let step = 4.3 / RADIUS;
  let focusedId: number | null | undefined;
  let hover: number | null = null;
  let opening: { id: number; t: number; done: () => void } | null = null;
  const pointer = { x: 0, y: 0 };
  const queue: CraneItem[] = [];
  let base = { z: 13, y: 0.1 };
  const loops = () => order.length >= LOOP_FROM;
  const indexOf = (at: number) => (loops() ? mod(Math.round(at), order.length) : clamp(Math.round(at), 0, order.length - 1));

  stage.onResize((w, h) => {
    const aspect = w / h;
    // En pantallas angostas el equipo ocupa el ancho y los vecinos asoman por los bordes.
    const need = Math.max(7.9, 4.1 / aspect);
    base = { z: need / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), y: 0.16 };
    step = (aspect < 0.95 ? 3.35 : 4.3) / RADIUS;
    (scene.fog as THREE.Fog).near = base.z + 1.8;
    (scene.fog as THREE.Fog).far = base.z + 13;
  });

  const announce = () => {
    const id = order[indexOf(target)] ?? null;
    if (id !== focusedId) events.onFocus((focusedId = id));
  };

  function go(index: number) {
    target = loops() ? index : clamp(index, 0, Math.max(order.length - 1, 0));
    announce();
    stage.wake();
  }

  /** La vuelta más corta hasta esa posición de la lista. */
  const nearest = (index: number) => (loops() ? index + order.length * Math.round((focus - index) / order.length) : index);

  function setOrder(ids: number[], stay = focusedId) {
    const keep = stay != null && ids.includes(stay) ? ids.indexOf(stay) : 0;
    const first = order.length === 0;
    if (loops()) focus = mod(focus, order.length);
    order = ids;
    for (const rig of rigs.values()) {
      const slot = ids.indexOf(rig.id);
      const wasShown = rig.shown;
      rig.shown = slot >= 0;
      if (slot >= 0) {
        rig.slot = slot;
        // Los que recién bajan aparecen directo en su sitio; los demás viajan por la viga.
        if (!wasShown || first) rig.pos = slot;
        paintMark(rig, slot + 1);
      }
    }
    target = nearest(keep);
    if (first || still) focus = target;
    announce();
    stage.wake();
  }

  const around = (d: number) => (loops() ? mod(d + order.length / 2, order.length) - order.length / 2 : d);
  const away = (id: number) => Math.abs(around((rigs.get(id)?.slot ?? 99) - target));
  const tagPoint = new THREE.Vector3();
  let clock = 0;

  stage.onFrame((dt) => {
    clock += dt;
    // Construye un modelo por cuadro, empezando por los visibles, para no congelar la página.
    const next = queue.sort((a, b) => away(a.id) - away(b.id)).shift();
    if (next) {
      const rig = rigs.get(next.id)!;
      if (next.url) loadGlb(next.url).then((m) => hang(rig, next.kind, m), () => hang(rig, next.kind, stage.model(next.kind).clone())).finally(stage.wake);
      else hang(rig, next.kind, stage.model(next.kind).clone());
    }

    if (!dragging) {
      if (still) focus = target;
      else {
        // Resorte críticamente amortiguado hacia el equipo elegido.
        const k = 34;
        focusV += ((target - focus) * k - focusV * 2 * Math.sqrt(k)) * dt;
        focus += focusV * dt;
      }
    }

    let moving = Math.abs(target - focus) > 0.001 || Math.abs(focusV) > 0.001;
    for (const rig of rigs.values()) {
      const before = rig.pos;
      rig.pos = still ? rig.slot : damp(rig.pos, rig.slot, 3.4, dt);
      const travelling = Math.abs(rig.pos - rig.slot) > 0.12;
      const goal = !rig.ready || !rig.shown ? 1 : travelling ? 0.34 : 0;
      rig.lift = still ? goal : damp(rig.lift, goal, goal ? 5 : 3.6, dt);

      const angle = around(rig.pos - focus) * step;
      rig.arm.visible = rig.ready && rig.lift < 0.985 && Math.abs(angle) < 1.35;
      rig.arm.rotation.y = angle;

      // Péndulo: lo empuja la aceleración del carro sobre la viga.
      const speed = ((rig.pos - before) / Math.max(dt, 1e-3) - (dragging || !still ? focusV : 0)) * step * RADIUS;
      const accel = clamp((speed - rig.speed) / Math.max(dt, 1e-3), -90, 90);
      rig.speed = speed;
      const length = Math.max(rig.chain + rig.drop, 1);
      if (!still) {
        rig.swingV += (-(G / length) * Math.sin(rig.swing) - (accel / length) * 0.62 - rig.swingV * 1.35) * dt;
        rig.swing = clamp(rig.swing + rig.swingV * dt, -0.62, 0.62);
      }
      rig.pivot.rotation.z = rig.swing;

      const front = rig.id === focusedId;
      const reach = rig.chain * (1 - rig.lift) + (front ? 0.1 : 0) - rig.lift * 5.4;
      const drop = opening?.id === rig.id ? opening.t * 0.5 : 0;
      rig.load.position.y = -Math.max(reach, -6) - drop;
      const lean = front ? pointer.x * 0.5 : 0;
      const wander = still ? 0 : Math.sin(clock * 0.5 + rig.id * 1.7) * 0.1;
      rig.yaw = damp(rig.yaw, wander + lean + (rig.id === hover ? 0.22 : 0), 4, dt);
      rig.spin.rotation.y = rig.yaw;

      (rig.mark.material as THREE.MeshBasicMaterial).opacity = (1 - clamp(rig.lift * 2.5, 0, 1)) * (front ? 1 : 0.42);
      if (Math.abs(rig.swingV) > 0.002 || travelling || Math.abs(rig.lift - goal) > 0.004) moving = true;

      const tag = tags.get(rig.id);
      if (tag) {
        const show = rig.arm.visible && !front && rig.lift < 0.2 && Math.abs(angle) < 0.95 && !opening;
        if (show) {
          tagPoint.set(0, FLOOR_Y + 0.3, RADIUS).applyMatrix4(rig.arm.matrixWorld).project(camera);
          const { w, h } = stage.size;
          const px = (tagPoint.x * 0.5 + 0.5) * w;
          tag.style.transform = `translate(-50%, 0) translate(${px.toFixed(1)}px, ${((-tagPoint.y * 0.5 + 0.5) * h).toFixed(1)}px)`;
          const half = tag.offsetWidth / 2;
          tag.dataset.on = px - half > 4 && px + half < w - 4 ? "1" : "0";
        } else tag.dataset.on = "0";
      }
    }

    if (opening) {
      opening.t = Math.min(opening.t + dt / 0.55, 1);
      if (opening.t === 1) {
        const { done } = opening;
        opening.t = 1.0001;
        done();
      }
      moving = true;
    }
    const zoom = opening ? THREE.MathUtils.smootherstep(Math.min(opening.t, 1), 0, 1) : 0;
    camera.position.set(pointer.x * 0.55 * (still ? 0 : 1), base.y + 0.55 - pointer.y * 0.25 * (still ? 0 : 1), base.z - zoom * 4.2);
    camera.lookAt(0, base.y - zoom * 0.35, 0);

    return !still || moving || queue.length > 0;
  });

  // ---------- control ----------
  const ray = new THREE.Raycaster();
  const pick = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
    const boxes = [...rigs.values()].filter((x) => x.arm.visible && x.shown).map((x) => x.hit);
    return (ray.intersectObjects(boxes, false)[0]?.object.userData.id as number | undefined) ?? null;
  };
  let start: { x: number; y: number; focus: number; at: number; px: number; moved: boolean } | null = null;

  const down = (e: PointerEvent) => {
    if (e.button || opening) return;
    start = { x: e.clientX, y: e.clientY, focus, at: performance.now(), px: e.clientX, moved: false };
  };
  const move = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    if (e.pointerType === "mouse") {
      pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      pointer.y = ((e.clientY - r.top) / r.height) * 2 - 1;
    }
    if (!start) {
      hover = e.pointerType === "mouse" ? pick(e) : null;
      canvas.style.cursor = hover === null ? "grab" : "pointer";
      return;
    }
    const dx = e.clientX - start.x;
    if (!start.moved && Math.abs(dx) > 6) {
      start.moved = dragging = true;
      canvas.setPointerCapture(e.pointerId);
      canvas.style.cursor = "grabbing";
    }
    if (!start.moved) return;
    const perItem = (r.height / (base.z * 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)))) * step * RADIUS;
    let to = start.focus - dx / perItem;
    const max = Math.max(order.length - 1, 0);
    if (!loops()) {
      if (to < 0) to *= 0.3;
      if (to > max) to = max + (to - max) * 0.3;
    }
    const t = performance.now();
    const dt = Math.max((t - start.at) / 1000, 1 / 240);
    focusV = focusV * 0.6 + ((to - focus) / dt) * 0.4;
    start.at = t;
    focus = to;
    const near = loops() ? Math.round(to) : clamp(Math.round(to), 0, max);
    if (near !== target) {
      target = near;
      announce();
    }
    stage.wake();
  };
  const up = (e: PointerEvent) => {
    if (!start) return;
    const { moved, at } = start;
    start = null;
    dragging = false;
    canvas.style.cursor = "grab";
    if (moved) {
      // Si soltó con el dedo quieto, no hay impulso que continuar.
      focusV = performance.now() - at > 90 ? 0 : clamp(focusV, -9, 9);
      return go(Math.round(focus + focusV * 0.16));
    }
    if (e.type === "pointercancel") return;
    const id = pick(e);
    if (id === null) return;
    if (id === focusedId) events.onOpen(id);
    else go(nearest(order.indexOf(id)));
  };
  const leave = () => {
    pointer.x = pointer.y = 0;
    hover = null;
  };
  // Solo captura el gesto horizontal; el vertical sigue bajando la página.
  let wheelSum = 0;
  let wheelAt = 0;
  const wheel = (e: WheelEvent) => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault();
    const t = performance.now();
    if (t - wheelAt > 260) wheelSum = 0;
    wheelAt = t;
    wheelSum += e.deltaX;
    if (Math.abs(wheelSum) > 70) {
      go(Math.round(target) + Math.sign(wheelSum));
      wheelSum = 0;
    }
  };
  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", up);
  canvas.addEventListener("pointerleave", leave);
  canvas.addEventListener("wheel", wheel, { passive: false });

  return {
    async load(items: CraneItem[], ids: number[], startAt?: number) {
      await fontsReady();
      for (const item of items) {
        rigs.set(item.id, makeRig(item));
        queue.push(item);
      }
      // Al volver de una ficha, la viga retoma el equipo que se estaba viendo.
      setOrder(ids, startAt);
      events.onReady();
    },
    setOrder: (ids: number[]) => setOrder(ids),
    go: (index: number) => go(nearest(index)),
    move: (delta: number) => go(Math.round(target) + delta),
    /** Baja el equipo y acerca la cámara antes de cambiar de página. */
    open(id: number) {
      if (still) return Promise.resolve();
      return new Promise<void>((done) => {
        opening = { id, t: 0, done };
        stage.wake();
      });
    },
    dispose() {
      canvas.removeEventListener("wheel", wheel);
      chainMat.dispose();
      stage.dispose();
    },
  };
}
export type Crane = ReturnType<typeof createCrane>;

function mergeAll(parts: THREE.BufferGeometry[]) {
  const total = parts.reduce((n, g) => n + g.attributes.position.count, 0);
  const pos = new Float32Array(total * 3);
  const nor = new Float32Array(total * 3);
  const index: number[] = [];
  let v = 0;
  for (const g of parts) {
    pos.set(g.attributes.position.array, v * 3);
    nor.set(g.attributes.normal.array, v * 3);
    const own = g.index;
    if (own) for (let i = 0; i < own.count; i++) index.push(own.getX(i) + v);
    v += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  out.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  out.setIndex(index);
  return out;
}
