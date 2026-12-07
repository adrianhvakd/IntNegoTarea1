import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { cn } from "@/lib/utils";
import type { Pca3DData } from "@/types/audit";

interface DataSpace3DProps {
  mode: "idle" | "audit";
  pca3d?: Pca3DData;
  onWebGLError?: () => void;
  heightClass?: string;
}

interface HoveredNode {
  rowNum: number;
  status: string;
  x: number;
  y: number;
}

function normalizeCoordinates(pca3d: Pca3DData): { x: number; y: number; z: number }[] {
  const n = pca3d.x.length;
  if (n === 0) return [];

  let minX = Infinity, maxX = -Infinity;
  let minY = Infinity, maxY = -Infinity;
  let minZ = Infinity, maxZ = -Infinity;

  for (let i = 0; i < n; i++) {
    if (pca3d.x[i] < minX) minX = pca3d.x[i];
    if (pca3d.x[i] > maxX) maxX = pca3d.x[i];
    if (pca3d.y[i] < minY) minY = pca3d.y[i];
    if (pca3d.y[i] > maxY) maxY = pca3d.y[i];
    if (pca3d.z[i] < minZ) minZ = pca3d.z[i];
    if (pca3d.z[i] > maxZ) maxZ = pca3d.z[i];
  }

  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const cz = (minZ + maxZ) / 2;
  const span = Math.max(maxX - minX, maxY - minY, maxZ - minZ, 1e-4);
  const scale = 6.8 / span;

  const out: { x: number; y: number; z: number }[] = [];
  for (let i = 0; i < n; i++) {
    out.push({
      x: (pca3d.x[i] - cx) * scale,
      y: (pca3d.y[i] - cy) * scale,
      z: (pca3d.z[i] - cz) * scale,
    });
  }
  return out;
}

export function DataSpace3D({
  mode,
  pca3d,
  onWebGLError,
  heightClass = "h-[370px]",
}: DataSpace3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);
  const [hovered, setHovered] = useState<HoveredNode | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer | null = null;
    let frameId = 0;
    let resizeObserver: ResizeObserver | null = null;
    let controls: OrbitControls | null = null;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#09090b");
    scene.fog = new THREE.FogExp2("#09090b", 0.045);

    const width = Math.max(container.clientWidth, 300);
    const height = Math.max(container.clientHeight, 260);

    const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 100);
    camera.position.set(mode === "idle" ? 4.4 : 6.4, mode === "idle" ? 2.8 : 4.2, mode === "idle" ? 5.2 : 6.8);

    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: "high-performance",
      });
      const gl = renderer.getContext();
      if (!gl) {
        throw new Error("WebGL context unavailable");
      }
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height);
      container.innerHTML = "";
      container.appendChild(renderer.domElement);
    } catch {
      if (renderer) {
        renderer.dispose();
      }
      setWebglFailed(true);
      onWebGLError?.();
      return;
    }

    setWebglFailed(false);

    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.minDistance = 2.5;
    controls.maxDistance = 18;
    controls.autoRotate = mode === "idle";
    controls.autoRotateSpeed = 0.65;

    // Lighting
    const ambient = new THREE.AmbientLight("#ffffff", 0.75);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight("#e4e4e7", 1.2);
    keyLight.position.set(6, 10, 8);
    scene.add(keyLight);

    const rimLight = new THREE.PointLight("#10b981", 1.1, 24);
    rimLight.position.set(-5, 3, -5);
    scene.add(rimLight);

    // Subtle dark reference grid
    const grid = new THREE.GridHelper(12, 16, "#27272a", "#18181b");
    grid.position.y = mode === "idle" ? -1.8 : -3.8;
    scene.add(grid);

    const pickableMeshes: THREE.Mesh[] = [];
    const threatMeshes: THREE.Mesh[] = [];

    let idleCore: THREE.Mesh | null = null;
    let idleInner: THREE.Mesh | null = null;
    let idleParticles: THREE.Points | null = null;

    if (mode === "idle" || !pca3d || pca3d.x.length === 0) {
      // Neural Scan Core
      const coreGeo = new THREE.IcosahedronGeometry(1.45, 1);
      const coreMat = new THREE.MeshBasicMaterial({
        color: "#10b981",
        wireframe: true,
        transparent: true,
        opacity: 0.78,
      });
      idleCore = new THREE.Mesh(coreGeo, coreMat);
      scene.add(idleCore);

      const innerGeo = new THREE.OctahedronGeometry(0.68, 0);
      const innerMat = new THREE.MeshStandardMaterial({
        color: "#064e3b",
        emissive: "#10b981",
        emissiveIntensity: 0.45,
        roughness: 0.35,
        metalness: 0.4,
      });
      idleInner = new THREE.Mesh(innerGeo, innerMat);
      scene.add(idleInner);

      const particleCount = 140;
      const positions = new Float32Array(particleCount * 3);
      for (let i = 0; i < particleCount; i++) {
        const theta = (i * 2.39996) % (Math.PI * 2);
        const radius = 2.2 + ((i * 17) % 100) / 42;
        const yOff = (((i * 31) % 100) / 100 - 0.5) * 3.2;
        positions[i * 3] = Math.cos(theta) * radius;
        positions[i * 3 + 1] = yOff;
        positions[i * 3 + 2] = Math.sin(theta) * radius;
      }
      const partGeo = new THREE.BufferGeometry();
      partGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      const partMat = new THREE.PointsMaterial({
        color: "#10b981",
        size: 0.045,
        transparent: true,
        opacity: 0.55,
      });
      idleParticles = new THREE.Points(partGeo, partMat);
      scene.add(idleParticles);
    } else {
      // Audited 3D PCA cloud
      const coords = normalizeCoordinates(pca3d);
      const pureGeo = new THREE.SphereGeometry(0.11, 14, 14);
      const threatGeo = new THREE.OctahedronGeometry(0.2, 0);

      const pureMat = new THREE.MeshStandardMaterial({
        color: "#10b981",
        emissive: "#065f46",
        emissiveIntensity: 0.65,
        roughness: 0.25,
        metalness: 0.2,
      });

      const threatMat = new THREE.MeshStandardMaterial({
        color: "#ef4444",
        emissive: "#991b1b",
        emissiveIntensity: 0.9,
        roughness: 0.2,
        metalness: 0.3,
      });

      const axesHelper = new THREE.AxesHelper(3.8);
      (axesHelper.material as THREE.Material).transparent = true;
      (axesHelper.material as THREE.Material).opacity = 0.3;
      scene.add(axesHelper);

      for (let i = 0; i < coords.length; i++) {
        const st = pca3d.status[i] ?? "Puro";
        const isThreat = st !== "Puro";
        const mesh = new THREE.Mesh(
          isThreat ? threatGeo : pureGeo,
          isThreat ? threatMat : pureMat
        );
        mesh.position.set(coords[i].x, coords[i].y, coords[i].z);
        mesh.userData = {
          rowNum: pca3d.row_num[i],
          status: st,
        };
        scene.add(mesh);
        pickableMeshes.push(mesh);
        if (isThreat) {
          threatMeshes.push(mesh);
        }
      }
    }

    // Raycaster hover inspection in audit mode
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    const handlePointerMove = (e: PointerEvent) => {
      if (!renderer || pickableMeshes.length === 0) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(pickableMeshes, false);
      if (hits.length > 0) {
        const hit = hits[0].object;
        setHovered({
          rowNum: Number(hit.userData.rowNum),
          status: String(hit.userData.status),
          x: e.clientX - rect.left,
          y: e.clientY - rect.top,
        });
        renderer.domElement.style.cursor = "pointer";
      } else {
        setHovered(null);
        renderer.domElement.style.cursor = "grab";
      }
    };

    const handlePointerLeave = () => {
      setHovered(null);
    };

    if (mode === "audit" && renderer) {
      renderer.domElement.addEventListener("pointermove", handlePointerMove);
      renderer.domElement.addEventListener("pointerleave", handlePointerLeave);
    }

    resizeObserver = new ResizeObserver((entries) => {
      if (!renderer || entries.length === 0) return;
      const { width: w, height: h } = entries[0].contentRect;
      if (w <= 0 || h <= 0) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    const clock = new THREE.Clock();

    const animateLoop = () => {
      frameId = requestAnimationFrame(animateLoop);
      const elapsed = clock.getElapsedTime();

      if (idleCore) {
        idleCore.rotation.y = elapsed * 0.28;
        idleCore.rotation.x = Math.sin(elapsed * 0.35) * 0.18;
      }
      if (idleInner) {
        idleInner.rotation.y = -elapsed * 0.52;
        idleInner.rotation.z = elapsed * 0.31;
      }
      if (idleParticles) {
        idleParticles.rotation.y = elapsed * 0.08;
      }

      if (threatMeshes.length > 0) {
        const pulse = 1.0 + Math.sin(elapsed * 3.4) * 0.14;
        for (let i = 0; i < threatMeshes.length; i++) {
          const m = threatMeshes[i];
          m.scale.setScalar(pulse);
          m.rotation.y = elapsed * 1.1 + i * 0.3;
        }
      }

      controls?.update();
      renderer?.render(scene, camera);
    };
    animateLoop();

    return () => {
      cancelAnimationFrame(frameId);
      resizeObserver?.disconnect();
      if (renderer) {
        renderer.domElement.removeEventListener("pointermove", handlePointerMove);
        renderer.domElement.removeEventListener("pointerleave", handlePointerLeave);
      }
      controls?.dispose();

      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            for (const mat of obj.material) mat.dispose();
          } else {
            obj.material.dispose();
          }
        }
      });

      if (renderer) {
        renderer.dispose();
        if (renderer.domElement.parentElement === container) {
          container.removeChild(renderer.domElement);
        }
      }
    };
  }, [mode, pca3d, onWebGLError]);

  if (webglFailed) {
    return null;
  }

  return (
    <div className={cn("relative w-full overflow-hidden rounded-lg border border-border bg-[#09090b]", heightClass)}>
      <div ref={containerRef} className="size-full" />

      {hovered && (
        <div
          className="pointer-events-none absolute z-10 rounded-md border border-border bg-[#121215]/95 px-2.5 py-1.5 font-mono text-[11px] text-foreground shadow-md"
          style={{
            left: Math.min(hovered.x + 12, 360),
            top: Math.max(hovered.y - 36, 10),
          }}
        >
          <span className="font-semibold">Fila #{hovered.rowNum}</span>
          {" · "}
          <span className={hovered.status === "Puro" ? "text-[#10b981]" : "text-[#ef4444]"}>
            {hovered.status}
          </span>
        </div>
      )}

      <div className="pointer-events-none absolute inset-x-3 bottom-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
        {mode === "idle" ? (
          <span className="rounded bg-[#121215]/85 px-2 py-0.5 font-mono text-[#10b981]">
            Núcleo de Escaneo Neuronal · En espera de dataset
          </span>
        ) : (
          <div className="flex items-center gap-3 rounded bg-[#121215]/90 px-2.5 py-1 font-mono">
            <span className="inline-flex items-center gap-1.5 text-[#10b981]">
              <span className="size-2 rounded-full bg-[#10b981]" />
              Puro
            </span>
            <span className="inline-flex items-center gap-1.5 text-[#ef4444]">
              <span className="size-2 rotate-45 bg-[#ef4444]" />
              Envenenado / Corrupto
            </span>
          </div>
        )}
        <span className="hidden rounded bg-[#121215]/85 px-2 py-0.5 font-mono sm:inline-block">
          Arrastra para rotar · Rueda para zoom
        </span>
      </div>
    </div>
  );
}
