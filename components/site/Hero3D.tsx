"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";

/* The Orbit mark, alive: a marigold planet with slow cloud bands, and Orbit's tools circling
   it as moons you can click. Moving the mouse tilts it a little; pointing at a moon holds
   everything still. Draws one still frame for people who ask for less motion, and nothing at
   all if the browser has no 3D: the page reads fine without it. */

const MOONS = [
  { name: "Study", href: "/chat#study", color: 0x7ac5a1, ring: 0, at: 2.75, size: 0.1 },
  { name: "Research", href: "/chat#research", color: 0x7bc6d3, ring: 1, at: 0.75, size: 0.12 },
  { name: "Code", href: "/chat#code", color: 0xffffff, ring: 1, at: 3.9, size: 0.09 },
  { name: "Marketing", href: "/marketing", color: 0x5d7dea, ring: 2, at: 5.35, size: 0.15 },
  { name: "Images", href: "/image", color: 0xffdd8f, ring: 2, at: 2.2, size: 0.11 },
];
const RINGS = [
  { r: 1.62, speed: 0.1 },
  { r: 2.2, speed: 0.07 },
  { r: 2.85, speed: 0.05 },
];

const PLANET_VERTEX = `
varying vec3 vPos; varying vec3 vNormalV;
void main() {
  vPos = normalize(position);
  vNormalV = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const PLANET_FRAGMENT = `
varying vec3 vPos; varying vec3 vNormalV;
uniform float uTime;
float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { return noise(p) * 0.55 + noise(p * 2.1) * 0.28 + noise(p * 4.3) * 0.17; }
void main() {
  vec3 p = vPos;
  float swirl = fbm(vec3(p.x * 2.2 + uTime * 0.05, p.y * 5.0, p.z * 2.2 - uTime * 0.03));
  float band = p.y * 7.5 + swirl * 2.6;
  float a = 0.5 + 0.5 * sin(band);
  float b = 0.5 + 0.5 * sin(band * 1.9 + 1.3 + swirl * 2.0);
  vec3 color = mix(vec3(0.94, 0.56, 0.10), vec3(1.0, 0.70, 0.17), smoothstep(0.05, 0.7, a));
  color = mix(color, vec3(1.0, 0.87, 0.58), smoothstep(0.62, 1.0, b) * 0.75);
  vec3 n = normalize(vNormalV);
  float sun = dot(n, normalize(vec3(-0.62, 0.62, 0.52)));
  float day = smoothstep(-0.22, 0.85, sun);
  vec3 night = vec3(0.10, 0.12, 0.31);
  vec3 dusk = vec3(0.55, 0.22, 0.27);
  vec3 lit = mix(night, dusk, smoothstep(0.0, 0.28, day));
  lit = mix(lit, color * (0.74 + 0.27 * day), smoothstep(0.16, 0.62, day));
  float rim = pow(1.0 - max(n.z, 0.0), 3.0);
  lit += vec3(1.0, 0.86, 0.62) * rim * day * 0.28 + vec3(0.36, 0.49, 0.92) * rim * (1.0 - day) * 0.35;
  gl_FragColor = vec4(lit, 1.0);
}`;

const GLOW_FRAGMENT = `
varying vec3 vNormalV;
void main() {
  float edge = max(dot(normalize(vNormalV), vec3(0.0, 0.0, -1.0)), 0.0);
  float side = 0.35 + 0.65 * smoothstep(-0.6, 0.9, dot(normalize(vNormalV), normalize(vec3(-0.62, 0.62, 0.0))));
  gl_FragColor = vec4(1.0, 0.74, 0.34, pow(edge, 2.6) * 0.75 * side);
}`;

// Bright just behind each moon, fading round the ring, and gone where the words are.
const RING_FRAGMENT = `
varying vec3 vP;
uniform float uMoons[2]; uniform float uCount; uniform vec2 uFade; uniform float uWidth;
void main() {
  float a = atan(vP.y, vP.x), tail = 0.0;
  for (int i = 0; i < 2; i++) {
    if (float(i) >= uCount) break;
    tail = max(tail, pow(1.0 - mod(uMoons[i] - a, 6.28318) / 6.28318, 5.0));
  }
  float clear = uFade.y <= uFade.x ? 1.0 : smoothstep(uFade.x, uFade.y, gl_FragCoord.x / uWidth);
  gl_FragColor = vec4(mix(vec3(0.45, 0.55, 0.88), vec3(1.0, 0.86, 0.58), tail), (0.2 + 0.75 * tail) * clear);
}`;

export default function Hero3D() {
  const mountRef = useRef<HTMLDivElement>(null);
  const labels = useRef<(HTMLAnchorElement | null)[]>([]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      return;
    }
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100);
    camera.position.z = 12;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.style.cssText = "display:block;width:100%;height:100%";
    mount.prepend(renderer.domElement);

    scene.add(new THREE.AmbientLight(0xaebcf0, 1.1));
    const sun = new THREE.DirectionalLight(0xffffff, 2.6);
    sun.position.set(-6, 6, 5);
    scene.add(sun);

    const world = new THREE.Group(); // sized and placed for the screen
    const tilt = new THREE.Group(); // follows the mouse
    world.add(tilt);
    scene.add(world);

    const time = { value: 0 };
    const planet = new THREE.Mesh(
      new THREE.SphereGeometry(1, 96, 64),
      new THREE.ShaderMaterial({ vertexShader: PLANET_VERTEX, fragmentShader: PLANET_FRAGMENT, uniforms: { uTime: time } }),
    );
    planet.rotation.z = -0.45;
    tilt.add(planet);
    tilt.add(new THREE.Mesh(
      new THREE.SphereGeometry(1.32, 64, 48),
      new THREE.ShaderMaterial({ vertexShader: PLANET_VERTEX, fragmentShader: GLOW_FRAGMENT, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
    ));

    // All rings lie close to one plane, seen from a little above, as in the mark.
    const width = { value: 1 };
    const fade = { value: new THREE.Vector2(0, 0) };
    const rings = RINGS.map((d, i) => {
      const plane = new THREE.Group();
      plane.rotation.set(-1.17 + i * 0.05, 0.3 - i * 0.07, 0);
      const angles = { value: [0, 0] };
      const mine = MOONS.filter((m) => m.ring === i).length;
      plane.add(new THREE.Mesh(
        new THREE.TorusGeometry(d.r, 0.0085, 8, 220),
        new THREE.ShaderMaterial({
          vertexShader: "varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
          fragmentShader: RING_FRAGMENT, transparent: true, depthWrite: false,
          uniforms: { uMoons: angles, uCount: { value: mine }, uFade: fade, uWidth: width },
        }),
      ));
      tilt.add(plane);
      return { ...d, plane, angles };
    });
    const moons = MOONS.map((m) => {
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(m.size, 32, 24), new THREE.MeshLambertMaterial({ color: m.color, transparent: true }));
      rings[m.ring].plane.add(mesh);
      return { ...m, mesh, slot: MOONS.filter((o) => o.ring === m.ring).indexOf(m) };
    });

    const spots = new Float32Array(170 * 3);
    let seed = 11;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < spots.length; i += 3) spots.set([(rand() - 0.5) * 34, (rand() - 0.5) * 16, -8 - rand() * 6], i);
    const stars = new THREE.Points(
      new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(spots, 3)),
      new THREE.PointsMaterial({ color: 0xc3cff0, size: 0.05, transparent: true, opacity: 0.7, depthWrite: false }),
    );
    scene.add(stars);

    let w = 1;
    let h = 1;
    function resize() {
      if (!mount) return;
      w = mount.clientWidth || 1;
      h = mount.clientHeight || 1;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      // Beside the words on a wide screen, under them on a narrow one.
      const wide = w >= 900;
      const radius = wide ? Math.min(w * 0.118, h * 0.225, 185) : Math.min(w * 0.19, 105);
      const x = wide ? w * 0.735 : w * 0.5;
      const y = wide ? h * 0.52 : h - radius * 1.95;
      const unit = (2 * camera.position.z * Math.tan((camera.fov * Math.PI) / 360)) / h;
      world.scale.setScalar(radius * unit);
      world.position.set((x - w / 2) * unit, (h / 2 - y) * unit, 0);
      width.value = w * renderer.getPixelRatio();
      fade.value.set(wide ? 0.4 : 0, wide ? 0.54 : 0);
      if (still) { draw(); draw(); } // the second uses the fades the first worked out
    }

    let targetX = 0;
    let targetY = 0;
    let pace = 1;
    let hold = false;
    let turned = 0;
    const onMove = (e: PointerEvent) => {
      targetX = ((e.clientX / window.innerWidth) * 2 - 1) * 0.16;
      targetY = ((e.clientY / window.innerHeight) * 2 - 1) * 0.1;
    };
    const onOver = (e: Event) => { hold = labels.current.includes((e.target as Element).closest?.("a") as HTMLAnchorElement); };

    const at = new THREE.Vector3();
    const middle = new THREE.Vector3();
    function draw() {
      time.value = turned;
      planet.rotation.y = turned * 0.05;
      for (const m of moons) {
        const ring = rings[m.ring];
        const a = m.at + turned * ring.speed;
        m.mesh.position.set(Math.cos(a) * ring.r, Math.sin(a) * ring.r, 0);
        ring.angles.value[m.slot] = a;
      }
      renderer.render(scene, camera);

      world.getWorldPosition(middle);
      moons.forEach((m, i) => {
        const el = labels.current[i];
        if (!el) return;
        m.mesh.getWorldPosition(at);
        const side = Math.hypot(at.x - middle.x, at.y - middle.y) / world.scale.x;
        const hidden = at.z < middle.z && side < 1.12;
        at.project(camera);
        const x = ((at.x + 1) / 2) * w;
        const y = ((1 - at.y) / 2) * h;
        // Moons and names stay clear of the words, and of the edge.
        const clear = fade.value.y ? THREE.MathUtils.smoothstep(x / w, fade.value.x + 0.08, fade.value.y) : 1;
        m.mesh.material.opacity = clear;
        const shown = !hidden && clear > 0.95 && x < w - 88;
        el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(16px, -50%)`;
        el.style.opacity = shown ? "1" : "0";
        el.style.pointerEvents = shown ? "auto" : "none";
      });
    }

    let raf = 0;
    let last = 0;
    function frame(now: number) {
      const step = Math.min(0.05, (now - last) / 1000 || 0);
      last = now;
      pace += ((hold ? 0 : 1) - pace) * 0.08;
      turned += step * pace;
      tilt.rotation.y += (targetX - tilt.rotation.y) * 0.04;
      tilt.rotation.x += (targetY - tilt.rotation.x) * 0.04;
      draw();
      raf = requestAnimationFrame(frame);
    }

    resize();
    const sizes = new ResizeObserver(resize);
    sizes.observe(mount);
    // No work while the sky is scrolled out of sight.
    const sight = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(raf);
      if (e.isIntersecting && !still) {
        last = 0;
        raf = requestAnimationFrame(frame);
      }
    });
    sight.observe(mount);
    if (!still) window.addEventListener("pointermove", onMove);
    mount.addEventListener("pointerover", onOver);
    mount.addEventListener("pointerleave", () => { hold = false; });

    return () => {
      cancelAnimationFrame(raf);
      sizes.disconnect();
      sight.disconnect();
      window.removeEventListener("pointermove", onMove);
      mount.removeEventListener("pointerover", onOver);
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        (m.material as THREE.Material | undefined)?.dispose();
      });
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  // The same links are further down the page, so keyboards and screen readers skip these moving ones.
  return (
    <div ref={mountRef} className="absolute inset-0 overflow-hidden" aria-hidden="true">
      {MOONS.map((m, i) => (
        <a key={m.name} ref={(el) => { labels.current[i] = el; }} href={m.href} tabIndex={-1}
          className="absolute left-0 top-0 whitespace-nowrap rounded-lg bg-night/75 px-1.5 py-0.5 text-sm font-medium text-night-text opacity-0 transition-opacity duration-300 hover:text-white hover:underline hover:underline-offset-4">
          {m.name}
        </a>
      ))}
    </div>
  );
}
