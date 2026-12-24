'use client';

import { useEffect, useRef } from 'react';
import { Color, DirectionalLight, DoubleSide, Fog, HemisphereLight, Mesh, MeshStandardMaterial, PerspectiveCamera, Scene, WebGLRenderer } from 'three';
import type { SculptureId } from '@/content/archive';
import { getShape } from '@/lib/sculptures';
import { hasWebGL } from '@/lib/webgl';

const SIZE = { width: 916, height: 512 } as const;

interface Studio {
  renderer: WebGLRenderer;
  scene: Scene;
  camera: PerspectiveCamera;
  subject: Mesh;
}

function createStudio(canvas: HTMLCanvasElement): Studio {
  const renderer = new WebGLRenderer({ canvas, antialias: true });
  renderer.setSize(SIZE.width, SIZE.height, false);
  const scene = new Scene();
  scene.background = new Color('#040405');
  // Parts further away sink into the dark, which separates layers that face the same way.
  scene.fog = new Fog('#040405', 5, 10);
  const key = new DirectionalLight('#ffffff', 4.6);
  key.position.set(4, 5, 4);
  const edge = new DirectionalLight('#ffffff', 4);
  edge.position.set(-5, 1, -3);
  const subject = new Mesh(undefined, new MeshStandardMaterial({ color: '#c9c9cc', roughness: 0.42, metalness: 0.15, side: DoubleSide }));
  subject.rotation.set(0.12, 0.35, 0);
  scene.add(key, edge, new HemisphereLight('#8a8a92', '#050505', 0.35), subject);
  const camera = new PerspectiveCamera(30, SIZE.width / SIZE.height, 0.1, 50);
  camera.position.set(0, 0, 7.6);
  return { renderer, scene, camera, subject };
}

/** A still of the solid sculpture, as if photographed in a dark studio. Drawn once per sculpture. */
export function SculpturePicture({ id, className }: { id: SculptureId; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const studio = useRef<Studio | null>(null);

  useEffect(() => {
    if (!canvas.current || !hasWebGL()) return;
    const created = createStudio(canvas.current);
    studio.current = created;
    return () => {
      studio.current = null;
      (created.subject.material as MeshStandardMaterial).dispose();
      created.renderer.dispose();
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    getShape(id)
      .then((shape) => {
        const current = studio.current;
        if (cancelled || !current) return;
        current.subject.geometry = shape;
        current.renderer.render(current.scene, current.camera);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [id]);

  return <canvas ref={canvas} className={className} width={SIZE.width} height={SIZE.height} aria-hidden="true" />;
}
