"use client";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { MODEL_KINDS } from "@/lib/types";
import { POSE } from "@/three/models";
import { createStage, fontsReady } from "@/three/stage";

export default function Estudio({ only }: { only?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const kinds = MODEL_KINDS.filter((k) => !only || only.split(",").includes(k));
    const canvas = document.createElement("canvas");
    canvas.style.cssText = "width:480px;height:480px;position:fixed;left:-600px;top:0";
    document.body.append(canvas);
    let off = false;
    (async () => {
      await fontsReady();
      if (off) return;
      const stage = createStage(canvas);
      stage.onFrame(() => false);
      const holder = new THREE.Group();
      stage.scene.add(holder);
      for (const kind of kinds) {
        const model = stage.model(kind);
        holder.clear();
        holder.add(model);
        const size = model.userData.size as THREE.Vector3;
        model.position.y = -size.y / 2;
        holder.rotation.set(...POSE[kind]);
        const box = new THREE.Box3().setFromObject(holder, true);
        const c = box.getCenter(new THREE.Vector3());
        const s = box.getSize(new THREE.Vector3());
        const cam = stage.camera;
        const dist = (Math.max(s.x, s.y) * 0.56 + s.z * 0.1) / Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
        cam.position.set(c.x, c.y + dist * 0.24, c.z + dist + s.z / 2);
        cam.lookAt(c);
        stage.key.position.set(c.x - s.y, c.y + s.y * 2 + 4, c.z + s.z + 6);
        stage.key.target.position.copy(c);
        const reach = Math.max(s.x, s.y, s.z);
        Object.assign(stage.key.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, far: reach * 6 + 20 });
        stage.key.shadow.camera.updateProjectionMatrix();
        stage.renderer.render(stage.scene, cam);
        const img = new Image();
        img.dataset.kind = kind;
        img.width = img.height = 480;
        img.src = stage.renderer.domElement.toDataURL("image/webp", 0.9);
        await img.decode();
        ref.current?.append(img);
      }
      document.body.dataset.ready = "1";
      stage.dispose();
    })();
    return () => void (off = true);
  }, [only]);
  return <div ref={ref} style={{ display: "flex", flexWrap: "wrap", background: "#eef0f3" }} />;
}
