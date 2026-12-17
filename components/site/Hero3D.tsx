"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";

/* An on-brand 3D "Orbit" scene: a warm glowing core, tilted orbiting rings with
   travelling satellites, and a slow drift of warm particles. Mouse adds gentle
   parallax. Honors prefers-reduced-motion (renders a calm near-static frame).
   Plain three.js (no React reconciler) for reliability + a light bundle. */
export default function Hero3D() {
  const mountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
    camera.position.set(0, 0.6, 7);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x000000, 0);
    mount.appendChild(renderer.domElement);

    // --- lights ---
    scene.add(new THREE.AmbientLight(0xfff0e6, 0.55));
    const key = new THREE.PointLight(0xffb27a, 2.2, 50);
    key.position.set(5, 4, 6);
    scene.add(key);
    const rim = new THREE.PointLight(0x7fb0c6, 1.1, 50);
    rim.position.set(-6, -2, 2);
    scene.add(rim);

    // group that holds everything (for parallax)
    const world = new THREE.Group();
    scene.add(world);

    // --- glowing core ---
    const core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.25, 4),
      new THREE.MeshStandardMaterial({
        color: 0xd6744a,
        emissive: 0xc85c32,
        emissiveIntensity: 0.55,
        roughness: 0.35,
        metalness: 0.2,
        flatShading: true,
      }),
    );
    world.add(core);

    // faint wire shell around the core
    const shell = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.75, 1),
      new THREE.MeshBasicMaterial({ color: 0xe2b07a, wireframe: true, transparent: true, opacity: 0.18 }),
    );
    world.add(shell);

    // --- orbit rings + satellites ---
    const ringDefs = [
      { r: 2.6, tilt: 1.15, color: 0xd6744a, speed: 0.55, sat: 0xe8915f },
      { r: 3.4, tilt: -0.6, color: 0xe2b07a, speed: -0.4, sat: 0xf0c48a },
      { r: 4.2, tilt: 0.5, color: 0x5c879b, speed: 0.3, sat: 0x8fb4c6 },
    ];
    const satellites: { mesh: THREE.Mesh; r: number; speed: number; phase: number; tilt: number }[] = [];

    ringDefs.forEach((d, i) => {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(d.r, 0.012, 16, 160),
        new THREE.MeshBasicMaterial({ color: d.color, transparent: true, opacity: 0.4 }),
      );
      ring.rotation.x = Math.PI / 2 + d.tilt;
      world.add(ring);

      const sat = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 24, 24),
        new THREE.MeshStandardMaterial({
          color: d.sat,
          emissive: d.sat,
          emissiveIntensity: 0.6,
          roughness: 0.4,
        }),
      );
      world.add(sat);
      satellites.push({ mesh: sat, r: d.r, speed: d.speed, phase: i * 2.1, tilt: d.tilt });
    });

    // --- particle drift ---
    const COUNT = 900;
    const positions = new Float32Array(COUNT * 3);
    for (let i = 0; i < COUNT; i++) {
      const rad = 5 + Math.random() * 9;
      const theta = Math.random() * Math.PI * 2;
      const y = (Math.random() - 0.5) * 10;
      positions[i * 3] = Math.cos(theta) * rad;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = Math.sin(theta) * rad - 3;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const particles = new THREE.Points(
      pGeo,
      new THREE.PointsMaterial({
        color: 0xf6ddd0,
        size: 0.045,
        transparent: true,
        opacity: 0.6,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    scene.add(particles);

    // --- resize ---
    function resize() {
      if (!mount) return;
      const w = mount.clientWidth;
      const h = mount.clientHeight;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(mount);

    // --- mouse parallax ---
    let targetX = 0;
    let targetY = 0;
    function onMove(e: PointerEvent) {
      const nx = (e.clientX / window.innerWidth) * 2 - 1;
      const ny = (e.clientY / window.innerHeight) * 2 - 1;
      targetX = nx * 0.35;
      targetY = ny * 0.22;
    }
    window.addEventListener("pointermove", onMove);

    // --- animate ---
    const clock = new THREE.Clock();
    let raf = 0;
    function frame() {
      const t = clock.getElapsedTime();
      const speedScale = reduce ? 0.15 : 1;

      core.rotation.y = t * 0.15 * speedScale;
      core.rotation.x = Math.sin(t * 0.2) * 0.15 * speedScale;
      shell.rotation.y = -t * 0.08 * speedScale;
      shell.rotation.z = t * 0.05 * speedScale;

      satellites.forEach((s) => {
        const a = t * s.speed * speedScale + s.phase;
        const x = Math.cos(a) * s.r;
        const z = Math.sin(a) * s.r;
        // apply ring tilt around x-axis
        const y = z * Math.sin(s.tilt);
        const zz = z * Math.cos(s.tilt);
        s.mesh.position.set(x, y, zz);
      });

      particles.rotation.y = t * 0.02 * speedScale;

      // ease parallax
      world.rotation.y += (targetX - world.rotation.y) * 0.04;
      world.rotation.x += (targetY - world.rotation.x) * 0.04;

      renderer.render(scene, camera);
      raf = requestAnimationFrame(frame);
    }
    frame();

    // --- cleanup ---
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("pointermove", onMove);
      renderer.dispose();
      pGeo.dispose();
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
        const mat = (m as THREE.Mesh).material;
        if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
        else if (mat) (mat as THREE.Material).dispose();
      });
      if (renderer.domElement.parentNode === mount) mount.removeChild(renderer.domElement);
    };
  }, []);

  return <div ref={mountRef} className="absolute inset-0" aria-hidden="true" />;
}
