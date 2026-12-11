'use client';
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';

// A looping 3D explainer of the whole system, in four beats:
// 0 sensor reads the soil, 1 ESP32 sends it to the app, 2 the app checks the rain forecast, 3 the pump waters.
const BEAT = 3.2; // seconds per beat
export const BEATS = 4;

export default function HowItWorks3D({ tags, label, onBeat, onFail }) {
  const host = useRef(null);

  useEffect(() => {
    const el = host.current;
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch { onFail?.(); return; }
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5)); // small scene, keep phones cool
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    el.appendChild(renderer.domElement);
    const labels = new CSS2DRenderer();
    labels.domElement.className = 'farm3d-labels';
    el.appendChild(labels.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 60);
    camera.position.set(5.2, 4.4, 6.4);
    camera.lookAt(0, 1.7, -0.3);
    scene.add(new THREE.HemisphereLight(0xe8f6ff, 0x6b8f4e, 1.6));
    const sun = new THREE.DirectionalLight(0xfff1d6, 2.2);
    sun.position.set(-4, 8, 5);
    scene.add(sun);

    const mat = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, flatShading: true, ...extra });
    const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); scene.add(o); return o; };
    const tag = (text, obj, y) => { const d = document.createElement('div'); d.className = 'farm3d-tag'; d.textContent = text; const l = new CSS2DObject(d); l.position.set(0, y, 0); obj.add(l); };

    // Ground and one plot of soil with rows of plants.
    add(new THREE.CylinderGeometry(5.5, 5.5, 0.2, 40), mat(0x8dbb64), 0, -0.1, 0);
    const soilMat = mat(0xc8a878);
    add(new THREE.BoxGeometry(4, 0.3, 2.6), soilMat, -0.6, 0.15, 0.4);
    const plantGeo = new THREE.ConeGeometry(0.16, 0.42, 6), plantMat = mat(0x3f9a4a);
    const plants = new THREE.InstancedMesh(plantGeo, plantMat, 18), pm = new THREE.Matrix4();
    for (let i = 0; i < 18; i++) plants.setMatrixAt(i, pm.makeTranslation(-2.2 + (i % 6) * 0.62, 0.5, -0.4 + Math.floor(i / 6) * 0.8));
    scene.add(plants);

    // Soil sensor stick with a pulse ring.
    const sensor = add(new THREE.BoxGeometry(0.08, 0.7, 0.18), mat(0x1f2937), 0.9, 0.55, 1.2);
    const ring = add(new THREE.TorusGeometry(0.25, 0.025, 6, 28), new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true }), 0.9, 0.32, 1.2);
    ring.rotation.x = Math.PI / 2;
    tag(tags.sensor, sensor, 0.6);

    // Pole with the ESP32 box and its blinking LED.
    add(new THREE.CylinderGeometry(0.05, 0.05, 1.6, 8), mat(0x9ca3af), 1.9, 0.8, 1.0);
    const esp = add(new THREE.BoxGeometry(0.5, 0.36, 0.2), mat(0x17402a), 1.9, 1.7, 1.0);
    const led = add(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshBasicMaterial({ color: 0x22c55e }), 2.0, 1.75, 1.11);
    tag(tags.esp, esp, 0.45);

    // The app: a phone floating up right, under a cloud that is the forecast.
    const phone = add(new THREE.BoxGeometry(0.62, 1.1, 0.08), mat(0x111827), 2.4, 3.3, -1.0);
    phone.rotation.y = -0.5;
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.94), new THREE.MeshBasicMaterial({ color: 0x1f6b3a }));
    screen.position.z = 0.045; phone.add(screen);
    tag(tags.app, phone, 0.8);
    const cloud = new THREE.Group();
    [[0, 0, 0.42], [0.45, -0.05, 0.32], [-0.45, -0.05, 0.32], [0.2, 0.22, 0.3]].forEach(([x, y, r]) => { const s = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), mat(0xf8fafc)); s.position.set(x, y, 0); cloud.add(s); });
    cloud.position.set(-0.6, 3.9, -1.2);
    scene.add(cloud);
    tag(tags.cloud, cloud, 0.65);

    // Water tank + pump, pipe to the plot, spray drops.
    const tank = add(new THREE.CylinderGeometry(0.45, 0.45, 1.1, 16), mat(0x2b6cb0), -3.4, 0.55, -1.4);
    const pump = add(new THREE.BoxGeometry(0.42, 0.32, 0.32), mat(0xdd6b20), -2.75, 0.16, -0.9);
    tag(tags.pump, pump, 0.4);
    add(new THREE.BoxGeometry(0.08, 0.08, 1.6), mat(0x9ca3af), -2.6, 0.38, -0.05).rotation.y = 0.15;
    const DROPS = 60, dropGeo = new THREE.BufferGeometry(), dropPos = new Float32Array(DROPS * 3);
    dropGeo.setAttribute('position', new THREE.BufferAttribute(dropPos, 3));
    const drops = new THREE.Points(dropGeo, new THREE.PointsMaterial({ color: 0x60a5fa, size: 0.13, transparent: true }));
    scene.add(drops);
    const seeds = Array.from({ length: DROPS }, (_, i) => [((i * 37) % 100) / 100, ((i * 61) % 100) / 100, ((i * 13) % 100) / 100]);

    // Data packet travelling along the current beat's path.
    const packet = add(new THREE.SphereGeometry(0.1, 12, 8), new THREE.MeshBasicMaterial({ color: 0xfacc15 }), 0, 0, 0);
    const up = new THREE.CatmullRomCurve3([new THREE.Vector3(2.0, 1.75, 1.1), new THREE.Vector3(2.6, 2.6, 0.2), new THREE.Vector3(2.4, 3.3, -0.95)]);
    const ask = new THREE.CatmullRomCurve3([new THREE.Vector3(2.4, 3.3, -0.95), new THREE.Vector3(0.9, 4.2, -1.0), new THREE.Vector3(-0.6, 3.9, -1.2)]);
    const down = new THREE.CatmullRomCurve3([new THREE.Vector3(2.4, 3.3, -0.95), new THREE.Vector3(0, 2.6, -1.2), new THREE.Vector3(-2.75, 0.4, -0.9)]);
    const dry = new THREE.Color(0xc8a878), wet = new THREE.Color(0x5a3d22);

    let shown = -1;
    const pose = (time) => {
      const beat = Math.floor(time / BEAT) % BEATS, f = (time % BEAT) / BEAT; // f: 0..1 inside the beat
      if (beat !== shown) { shown = beat; onBeat?.(beat); }
      ring.visible = beat === 0;
      ring.scale.setScalar(1 + f * 2.5); ring.material.opacity = 1 - f;
      led.visible = beat !== 1 || Math.floor(time * 6) % 2 === 0;
      packet.visible = beat === 1 || beat === 2 || (beat === 3 && f < 0.45);
      if (beat === 1) packet.position.copy(up.getPoint(f));
      if (beat === 2) packet.position.copy(ask.getPoint(f < 0.5 ? f * 2 : 2 - f * 2)); // to the cloud and back
      if (beat === 3) packet.position.copy(down.getPoint(Math.min(1, f / 0.45)));
      screen.material.color.set(beat === 2 ? (Math.floor(time * 3) % 2 ? 0x2f855a : 0x1f6b3a) : 0x1f6b3a);
      cloud.position.y = 3.9 + Math.sin(time) * 0.06;
      const spraying = beat === 3 && f > 0.4;
      drops.visible = spraying;
      if (spraying) for (let i = 0; i < DROPS; i++) {
        const [a, b, c] = seeds[i], p = (f * 3 + a) % 1;
        dropPos.set([-2.4 + b * 3.6 + p * 0.3, 0.35 + Math.sin(p * Math.PI) * 1.2, -0.5 + c * 1.8], i * 3);
      }
      dropGeo.attributes.position.needsUpdate = true;
      // Soil darkens while watering, slowly dries over the other beats.
      const m = beat === 3 ? Math.max(0, f - 0.4) / 0.6 : 1 - (beat + f) / 3;
      soilMat.color.copy(dry).lerp(wet, Math.max(0, Math.min(1, m)));
    };

    const resize = () => {
      const w = el.clientWidth, h = el.clientHeight;
      renderer.setSize(w, h, false); labels.setSize(w, h);
      camera.aspect = w / h;
      camera.position.setLength(w < 420 ? 11 : 9.8); // narrow phones: step back so the whole system fits
      camera.updateProjectionMatrix();
      if (still) draw();
    };
    const draw = () => { renderer.render(scene, camera); labels.render(scene, camera); };
    const ro = new ResizeObserver(resize);
    ro.observe(el);

    // Animate only while on screen and the tab is visible; reduced motion = one still frame of the last beat.
    let raf = 0, visible = true;
    const clock = new THREE.Clock();
    const loop = () => { pose(clock.getElapsedTime()); draw(); raf = requestAnimationFrame(loop); };
    const run = () => { cancelAnimationFrame(raf); if (!still && visible && !document.hidden) { clock.start(); raf = requestAnimationFrame(loop); } };
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; run(); });
    io.observe(el);
    document.addEventListener('visibilitychange', run);
    if (still) { pose(BEAT * 3.8); draw(); }
    resize();

    return () => {
      cancelAnimationFrame(raf); ro.disconnect(); io.disconnect();
      document.removeEventListener('visibilitychange', run);
      scene.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); });
      renderer.dispose();
      el.replaceChildren();
    };
  }, [tags]);

  return <div ref={host} className="how3d" role="img" aria-label={label} />;
}
