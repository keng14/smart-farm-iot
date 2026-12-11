'use client';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';

const STATUS_COLOR = { ok: 0x22c55e, warn: 0xf59e0b, bad: 0xef4444 };
// Soil looks darker when wet, pale when dry: readable without numbers.
const soilColor = (moisture) => new THREE.Color(0xc8a878).lerp(new THREE.Color(0x5a3d22), Math.min(1, moisture / 80));

// Map-grid (100 x 60) to world units, centred on the origin.
const toWorld = ({ x, y, w, h }) => ({ cx: (x + w / 2 - 50) / 10, cz: (y + h / 2 - 30) / 10, w: w / 10, d: h / 10 });

export default function Farm3D({ plots, levels, tags, label, resetSignal, onPick, onFail }) {
  const host = useRef(null);
  const api = useRef(null);

  // Build the scene once.
  useEffect(() => {
    const el = host.current;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      onFail();
      return;
    }
    const coarse = matchMedia('(pointer: coarse)').matches;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, coarse ? 1.5 : 2)); // cap for phone/tablet GPUs
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    el.appendChild(renderer.domElement);

    const labels = new CSS2DRenderer();
    labels.domElement.className = 'farm3d-labels';
    el.appendChild(labels.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xdcebd5);
    scene.fog = new THREE.Fog(0xdcebd5, 22, 55); // fades the ground edge into the sky

    const camera = new THREE.PerspectiveCamera(40, 1, 0.5, 120);
    camera.position.set(0, 7, 7.5);

    // Sky/ground bounce + warm low sun = soft, readable shadows.
    scene.add(new THREE.HemisphereLight(0xdff3ff, 0x6b8f4e, 1.4));
    const sun = new THREE.DirectionalLight(0xfff1d6, 2.6);
    sun.position.set(-6, 10, 4);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 7, bottom: -7, near: 1, far: 30 });
    sun.shadow.radius = 4;
    sun.shadow.bias = -0.0005;
    scene.add(sun);

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(160, 160),
      new THREE.MeshStandardMaterial({ color: 0x7fae5b, roughness: 1 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    // Dirt paths between beds and a ring of trees: gives the farm scale and context.
    const path = new THREE.Mesh(new THREE.PlaneGeometry(10.4, 6.6), new THREE.MeshStandardMaterial({ color: 0xcdb38a, roughness: 1 }));
    path.rotation.x = -Math.PI / 2;
    path.position.y = 0.005;
    path.receiveShadow = true;
    scene.add(path);
    const TREES = [[-6.4, -3.6], [-6.8, -0.4], [-6.3, 2.9], [6.5, -3.2], [6.9, 0.3], [6.4, 3.4], [-3.5, -4.6], [0.4, -4.9], [3.8, -4.5], [-4.2, 4.7], [4.6, 4.8]];
    const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.08, 0.11, 0.7, 6), new THREE.MeshStandardMaterial({ color: 0x7a5233 }), TREES.length);
    const crowns = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.55, 0), new THREE.MeshStandardMaterial({ color: 0x2f7a3a, flatShading: true, roughness: 0.9 }), TREES.length);
    const tm = new THREE.Matrix4();
    TREES.forEach(([x, z], i) => {
      const s = 0.8 + (i % 4) * 0.15;
      trunks.setMatrixAt(i, tm.makeScale(s, s, s).setPosition(x, 0.35 * s, z));
      crowns.setMatrixAt(i, tm.makeScale(s, s * 1.15, s).setPosition(x, 0.95 * s, z));
    });
    trunks.castShadow = crowns.castShadow = true;
    scene.add(trunks, crowns);

    const plantGeo = new THREE.SphereGeometry(0.16, 10, 8);
    const plantMat = new THREE.MeshStandardMaterial({ color: 0x3f9b3a, roughness: 0.8 });
    const postGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.9, 8);
    const postMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.4, roughness: 0.5 });
    const headGeo = new THREE.BoxGeometry(0.22, 0.14, 0.14);

    const beds = plots.map((p) => {
      const { cx, cz, w, d } = toWorld(p.area);
      const g = new THREE.Group();
      g.position.set(cx, 0, cz);

      const rim = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, d), new THREE.MeshStandardMaterial({ color: STATUS_COLOR.ok, roughness: 0.6 }));
      rim.position.y = 0.04;
      rim.receiveShadow = true;
      const soil = new THREE.Mesh(new THREE.BoxGeometry(w - 0.2, 0.22, d - 0.2), new THREE.MeshStandardMaterial({ roughness: 1 }));
      soil.position.y = 0.11;
      soil.castShadow = soil.receiveShadow = true;
      soil.userData.plotId = p.id;
      rim.userData.plotId = p.id;

      // Rows of plants, instanced: one draw call per bed.
      const cols = Math.max(2, Math.floor((w - 0.6) / 0.5)), rows = Math.max(2, Math.floor((d - 0.6) / 0.5));
      const plants = new THREE.InstancedMesh(plantGeo, plantMat, cols * rows);
      const m = new THREE.Matrix4();
      let i = 0;
      for (let c = 0; c < cols; c++)
        for (let r = 0; r < rows; r++) {
          const s = 0.8 + ((c * 7 + r * 13) % 5) / 10;
          m.makeScale(s, s, s).setPosition(-(w - 0.6) / 2 + (c + 0.5) * ((w - 0.6) / cols), 0.3, -(d - 0.6) / 2 + (r + 0.5) * ((d - 0.6) / rows));
          plants.setMatrixAt(i++, m);
        }
      plants.castShadow = true;
      plants.userData.plotId = p.id;

      // Sensor post in the bed corner.
      const post = new THREE.Mesh(postGeo, postMat);
      post.position.set(w / 2 - 0.25, 0.45, -d / 2 + 0.25);
      post.castShadow = true;
      const head = new THREE.Mesh(headGeo, postMat);
      head.position.set(w / 2 - 0.25, 0.9, -d / 2 + 0.25);
      head.castShadow = true;

      const tag = document.createElement('div');
      tag.className = 'farm3d-tag';
      const label = new CSS2DObject(tag);
      label.position.set(0, 1.3, 0);

      g.add(rim, soil, plants, post, head, label);
      scene.add(g);
      return { id: p.id, rim, soil, tag };
    });

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.enablePan = false;
    controls.minDistance = 5;
    controls.maxDistance = 26;
    controls.maxPolarAngle = Math.PI / 2.3; // never look under the ground
    controls.target.set(0, 0, 0.3);
    if (coarse) {
      // Phones/tablets: one finger scrolls the page, two fingers rotate and zoom the farm.
      controls.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE };
      renderer.domElement.style.touchAction = 'pan-y';
    }


    let dirty = true;
    const resize = () => {
      const { clientWidth: w, clientHeight: h } = el;
      renderer.setSize(w, h, false); // CSS sizes the canvas; avoids feeding width back into the grid
      labels.setSize(w, h);
      camera.aspect = w / h;
      camera.fov = 38;
      camera.updateProjectionMatrix();
      camera.position.sub(controls.target).setLength(fitDistance()).add(controls.target);
      dirty = true;
    };
    // Distance at which the farm's width (~10 units) just fits, on any screen shape.
    const fitDistance = () => {
      const fit = 5.1 / (Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect);
      return Math.min(controls.maxDistance, Math.max(controls.minDistance, fit, 9));
    };
    const home = () => {
      controls.target.set(0, 0, 0.3);
      camera.position.set(0, 7, 7.2).setLength(fitDistance()).add(controls.target);
      dirty = true;
    };
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    resize();

    // Render only when something changed: saves battery on phones.
    let raf;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      if (controls.update() || dirty) {
        renderer.render(scene, camera);
        labels.render(scene, camera);
        dirty = false;
      }
    };
    loop();

    // Tap/click a bed (pointer events cover mouse and touch); ignore drags.
    const ray = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    let down = null;
    const onDown = (e) => (down = { x: e.clientX, y: e.clientY });
    const onUp = (e) => {
      if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) return;
      const r = renderer.domElement.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      const hit = ray.intersectObjects(scene.children, true).find((h) => h.object.userData.plotId);
      if (hit) onPick(hit.object.userData.plotId);
    };
    renderer.domElement.addEventListener('pointerdown', onDown);
    renderer.domElement.addEventListener('pointerup', onUp);

    api.current = { beds, home, markDirty: () => (dirty = true) };

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      controls.dispose();
      scene.traverse((o) => {
        o.geometry?.dispose();
        o.material?.dispose?.();
      });
      renderer.dispose();
      el.replaceChildren();
      api.current = null;
    };
    // Plots' layout is fixed; live values are applied by the effect below.
  }, []);

  // Apply live readings without rebuilding the scene.
  useEffect(() => {
    const a = api.current;
    if (!a) return;
    for (const b of a.beds) {
      const p = plots.find((x) => x.id === b.id);
      const level = levels[b.id];
      b.rim.material.color.setHex(STATUS_COLOR[level]);
      b.soil.material.color.copy(soilColor(p.latest.soil));
      b.tag.className = `farm3d-tag ${level}`;
      const name = document.createElement('b');
      name.textContent = tags[b.id].name;
      const st = document.createElement('span');
      st.textContent = tags[b.id].line;
      b.tag.replaceChildren(name, st);
    }
    a.markDirty();
  }, [plots, levels, tags]);

  useEffect(() => { if (resetSignal) api.current?.home(); }, [resetSignal]);

  return <div ref={host} className="farm3d" role="img" aria-label={label} />;
}
