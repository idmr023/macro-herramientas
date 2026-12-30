import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import type { ModelKind } from "@/lib/types";
import { createMaterials } from "./kit";
import { buildModel } from "./models";

export const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Estudio de luz: paneles blancos grandes que dibujan los reflejos del metal. */
function studio() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#4a5059");
  const panel = (w: number, h: number, at: [number, number, number], power: number, color = "#ffffff") => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
    m.position.set(...at);
    m.lookAt(0, 0, 0);
    scene.add(m);
  };
  panel(12, 7, [0, 11, 4], 7);
  panel(3.5, 12, [-11, 3, 5], 6);
  panel(2.5, 12, [11, 4, 3], 7);
  panel(9, 1.4, [0, 5, 12], 2.4);
  panel(16, 5, [0, 5, -12], 2.2, "#d6e4ff");
  panel(30, 30, [0, -9, 0], 0.55);
  return scene;
}

export type Stage = ReturnType<typeof createStage>;

/**
 * Escena base compartida por el catálogo y la ficha: renderer, luces, ciclo de dibujo.
 * Solo dibuja cuando el canvas está visible y `onFrame` pide seguir.
 */
export function createStage(canvas: HTMLCanvasElement, opts: { fov?: number; shadow?: number } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(opts.fov ?? 28, 1, 0.1, 200);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = studio();
  const env = pmrem.fromScene(envScene, 0.03).texture;
  pmrem.dispose();
  scene.environment = env;
  scene.environmentIntensity = 0.95;

  const key = new THREE.DirectionalLight("#ffffff", 2.1);
  key.position.set(-5, 13, 9);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.radius = 7;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.03;
  const reach = opts.shadow ?? 9;
  Object.assign(key.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 50 });
  scene.add(key, key.target);

  const mats = createMaterials();
  const built = new Map<string, THREE.Group>();

  let size = { w: 1, h: 1 };
  let onResize: (w: number, h: number) => void = () => {};
  const fit = () => {
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    size = { w, h };
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    onResize(w, h);
    wake();
  };

  let frame: (dt: number, t: number) => boolean | void = () => {};
  let raf = 0;
  let last = 0;
  let visible = true;
  let dead = false;
  const tick = (t: number) => {
    raf = 0;
    if (dead || !visible) return;
    const dt = Math.min((t - last) / 1000, 1 / 20);
    last = t;
    const more = frame(dt, t / 1000);
    renderer.render(scene, camera);
    if (more !== false) raf = requestAnimationFrame(tick);
  };
  function wake() {
    if (!raf && visible && !dead) {
      last = performance.now();
      raf = requestAnimationFrame(tick);
    }
  }

  const ro = new ResizeObserver(fit);
  ro.observe(canvas);
  fit();
  const io = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible) wake();
  });
  io.observe(canvas);

  return {
    renderer,
    scene,
    camera,
    key,
    mats,
    get size() {
      return size;
    },
    wake,
    onFrame: (f: typeof frame) => void (frame = f),
    onResize: (f: typeof onResize) => void ((onResize = f), fit()),
    /** Modelo procedural por tipo (se construye una sola vez por escena). */
    model(kind: ModelKind) {
      let m = built.get(kind);
      if (!m) built.set(kind, (m = buildModel(kind, mats)));
      return m;
    },
    dispose() {
      dead = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      for (const s of [scene, envScene])
        s.traverse((o) => {
          if (!(o instanceof THREE.Mesh)) return;
          o.geometry.dispose();
          for (const m of [o.material].flat()) {
            (m as THREE.MeshStandardMaterial).map?.dispose();
            m.dispose();
          }
        });
      Object.values(mats).forEach((m) => m.dispose());
      env.dispose();
      renderer.dispose();
    },
  };
}

/** Las calcomanías se dibujan en canvas: la tipografía tiene que estar lista antes. */
export const fontsReady = () =>
  Promise.all([document.fonts.load('700 40px "IBM Plex Sans"'), document.fonts.load('600 40px "IBM Plex Sans"'), document.fonts.load('500 40px "IBM Plex Mono"')]).catch(() => {});

/** Carga un GLB propio del producto y lo deja en la misma escala (1 = 10 cm) y apoyado en el piso. */
export async function loadGlb(url: string): Promise<THREE.Group> {
  const { scene } = await new GLTFLoader().loadAsync(url);
  const root = new THREE.Group();
  root.add(scene);
  scene.scale.setScalar(10); // glTF está en metros
  const box = new THREE.Box3().setFromObject(root);
  const c = box.getCenter(new THREE.Vector3());
  scene.position.set(-c.x, -box.min.y, -c.z);
  root.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = true;
    o.userData.home = o.position.clone();
  });
  root.userData.size = box.getSize(new THREE.Vector3());
  return root;
}
