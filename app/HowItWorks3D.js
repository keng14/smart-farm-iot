'use client';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';

// A looping 3D explainer of the whole system, in four beats:
// 0 sensor reads the soil, 1 ESP32 sends it to the app, 2 the app checks the rain forecast, 3 the pump waters.
export const BEATS = 4;
const ease = (x) => x * x * (3 - 2 * x); // smoothstep: soft start and stop
const clamp01 = (x) => Math.min(1, Math.max(0, x));

// capture: no animation loop; onReady gets { render(seconds) } so a recorder can draw exact frames (scripts/how-video.mjs).
export default function HowItWorks3D({ tags, label, onBeat, onFail, beat = 3.2, capture = false, onReady }) {
  const host = useRef(null);

  useEffect(() => {
    const el = host.current;
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: capture }); } catch { onFail?.(); return; }
    const still = !capture && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const light = !capture && matchMedia('(pointer: coarse)').matches; // phones/tablets: no shadows
    renderer.setPixelRatio(capture ? 1 : Math.min(window.devicePixelRatio, 1.5));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.shadowMap.enabled = !light;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    el.appendChild(renderer.domElement);
    const labels = new CSS2DRenderer();
    labels.domElement.className = 'farm3d-labels';
    el.appendChild(labels.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 60);
    const target = new THREE.Vector3(0, 1.7, -0.3);
    scene.add(new THREE.HemisphereLight(0xe8f6ff, 0x6b8f4e, 1.5));
    const sun = new THREE.DirectionalLight(0xfff1d6, 2.4);
    sun.position.set(-4, 8, 5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 25 });
    sun.shadow.radius = 4;
    sun.shadow.bias = -0.0008;
    scene.add(sun);

    const mat = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, flatShading: true, ...extra });
    const add = (geo, m, x, y, z, parent = scene) => {
      const o = new THREE.Mesh(geo, m);
      o.position.set(x, y, z);
      o.castShadow = o.receiveShadow = true;
      parent.add(o);
      return o;
    };
    const tagEls = [];
    const tag = (text, obj, y) => {
      const d = document.createElement('div');
      d.className = 'farm3d-tag how-tag';
      d.textContent = text;
      const l = new CSS2DObject(d);
      l.position.set(0, y, 0);
      obj.add(l);
      tagEls.push(d);
    };

    // Ground and one plot of soil with rows of plants.
    add(new THREE.CylinderGeometry(5.5, 5.5, 0.2, 48), mat(0x8dbb64), 0, -0.1, 0);
    const soilMat = mat(0xc8a878);
    add(new THREE.BoxGeometry(4, 0.3, 2.6), soilMat, -0.6, 0.15, 0.4);
    const plants = new THREE.InstancedMesh(new THREE.ConeGeometry(0.16, 0.42, 6), mat(0x3f9a4a), 18);
    plants.castShadow = true;
    scene.add(plants);
    const pm = new THREE.Matrix4(), PLANT_AT = Array.from({ length: 18 }, (_, i) => [-2.2 + (i % 6) * 0.62, -0.4 + Math.floor(i / 6) * 0.8]);
    const growPlants = (g) => { // g: 0..1, plants perk up after water
      PLANT_AT.forEach(([x, z], i) => { const s = 1 + g * 0.18 * (0.6 + ((i * 7) % 5) / 10); plants.setMatrixAt(i, pm.makeScale(1, s, 1).setPosition(x, 0.3 + 0.21 * s, z)); });
      plants.instanceMatrix.needsUpdate = true;
    };
    growPlants(0);
    // A few trees around the edge for scale.
    [[-4.2, -2.6], [3.6, -3.4], [-4.4, 2.4]].forEach(([x, z], i) => {
      add(new THREE.CylinderGeometry(0.08, 0.11, 0.6, 6), mat(0x7a5233), x, 0.3, z);
      add(new THREE.IcosahedronGeometry(0.5 + (i % 2) * 0.12, 0), mat(0x2f7a3a), x, 0.95, z);
    });

    // Soil sensor stick with a pulse ring.
    const sensor = add(new THREE.BoxGeometry(0.08, 0.7, 0.18), mat(0x1f2937), 0.9, 0.55, 1.2);
    const ring = add(new THREE.TorusGeometry(0.25, 0.025, 6, 32), new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true }), 0.9, 0.32, 1.2);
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
    screen.position.z = 0.045;
    phone.add(screen);
    const check = new THREE.Mesh(new THREE.RingGeometry(0.12, 0.17, 24), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    check.position.z = 0.05;
    phone.add(check);
    tag(tags.app, phone, 0.8);
    const cloud = new THREE.Group();
    const cloudMat = mat(0xf8fafc);
    [[0, 0, 0.42], [0.45, -0.05, 0.32], [-0.45, -0.05, 0.32], [0.2, 0.22, 0.3]].forEach(([x, y, r]) => add(new THREE.IcosahedronGeometry(r, 1), cloudMat, x, y, 0, cloud));
    cloud.position.set(-0.6, 3.9, -1.2);
    scene.add(cloud);
    tag(tags.cloud, cloud, -0.7); // below the cloud so tall and wide frames never crop it
    // The sun peeks out when the forecast says "no rain".
    const sunBall = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), new THREE.MeshBasicMaterial({ color: 0xfbbf24 }));
    sunBall.position.set(-0.1, 0, -0.35);
    cloud.add(sunBall);

    // Water tank + pump, pipe to the plot, spray drops.
    add(new THREE.CylinderGeometry(0.45, 0.45, 1.1, 20), mat(0x2b6cb0), -3.4, 0.55, -1.4);
    const pump = add(new THREE.BoxGeometry(0.42, 0.32, 0.32), mat(0xdd6b20), -2.75, 0.16, -0.9);
    tag(tags.pump, pump, 0.4);
    add(new THREE.BoxGeometry(0.08, 0.08, 1.6), mat(0x9ca3af), -2.6, 0.38, -0.05).rotation.y = 0.15;
    const DROPS = 80, dropGeo = new THREE.BufferGeometry(), dropPos = new Float32Array(DROPS * 3);
    dropGeo.setAttribute('position', new THREE.BufferAttribute(dropPos, 3));
    const drops = new THREE.Points(dropGeo, new THREE.PointsMaterial({ color: 0x60a5fa, size: 0.13, transparent: true, opacity: 0.9 }));
    scene.add(drops);
    const seeds = Array.from({ length: DROPS }, (_, i) => [((i * 37) % 100) / 100, ((i * 61) % 100) / 100, ((i * 13) % 100) / 100]);

    // Data packet with a short fading trail.
    const packetMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    const trail = Array.from({ length: 5 }, (_, i) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.1 * (1 - i * 0.15), 12, 8), i ? new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.5 - i * 0.09 }) : packetMat);
      scene.add(m);
      return m;
    });
    const up = new THREE.CatmullRomCurve3([new THREE.Vector3(2.0, 1.75, 1.1), new THREE.Vector3(2.6, 2.6, 0.2), new THREE.Vector3(2.4, 3.3, -0.95)]);
    const ask = new THREE.CatmullRomCurve3([new THREE.Vector3(2.4, 3.3, -0.95), new THREE.Vector3(0.9, 4.25, -1.0), new THREE.Vector3(-0.6, 3.9, -1.2)]);
    const down = new THREE.CatmullRomCurve3([new THREE.Vector3(2.4, 3.3, -0.95), new THREE.Vector3(0, 2.6, -1.2), new THREE.Vector3(-2.75, 0.4, -0.9)]);
    const placePacket = (curve, f, back = false) => trail.forEach((m, i) => {
      const g = clamp01(f - i * 0.035);
      m.visible = true;
      m.position.copy(curve.getPoint(ease(back ? 1 - g : g)));
    });
    const dry = new THREE.Color(0xc8a878), wet = new THREE.Color(0x5a3d22);
    const ACTIVE = [[0], [1, 2], [2, 3], [4]]; // which labels light up in each beat (sensor, esp, app, cloud, pump)

    let shown = -1, dist = 9.8;
    const pose = (time) => {
      const b = Math.floor(time / beat) % BEATS, f = (time % beat) / beat; // f: 0..1 inside the beat
      if (b !== shown) {
        shown = b;
        tagEls.forEach((d, i) => d.classList.toggle('on', ACTIVE[b].includes(i)));
        onBeat?.(b);
      }
      ring.visible = b === 0;
      ring.scale.setScalar(1 + ((f * 2) % 1) * 2.5);
      ring.material.opacity = 1 - ((f * 2) % 1);
      led.visible = b !== 1 || Math.floor(time * 6) % 2 === 0;
      trail.forEach((m) => (m.visible = false));
      if (b === 1) placePacket(up, f);
      if (b === 2) placePacket(ask, f < 0.5 ? f * 2 : (f - 0.5) * 2, f >= 0.5); // to the cloud and back
      if (b === 3 && f < 0.45) placePacket(down, f / 0.45);
      screen.material.color.set(b === 2 && f < 0.5 ? (Math.floor(time * 4) % 2 ? 0x2f855a : 0x1f6b3a) : 0x1f6b3a);
      check.visible = b === 2 && f >= 0.5;
      sunBall.position.y = b === 2 ? ease(clamp01((f - 0.45) * 3)) * 0.55 : 0;
      sunBall.visible = b === 2 && f > 0.45;
      cloud.position.y = 3.9 + Math.sin(time * 1.3) * 0.06;
      const spraying = b === 3 && f > 0.4;
      drops.visible = spraying;
      if (spraying) for (let i = 0; i < DROPS; i++) {
        const [a, s, c] = seeds[i], p = (f * 3 + a) % 1;
        dropPos.set([-2.4 + s * 3.6 + p * 0.3, 0.35 + Math.sin(p * Math.PI) * 1.2, -0.5 + c * 1.8], i * 3);
      }
      dropGeo.attributes.position.needsUpdate = true;
      // Soil darkens while watering and plants perk up; both ease back over the other beats.
      const m = b === 3 ? ease(clamp01((f - 0.4) / 0.6)) : 1 - ease(clamp01((b + f) / 3));
      soilMat.color.copy(dry).lerp(wet, m);
      growPlants(m);
      // Slow sway around the farm so the scene feels alive (none under reduced motion).
      const a = 0.68 + (still ? 0 : Math.sin(time * 0.25) * 0.16);
      camera.position.set(target.x + Math.sin(a) * dist * 0.83, 4.4 + (still ? 0 : Math.sin(time * 0.18) * 0.2), target.z + Math.cos(a) * dist * 0.83);
      camera.lookAt(target);
    };

    const draw = () => { renderer.render(scene, camera); labels.render(scene, camera); };
    let size = '';
    const resize = () => {
      const w = el.clientWidth, h = el.clientHeight;
      if (size === `${w}x${h}`) return; // setSize clears the canvas, so only call it on a real change
      size = `${w}x${h}`;
      renderer.setSize(w, h, false);
      labels.setSize(w, h);
      camera.aspect = w / h;
      const tall = w / h < 1; // portrait
      camera.fov = tall ? 46 : 38; // tall frames: widen the lens so pump and phone both fit side to side
      dist = tall ? 9 : w < 420 ? 11 : 9.8; // narrow frames: step back so the whole system fits
      target.set(tall ? 0.6 : 0, 1.9, -0.3); // tall: aim between pump and phone
      camera.updateProjectionMatrix();
      if (still) { pose(beat * 3.8); draw(); }
    };
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    resize();

    // Animate only while on screen and the tab is visible; reduced motion = one still frame of the last beat.
    let raf = 0, visible = true;
    const clock = new THREE.Clock();
    const loop = () => { pose(clock.getElapsedTime()); draw(); raf = requestAnimationFrame(loop); };
    const run = () => { cancelAnimationFrame(raf); if (!still && !capture && visible && !document.hidden) { clock.start(); raf = requestAnimationFrame(loop); } };
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; run(); });
    io.observe(el);
    document.addEventListener('visibilitychange', run);
    if (capture) onReady?.({ render: (t) => { resize(); pose(t); draw(); } }); // resize first: the observer may not have run yet

    return () => {
      cancelAnimationFrame(raf); ro.disconnect(); io.disconnect();
      document.removeEventListener('visibilitychange', run);
      scene.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); });
      renderer.dispose();
      el.replaceChildren();
    };
  }, [tags, beat, capture]);

  return <div ref={host} className="how3d" role="img" aria-label={label} />;
}
