// Page that scripts/how-video.mjs records frame by frame into an MP4 for social media.
import { createRoot } from 'react-dom/client';
import { createElement } from 'react';
import HowItWorks3D from '../app/HowItWorks3D.js';
import { STR } from '../lib/i18n.js';

export const BEAT = 4.5, INTRO = 2.5, OUTRO = 4;
export const LENGTH = INTRO + 4 * BEAT + OUTRO; // 24.5 s

const $ = (s) => document.querySelector(s);
const tags = Object.fromEntries(Object.keys(STR.th.howTags).map((k) => [k, k === 'esp' ? 'ESP32' : `${STR.th.howTags[k]} · ${STR.en.howTags[k]}`]));
let scene;
createRoot($('#scene')).render(createElement(HowItWorks3D, { tags, label: STR.en.howLabel, beat: BEAT, capture: true, onReady: (api) => (scene = api) }));

// Draws the frame at `t` seconds of the video.
window.frame = async (t) => {
  while (!scene) await new Promise((r) => setTimeout(r, 50));
  const s = Math.max(0, t - INTRO), b = Math.min(3, Math.floor(s / BEAT));
  const intro = t < INTRO, outro = t >= INTRO + 4 * BEAT;
  $('#intro').style.opacity = intro ? 1 - Math.max(0, (t - INTRO + 0.5) * 2) : 0;
  $('#outro').style.opacity = outro ? Math.min(1, (t - INTRO - 4 * BEAT) * 2) : 0;
  $('#cap').style.opacity = intro || outro ? 0 : Math.min(1, ((s % BEAT) / BEAT) * 8);
  $('#num').textContent = b + 1;
  $('#th').textContent = STR.th.how[b];
  $('#en').textContent = STR.en.how[b];
  document.querySelectorAll('#dots i').forEach((d, i) => d.classList.toggle('on', i === b && !intro));
  scene.render(intro ? 0 : s); // last: caption changes can resize the scene, and a resize clears the canvas
};
