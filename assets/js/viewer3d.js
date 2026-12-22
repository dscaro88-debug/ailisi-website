/* AILISI — interactive 3D stage.
   The blind is modelled from AILISI real product rule: stocked panel widths (90-300 cm) plus 10/20 cm joiners
   and every seam gets one 10 cm zip joiner. Width, drop and frame colour are
   live; each bay can be lifted on its own. */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/RoomEnvironment.js';

const stage = document.getElementById('vstage');
const canvas = document.getElementById('gl');

function supportsWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && c.getContext('webgl'));
  } catch (e) { return false; }
}

if (stage && canvas) {
  if (!supportsWebGL()) {
    stage.classList.add('no3d');
  } else {
    // 首次执行时 DOM 尺寸可能尚未就绪；失败则延迟重试，避免误判为 WebGL 不可用
    var started = false;
    try { init(); started = true; } catch (err) {
      console.warn('3D stage init retrying', err);
    }
    if (!started) {
      setTimeout(function () {
        try { init(); } catch (err2) {
          console.warn('3D stage unavailable', err2);
          stage.classList.add('no3d');
        }
      }, 120);
    }
  }
}

function init() {
  const sec = stage.closest('section') || document;
  const W = () => stage.clientWidth;
  const H = () => stage.clientHeight;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, W() < 700 ? 1.6 : 2));
  renderer.setSize(W(), H(), false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;

  const scene = new THREE.Scene();
  scene.background = null;

  const camera = new THREE.PerspectiveCamera(32, W() / H(), 0.1, 120);
  camera.position.set(0, 1.2, 7.4);

  /* ---------- environment ---------- */
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(new RoomEnvironment(renderer), 0.06);
  scene.environment = envRT.texture;
  pmrem.dispose();

  /* ---------- lights ---------- */
  const hemi = new THREE.HemisphereLight(0xe8f0fa, 0xa89c88, 0.26);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(0xfff2dc, 4.8);
  key.position.set(-5.2, 7.4, 5.2);
  scene.add(key);

  const rim = new THREE.DirectionalLight(0xbcd4ea, 0.75);
  rim.position.set(7.5, 3.6, 4.5);
  scene.add(rim);

  /* ---------- scene presets ----------
     Every preset is a real photograph plus the rectangle — in normalised image
     coordinates — of the opening the blind is mounted into. Camera distance and
     the recommended size are solved from that rectangle, so the model hangs in
     the photo's own bay instead of floating in front of it. */
  const SCENES = {
    terrace: {
      en: 'Poolside enclosure', zh: '泳池实景',
      img: 'assets/media/scene-pool-original.webp', iw: 1500, ih: 1000,
      quad: { x0: 0.190, y0: 0.310, x1: 0.753, y1: 0.520 },
      focus: { x: 0.470, y: 0.415 }, zoom: 1.10, drop: 2.40,
      key: 0xfff2dc, keyI: 3.6, hemiI: 0.55, rimI: 0.50, exp: 1.00,
      photoOnly: true
    },
    cafe: {
      en: 'Café frontage', zh: '咖啡外摆',
      img: 'assets/media/g01_pergola_cafe.webp', iw: 1600, ih: 1067,
      quad: { x0: 0.266, y0: 0.313, x1: 0.820, y1: 0.792 },
      focus: { x: 0.543, y: 0.548 }, zoom: 1.14, drop: 2.40,
      key: 0xffd9ae, keyI: 4.0, hemiI: 0.50, rimI: 0.55, exp: 1.02,
      hideFrame: true
    },
    garden: {
      en: 'Garden gazebo', zh: '花园凉亭',
      img: 'assets/media/g04_gazebo_warm.webp', iw: 1600, ih: 1067,
      quad: { x0: 0.237, y0: 0.300, x1: 0.786, y1: 0.868 },
      focus: { x: 0.512, y: 0.590 }, zoom: 1.10, drop: 2.40,
      key: 0xffcf9a, keyI: 3.2, hemiI: 0.40, rimI: 0.45, exp: 0.98,
      hideFrame: true
    },
    evening: {
      en: 'Evening', zh: '夜间外摆',
      img: 'assets/media/g12_evening_gazebo.webp', iw: 1600, ih: 1068,
      quad: { x0: 0.190, y0: 0.293, x1: 0.684, y1: 0.784 },
      focus: { x: 0.437, y: 0.560 }, zoom: 1.12, drop: 2.40,
      key: 0xffb877, keyI: 2.6, hemiI: 0.28, rimI: 0.40, exp: 0.95,
      hideFrame: true
    }
  };

  const state = { w: 3.9, drop: 2.4, colour: 'anthracite', film: 'clear', scene: 'terrace' };
  const COLOURS = { anthracite: 0x232a33, black: 0x15161a, white: 0xe8e5dc };
  const FRAME_EN = { anthracite: 'Anthracite', black: 'Black', white: 'White' };
  const FRAME_ZH = { anthracite: '深灰', black: '黑色', white: '白色' };
  const FILMS = { clear: { color: 0xf7fcff, opacity: 1, en: 'Clear PVC', zh: '透明 PVC' },
                  brown: { color: 0x5a5f63, opacity: 0.55, en: 'Charcoal PVC', zh: '茶色 PVC' } };
  const FILM_EN = { clear: 'Clear', brown: 'Charcoal' };
  const FILM_ZH = { clear: '透明', brown: '茶色' };

  /* A/B comparison + take-off action elements */
  const abEl = document.getElementById('vab');
  const abLine = document.getElementById('vabLine');
  const abBtn = document.getElementById('vabBtn');
  const bPrint = document.getElementById('bPrint');
  const bReset = document.getElementById('bReset');
  let abOn = false, abPos = 50;

  /* remember this visitor's configuration so a refresh does not lose it */
  let _persistTimer = null;
  let _firstWrite = true;
  let _quietNext = false;
  function persist() {
    if (_persistTimer) clearTimeout(_persistTimer);
    _persistTimer = setTimeout(() => {
      _persistTimer = null;
      /* the first run only seeds storage; a reset re-saves silently */
      const announce = !_firstWrite && !_quietNext;
      _firstWrite = false;
      _quietNext = false;
      try {
        localStorage.setItem(STORE_KEY, JSON.stringify({
          w: state.w, drop: state.drop, colour: state.colour, scene: state.scene
        }));
        const el = document.getElementById('bSaved');
        if (el && announce) {
          el.hidden = false;
          el.textContent = (window.lang === 'zh')
            ? '已保存在本机 · 刷新不丢失'
            : 'Saved on this device — survives refresh';
          el.classList.remove('flash');
          void el.offsetWidth;
          el.classList.add('flash');
        }
      } catch (e) { /* storage blocked — silently skip */ }
    }, 260);
  }

  /* the width that fills the photograph's opening at the preset drop */
  function openWidth(sc) {
    const q = sc.quad;
    const ratio = ((q.x1 - q.x0) * sc.iw) / ((q.y1 - q.y0) * sc.ih);
    return THREE.MathUtils.clamp(Math.round(sc.drop * ratio * 20) / 20, 2, 8.4);
  }

  /* deep link: index.html?w=5.20&h=2.80&c=black&s=cafe
     a link always wins; otherwise restore what this visitor last configured */
  const STORE_KEY = 'ailisi.config.v1';
  const qs = new URLSearchParams(location.search);
  const qw = parseFloat(qs.get('w')), qh = parseFloat(qs.get('h'));
  let restored = false;
  if (!qs.has('w') && !qs.has('h') && !qs.has('c') && !qs.has('s')) {
    try {
      const saved = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
      if (saved && typeof saved === 'object') {
        if (COLOURS[saved.colour]) state.colour = saved.colour;
        if (FILMS[saved.film]) state.film = saved.film;
        if (SCENES[saved.scene]) state.scene = saved.scene;
        if (isFinite(saved.w)) state.w = THREE.MathUtils.clamp(saved.w, 2, 8.4);
        if (isFinite(saved.drop)) state.drop = THREE.MathUtils.clamp(saved.drop, 1.6, 3);
        restored = true;
      }
    } catch (e) { /* private mode or corrupt payload — fall through to defaults */ }
  }
  if (COLOURS[qs.get('c')]) state.colour = qs.get('c');
  if (FILMS[qs.get('f')]) state.film = qs.get('f');
  if (SCENES[qs.get('s')]) state.scene = qs.get('s');
  if (!restored) {
    state.drop = SCENES[state.scene].drop;
    state.w = openWidth(SCENES[state.scene]);
  }
  if (!isNaN(qw)) state.w = THREE.MathUtils.clamp(qw, 2, 8.4);
  if (!isNaN(qh)) state.drop = THREE.MathUtils.clamp(qh, 1.6, 3);

  /* ---------- materials ---------- */
  /* the sheen travelling across the film is what tells the eye it is glazing */
  function sheenTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 512;
    const g = c.getContext('2d');
    g.clearRect(0, 0, 512, 512);

    const top = g.createLinearGradient(0, 0, 0, 74);
    top.addColorStop(0, 'rgba(255,255,255,.5)');
    top.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = top; g.fillRect(0, 0, 512, 74);

    g.translate(256, 256); g.rotate(-0.52);
    const band = (a, b, c1, c2, c3) => {
      const gr = g.createLinearGradient(-360, 0, 360, 0);
      gr.addColorStop(a, 'rgba(255,255,255,0)');
      gr.addColorStop((a + b) / 2, c1);
      gr.addColorStop(b, c2);
      gr.addColorStop(Math.min(1, b + 0.09), c3);
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(-420, -420, 840, 840);
    };
    band(0.30, 0.52, 'rgba(255,255,255,.12)', 'rgba(255,255,255,.30)', 'rgba(255,255,255,.09)');
    band(0.66, 0.74, 'rgba(255,255,255,.08)', 'rgba(255,255,255,.19)', 'rgba(255,255,255,.05)');

    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  const matFrame = new THREE.MeshStandardMaterial({ color: COLOURS[state.colour], roughness: state.colour === 'white' ? 0.55 : 0.38, metalness: 0.72, envMapIntensity: 1.1 });
  const matZip = new THREE.MeshStandardMaterial({ color: 0x12171d, roughness: 0.32, metalness: 0.86, envMapIntensity: 1.2 });

  /* the photograph is a real plane inside the scene, parented to the camera so
     it always lines up with the calibrated opening. The film then refracts and
     reflects it instead of sitting on top of a flat CSS layer. */
  const texLoader = new THREE.TextureLoader();
  const matPhoto = new THREE.MeshBasicMaterial({ toneMapped: false, depthWrite: false, depthTest: false });
  const photoPlane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), matPhoto);
  photoPlane.position.set(0, 0, -1);
  photoPlane.renderOrder = -10;
  photoPlane.frustumCulled = false;
  camera.add(photoPlane);
  scene.add(camera);

  let _photoTex = null;
  function setPhoto(sc) {
    if (_photoTex) _photoTex.dispose();
    const t = texLoader.load(sc.img);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    matPhoto.map = _photoTex = t;
    matPhoto.needsUpdate = true;
  }

  /* clear PVC: physically transmissive, so the photo behind is refracted */
  const matGlass = new THREE.MeshPhysicalMaterial({
    color: 0xf7fcff,
    metalness: 0,
    roughness: 0.012,
    transmission: 1,
    thickness: 0.006,
    ior: 1.47,
    clearcoat: 0.08,
    clearcoatRoughness: 0.02,
    envMapIntensity: 0.05,
    toneMapped: false,
    side: THREE.DoubleSide
  });
  if (W() < 640) {
    matGlass.transmission = 0;
    matGlass.transparent = true;
    matGlass.opacity = 0.10;
    matGlass.roughness = 0.03;
    matGlass.envMapIntensity = 0.9;
  }

  /* rolled hem material — follows the film colour (black on clear, tea on charcoal) */
  const matHem = new THREE.MeshStandardMaterial({ color: 0x14181d, roughness: 0.82, metalness: 0.05 });
  const matStrap = new THREE.MeshStandardMaterial({ color: 0x0e1216, roughness: 0.9, metalness: 0 });

  function applyFilm() {
    const f = FILMS[state.film] || FILMS.clear;
    matGlass.color.setHex(f.color);
    matHem.color.setHex(state.film === 'brown' ? 0x2a1a18 : 0x14181d);
    if (W() < 640) matGlass.opacity = 0.10 * f.opacity;
    else {
      /* transmission stays physical; tint comes from colour + attenuation */
      matGlass.transmission = state.film === 'brown' ? 0.72 : 1;
      matGlass.thickness = state.film === 'brown' ? 0.05 : 0.006;
      matGlass.roughness = state.film === 'brown' ? 0.05 : 0.012;
    }
  }
  applyFilm();

  const matSheen = new THREE.MeshBasicMaterial({
    map: sheenTexture(), transparent: true, opacity: 0.35,
    depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide
  });

  /* ---------- model ---------- */
  const root = new THREE.Group();
  scene.add(root);

  let panels = [];           // { g, mesh, target, value }
  let panelsMeshes = [];     // cached mesh refs for raycaster
  let controls = null;

  const hotEls = [...stage.querySelectorAll('.hot')];
  const anchors = hotEls.map(() => new THREE.Vector3());

  /* AILISI real rule: panels come in 8 stocked widths; joiners add 10 or 20 cm.
     Pick the combination that hits the opening exactly, fewest panels first. */
  const STOCK_W = [0.9, 1.2, 1.5, 1.8, 2.1, 2.4, 2.7, 3.0];
  const JOINER_W = [0.10, 0.20];
  function stockSplit(w) {
    let best = null;
    const combos = (arr, k, start, out, all) => {
      if (out.length === k) { all.push(out.slice()); return; }
      for (let i = start; i < arr.length; i++) { out.push(arr[i]); combos(arr, k, i + 1, out, all); out.pop(); }
    };
    for (let n = 1; n <= 5; n++) {
      const all = []; combos(STOCK_W, n, 0, [], all);
      const jn = Math.max(0, n - 1);
      const jcombos = [[]];
      for (let k = 0; k < jn; k++) {
        const next = [];
        jcombos.forEach(c => JOINER_W.forEach(jw => next.push(c.concat(jw))));
        jcombos.length = 0; jcombos.push(...next);
      }
      for (const combo of all) for (const jw of jcombos) {
        const total = combo.reduce((a, b) => a + b, 0) + jw.reduce((a, b) => a + b, 0);
        if (Math.abs(total - w) < 0.005) {
          const score = [n, jw.length, Math.max(0, ...jw)];
          if (!best || score[0] < best.score[0] ||
              (score[0] === best.score[0] && score[1] < best.score[1]) ||
              (score[0] === best.score[0] && score[1] === best.score[1] && score[2] < best.score[2])) {
            best = { score, panels: combo.slice(), joiners: jw.slice(), total };
          }
        }
      }
    }
    if (best) return best;
    // fallback: nearest single stock width or simple 1.2 m split (rare)
    const nearest = STOCK_W.reduce((a, b) => Math.abs(b - w) < Math.abs(a - w) ? b : a, STOCK_W[0]);
    return { score: [1,0,0], panels: [nearest], joiners: [], total: nearest };
  }
  const panelCount = (w) => stockSplit(w).panels.length;

  function disposeTree(obj) {
    obj.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
  }

  function build() {
    const wasOpen = panels.length ? panels.every((p) => p.target > 0.5) : false;
    for (const child of [...root.children]) {
      disposeTree(child);
      root.remove(child);
    }
    panels = [];

    const split = stockSplit(state.w);
    const n = split.panels.length;
    const drop = state.drop;
    let acc = -state.w / 2;
    const panelX = [];   // [centreX, width] per panel
    split.panels.forEach((pw, i) => {
      panelX.push([acc + pw / 2, pw]);
      acc += pw + (split.joiners[i] || 0);
    });

    /* top beam + bottom rail — hide the frame where the photo already has a
       real pergola/posts, so we don't draw a flat line over the real roof */
    const hideFrame = !!(SCENES[state.scene] || {}).hideFrame;
    if (!hideFrame) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(state.w + 0.14, 0.075, 0.13), matFrame);
      beam.position.set(0, drop + 0.055, 0.07);
      root.add(beam);
    }

    /* weighted hem — the real product is the PVC rolled into a dark bundle
       held by two tie straps (not a bare metal rail) */
    const hem = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, state.w + 0.10, 16), matHem);
    hem.rotation.z = Math.PI / 2;
    hem.position.set(0, 0.045, 0.075);
    root.add(hem);
    /* two black tie loops hanging from the rolled hem */
    [-1, 1].forEach((s) => {
      const x = s * (state.w / 2 - 0.06);
      const loop = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.014, 8, 20), matStrap);
      loop.position.set(x, 0.02, 0.11);
      loop.rotation.y = Math.PI / 2;
      root.add(loop);
    });

    /* posts at each panel boundary (real widths, not even split) */
    if (!hideFrame) {
      panelX.forEach(([cx0, w0]) => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.038, drop + 0.11, 0.09), matFrame);
        post.position.set(cx0 - w0 / 2, (drop + 0.11) / 2, 0.07);
        root.add(post);
      });
      const endPost = new THREE.Mesh(new THREE.BoxGeometry(0.038, drop + 0.11, 0.09), matFrame);
      const lastX = panelX[n - 1][0] + panelX[n - 1][1] / 2;
      endPost.position.set(lastX, (drop + 0.11) / 2, 0.07);
      root.add(endPost);
    }

    /* panels: a film group that rolls up into a top roller + the roller itself */
    const matRoll = new THREE.MeshStandardMaterial({ color: 0x2a2f36, roughness: 0.35, metalness: 0.55 });
    for (let i = 0; i < n; i++) {
      const cx = panelX[i][0], pw = panelX[i][1];
      const pg = new THREE.Group();       // whole bay (for raycast)
      root.add(pg);

      /* film group — anchored at the TOP (y = drop), scales down toward it */
      const film = new THREE.Group();
      film.position.set(0, drop, 0);
      pg.add(film);

      const mesh = new THREE.Mesh(new THREE.BoxGeometry(pw - 0.012, drop, 0.008), matGlass);
      mesh.position.set(cx, -drop / 2, 0);
      mesh.renderOrder = 2;
      mesh.userData.panel = i;
      film.add(mesh);

      const sheen = new THREE.Mesh(new THREE.PlaneGeometry(pw - 0.012, drop), matSheen);
      sheen.position.set(cx, -drop / 2, 0.006);
      sheen.renderOrder = 3;
      film.add(sheen);

      [-1, 1].forEach((s) => {
        const zip = new THREE.Mesh(new THREE.BoxGeometry(0.038, drop, 0.014), matZip);
        zip.position.set(cx + s * (pw / 2 - 0.016), -drop / 2, 0.012);
        film.add(zip);
      });

      /* Bottom hem reaches HALFWAY INTO THE JOINER GAP on both sides, so
         neighbouring hems meet exactly at the middle of the seam — no gap.
         (joiners[i] is the gap AFTER panel i; joiners[i-1] is the gap BEFORE it) */
      const gapL = i > 0 ? (split.joiners[i - 1] || 0) : 0;
      const gapR = split.joiners[i] || 0;
      const barW = pw + gapL / 2 + gapR / 2 + 0.012;
      const barCx = cx + (gapR - gapL) / 4;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(barW, 0.04, 0.02), matZip);
      bar.position.set(barCx, -drop + 0.03, 0.016);
      film.add(bar);

      /* rolled-up bundle at the top — grows as the film winds on */
      const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, pw - 0.04, 16), matRoll);
      roll.rotation.z = Math.PI / 2;
      roll.position.set(cx, drop - 0.02, 0.02);
      roll.scale.set(1, 1, 0.001);
      pg.add(roll);

      panels.push({ g: pg, film, roll, mesh, cx, pw,
                    target: wasOpen ? 1 : 0, value: wasOpen ? 1 : 0 });
    }

    /* hotspots follow the geometry */
    if (anchors.length === 4) {
      const x0 = panelX[0][0] - panelX[0][1] / 2;
      anchors[0].set(panelX[0][0], drop * 0.62, 0.12);
      anchors[1].set(n > 1 ? panelX[1][0] - panelX[1][1] / 2 : x0 + panelX[0][1], drop * 0.42, 0.14);
      anchors[2].set(x0, drop * 0.9, 0.16);
      anchors[3].set(panelX[Math.min(1, n - 1)][0], 0.1, 0.12);
      hotEls[1].style.display = n > 1 ? '' : 'none';
    }

    panelsMeshes = panels.map((p) => p.mesh);
    updateReadout();
    frameModel();
  }

  function updateReadout() {
    const n = panelCount(state.w), j = n - 1;
    const dim = document.getElementById('vDim');
    const sp = document.getElementById('vSplit');
    const wEl = document.getElementById('vW');
    const hEl = document.getElementById('vH');
    if (wEl) wEl.textContent = state.w.toFixed(2) + ' m';
    if (hEl) hEl.textContent = state.drop.toFixed(2) + ' m';
    if (dim) dim.textContent = Math.round(state.w * 1000).toLocaleString('en-US') + ' × ' +
      Math.round(state.drop * 1000).toLocaleString('en-US') + ' mm';
    if (sp) {
      sp.textContent = (window.lang === 'zh')
        ? n + ' 片帘 · ' + j + ' 条连接件'
        : n + (n > 1 ? ' panels' : ' panel') + ' · ' + j + (j === 1 ? ' joiner' : ' joiners');
    }
    updateTakeoff();

    const fit = document.getElementById('bFit');
    if (fit) {
      const sc = SCENES[state.scene] || SCENES.terrace;
      const target = openWidth(sc);
      const off = Math.abs(state.w - target) > 0.06 || Math.abs(state.drop - sc.drop) > 0.06;
      fit.hidden = !off;
      if (off) {
        fit.textContent = (window.lang === 'zh')
          ? '照片开口：' + target.toFixed(2) + ' × ' + sc.drop.toFixed(2) + ' m — 一键套用'
          : 'Photo fit ' + target.toFixed(2) + ' × ' + sc.drop.toFixed(2) + ' m — apply';
      }
    }
    persist();
    if (abOn) abPaint();
  }

  function updateTakeoff() {
    const zh = window.lang === 'zh';
    const split = stockSplit(state.w);
    const n = split.panels.length, j = split.joiners.length;
    const panelList = split.panels.map(x => Math.round(x * 100) + ' cm').join(' + ');
    const area = state.w * state.drop;
    const set = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };

    set('bDim', state.w.toFixed(2) + ' × ' + state.drop.toFixed(2));
    set('bPanels', n + ' × [' + panelList + ']');
    set('bJoiners', j ? split.joiners.map(x => Math.round(x * 100)).join(' + ') + ' × 210 cm' : 'none');
    set('bArea', area.toFixed(2) + ' m²');
    set('bWeight', '≈ ' + (area * 1.05).toFixed(1) + ' kg');
    set('bFilm', (zh ? FILM_ZH[state.film] : FILM_EN[state.film]) + ' PVC');
    set('bFrame', zh ? FRAME_ZH[state.colour] : FRAME_EN[state.colour]);
    const sc = SCENES[state.scene] || SCENES.terrace;
    set('bScene', zh ? sc.zh : sc.en);

    const note = document.getElementById('bNote');
    if (note) {
      let txt;
      if (state.w > 8.1) {
        txt = zh
          ? '<strong>超过 8 m。</strong>建议分成两榀，中间加一根立柱——每片采用爱丽丝标准宽度。'
          : '<strong>Over 8 m.</strong> Split it into two bays with a centre post — using AILISI stocked panel widths.';
      } else if (state.drop > 2.9) {
        txt = zh
          ? '<strong>帘高 ' + state.drop.toFixed(2) + ' m。</strong>建议增加中横梁，控制高处风摆。'
          : '<strong>' + state.drop.toFixed(2) + ' m drop.</strong> Add a mid rail to control wind movement at that height.';
      } else {
        txt = zh
          ? '按爱丽丝标准宽度分为 <strong>' + n + ' 片</strong>：' + panelList + '，配 ' + j + ' 条连接件。'
          : 'AILISI stock widths: <strong>' + n + ' panels</strong> of ' + panelList + ', with ' + j + ' joiner' + (j === 1 ? '' : 's') + '.';
      }
      note.innerHTML = txt;
      const openBays = panels.filter((p) => p.target > 0.5).length;
      if (openBays > 0) {
        note.innerHTML += zh
          ? ' <strong>' + openBays + ' 片已升起</strong>，可由单开间通行。'
          : ' <strong>' + openBays + (openBays > 1 ? ' bays' : ' bay') + ' lifted</strong> for access.';
      }
    }

    const go = document.getElementById('bGo');
    if (go) {
      go.href = 'custom.html?w=' + state.w.toFixed(2) + '&h=' + state.drop.toFixed(2) +
        '&c=' + state.colour + '&s=' + state.scene;
    }
  }

  /* place the photograph so its chosen focus point sits in the middle of the
     stage, and return the pixel geometry the camera solve needs */
  const vbg = document.getElementById('vbg');
  const vbg2 = document.getElementById('vbg2');

  function layoutPhoto() {
    const sc = SCENES[state.scene] || SCENES.terrace;
    const bw = W(), bh = H();
    if (!vbg2 || !bw || !bh) return null;
    const q = sc.quad;
    const cover = Math.max(bw / sc.iw, bh / sc.ih) * (sc.zoom || 1);
    const fits = (bw * 0.88) / ((q.x1 - q.x0) * sc.iw);
    const s = fits < cover ? fits : cover;
    const dw = sc.iw * s, dh = sc.ih * s;
    /* clamp the offset instead of scaling up, so an off-centre focus never
       leaves a bare edge and the photograph stays as wide as possible */
    const dx = Math.min(0, Math.max(bw - dw, bw / 2 - sc.focus.x * dw));
    const dy = Math.min(0, Math.max(bh - dh, bh / 2 - sc.focus.y * dh));
    vbg2.style.backgroundSize = dw.toFixed(1) + 'px ' + dh.toFixed(1) + 'px';
    vbg2.style.backgroundPosition = dx.toFixed(1) + 'px ' + dy.toFixed(1) + 'px';
    return { dw, dh, dx, dy, bw, bh, sc };
  }

  /* solve the camera so the blind exactly covers the photographed opening */
  function frameModel() {
    const r = layoutPhoto();
    if (!r || !controls) return;
    const q = r.sc.quad;
    const qT = r.dy + q.y0 * r.dh;
    const qB = r.dy + q.y1 * r.dh;
    const tan = Math.tan(camera.fov * Math.PI / 360);
    const d = (r.sc.drop * r.bh) / (Math.max(qB - qT, 1) * 2 * tan);
    const cy = (qB / r.bh - 0.5) * 2 * d * tan;
    camera.position.set(0, cy, d);
    controls.target.set(0, cy, 0);
    controls.minDistance = d * 0.6;
    controls.maxDistance = d * 1.7;
    controls.update();
    placePhoto(r);
  }

  /* map the same pixel layout onto the camera-mounted photo plane */
  function placePhoto(r) {
    if (!r) return;
    const tan = Math.tan(camera.fov * Math.PI / 360);
    const vw = 2 * tan * camera.aspect, vh = 2 * tan;
    photoPlane.scale.set((r.dw / r.bw) * vw, (r.dh / r.bh) * vh, 1);
    photoPlane.position.set(
      ((r.dx + r.dw / 2) / r.bw - 0.5) * vw,
      (0.5 - (r.dy + r.dh / 2) / r.bh) * vh,
      -1
    );
  }

  /* ---------- controls ---------- */
  controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, state.drop / 2 + 0.05, 0.06);
  controls.enableDamping = true;
  controls.dampingFactor = 0.055;
  controls.enablePan = false;
  controls.minDistance = 2.6;
  controls.maxDistance = 15;
  controls.minPolarAngle = 1.50;
  controls.maxPolarAngle = 1.63;
  controls.minAzimuthAngle = -0.13;
  controls.maxAzimuthAngle = 0.13;
  controls.rotateSpeed = window.matchMedia && window.matchMedia('(pointer:coarse)').matches ? 0.3 : 0.5;
  controls.enableZoom = false;
  controls.autoRotate = true;
  controls.autoRotateSpeed = 0.28;
  let _arResume = null;
  function pauseAR() {
    controls.autoRotate = false;
    if (_arResume) { clearTimeout(_arResume); _arResume = null; }
  }
  function scheduleAR() {
    if (_arResume) clearTimeout(_arResume);
    _arResume = setTimeout(() => { controls.autoRotate = true; _arResume = null; }, 6000);
  }

  build();

  /* ---------- hotspot projection ---------- */
  const v = new THREE.Vector3();
  function placeHotspots() {
    const w = W(), h = H();
    hotspotsLoop(w, h);
  }
  function hotspotsLoop(w, h) {
    hotEls.forEach((el, i) => {
      v.copy(anchors[i]).project(camera);
      const on = v.z < 1 && v.z > -1 && Math.abs(v.x) < 1.12 && Math.abs(v.y) < 1.15;
      el.classList.toggle('on', on);
      if (!on) return;
      const x = (v.x * 0.5 + 0.5) * w;
      const y = (-v.y * 0.5 + 0.5) * h;
      el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
    });
  }

  /* ---------- dimension overlay ---------- */
  const dimW = document.getElementById('dimW');
  const dimH = document.getElementById('dimH');

  function drawDim(g, ax, ay, bx, by, label) {
    if (!g) return;
    const l = g.querySelector('.l'), tk = g.querySelector('.tk'), tk2 = g.querySelector('.tk2'), t = g.querySelector('.t');
    const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1;
    const nx = (-dy / len) * 4, ny = (dx / len) * 4;
    l.setAttribute('x1', ax.toFixed(1)); l.setAttribute('y1', ay.toFixed(1));
    l.setAttribute('x2', bx.toFixed(1)); l.setAttribute('y2', by.toFixed(1));
    tk.setAttribute('x1', (ax - nx).toFixed(1)); tk.setAttribute('y1', (ay - ny).toFixed(1));
    tk.setAttribute('x2', (ax + nx).toFixed(1)); tk.setAttribute('y2', (ay + ny).toFixed(1));
    tk2.setAttribute('x1', (bx - nx).toFixed(1)); tk2.setAttribute('y1', (by - ny).toFixed(1));
    tk2.setAttribute('x2', (bx + nx).toFixed(1)); tk2.setAttribute('y2', (by + ny).toFixed(1));
    t.setAttribute('x', ((ax + bx) / 2).toFixed(1));
    t.setAttribute('y', ((ay + by) / 2).toFixed(1));
    t.textContent = label;
  }

  function updateDims() {
    if (!dimW || !dimH) return;
    const p = (x, y, z) => {
      v.set(x, y, z).project(camera);
      return { x: (v.x * 0.5 + 0.5) * W(), y: (-v.y * 0.5 + 0.5) * H() };
    };
    const a = p(-state.w / 2, 0.02, 0.6), b = p(state.w / 2, 0.02, 0.6);
    drawDim(dimW, a.x, a.y + 16, b.x, b.y + 16, state.w.toFixed(2) + ' m');
    const c = p(-state.w / 2 - 0.32, 0, 0.45), d = p(-state.w / 2 - 0.32, state.drop, 0.45);
    drawDim(dimH, c.x, c.y, d.x, d.y, state.drop.toFixed(2) + ' m');
  }

  /* ---------- scene presets ---------- */
  const modeBtns = [...stage.querySelectorAll('[data-mode]')];

  const setLift = (on) => {
    panels.forEach((p) => { p.target = on ? 1 : 0; });
    modeBtns.filter((x) => x.dataset.group === 'lift')
      .forEach((x) => x.classList.toggle('on', (x.dataset.value === 'open') === on));
    updateReadout();
  };

  modeBtns.forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.group === 'lift') setLift(b.dataset.value === 'open');
  }));

  function setScene(name, applyRecommended) {
    const sc = SCENES[name] || SCENES.terrace;
    state.scene = SCENES[name] ? name : 'terrace';

    if (applyRecommended !== false) {
      state.drop = sc.drop;
      state.w = openWidth(sc);
    }

    if (vbg2) vbg2.style.backgroundImage = 'url("' + sc.img + '")';
    if (vbg) vbg.style.backgroundImage = 'url("' + sc.img + '")';
    setPhoto(sc);

    root.visible = !sc.photoOnly;   // real photo scene: no superimposed 3D film
    const stageEl = document.getElementById('vstage');
    if (stageEl) {
      stageEl.classList.toggle('photo-mode', !!sc.photoOnly);
      stageEl.classList.toggle('no-frame', !!sc.hideFrame);
    }
    const layoutEl = stageEl ? stageEl.closest('.vlayout') : null;
    if (layoutEl) layoutEl.classList.toggle('photo-mode', !!sc.photoOnly);
    const pn = document.getElementById('photoNotes');
    if (pn) pn.hidden = !sc.photoOnly;
    const vbar = document.getElementById('vbar');
    if (vbar) vbar.style.opacity = sc.photoOnly ? '.45' : '';
    const vscene = document.getElementById('vscene');
    /* keep scene buttons usable, but dim the size/colour controls on photo-only */
    sec.querySelectorAll('.vs').forEach((b) => b.classList.toggle('on', b.dataset.scene === state.scene));
    key.color.setHex(sc.key);
    key.intensity = sc.keyI;
    key.position.set(-5.2, sc.keyI > 3.6 ? 7.4 : 4.6, 5.2);
    hemi.intensity = sc.hemiI;
    rim.intensity = sc.rimI;
    renderer.toneMappingExposure = sc.exp;
    matSheen.opacity = sc.keyI < 3 ? 0.25 : 0.16;

    build();
  }

  /* ---------- dimension + finish controls ---------- */
  sec.querySelectorAll('.stp').forEach((b) => {
    b.addEventListener('click', () => {
      const step = 0.2 * Number(b.dataset.dir);
      if (b.dataset.step === 'w') {
        state.w = THREE.MathUtils.clamp(Math.round((state.w + step) * 100) / 100, 2, 8.4);
      } else {
        state.drop = THREE.MathUtils.clamp(Math.round((state.drop + step) * 100) / 100, 1.6, 3);
      }
      build();
    });
  });

  sec.querySelectorAll('.swb').forEach((b) => {
    b.addEventListener('click', () => {
      const name = b.dataset.colour;
      if (!COLOURS[name]) return;
      state.colour = name;
      matFrame.color.setHex(COLOURS[name]);
      matFrame.roughness = (name === 'white') ? 0.55 : 0.38;
      sec.querySelectorAll('.swb').forEach((x) => x.classList.toggle('on', x === b));
      updateTakeoff();
    });
  });

  sec.querySelectorAll('.film-sw').forEach((b) => {
    b.addEventListener('click', () => {
      const name = b.dataset.film;
      if (!FILMS[name]) return;
      state.film = name;
      applyFilm();
      sec.querySelectorAll('.film-sw').forEach((x) => x.classList.toggle('on', x === b));
      const lb = document.getElementById('vFilmLb');
      if (lb) lb.textContent = window.lang === 'zh' ? FILM_ZH[name] : FILM_EN[name];
      updateTakeoff();
      persist();
    });
  });

  const fitBtn = document.getElementById('bFit');
  if (fitBtn) fitBtn.addEventListener('click', () => {
    const sc = SCENES[state.scene] || SCENES.terrace;
    state.w = openWidth(sc);
    state.drop = sc.drop;
    build();
  });

  sec.querySelectorAll('.vs').forEach((b) => {
    b.addEventListener('click', () => setScene(b.dataset.scene, true));
  });

  /* keep the UI in sync with any deep-linked state */
  sec.querySelectorAll('.swb').forEach((x) => x.classList.toggle('on', x.dataset.colour === state.colour));
  sec.querySelectorAll('.film-sw').forEach((x) => x.classList.toggle('on', x.dataset.film === state.film));
  const flb = document.getElementById('vFilmLb');
  if (flb) flb.textContent = window.lang === 'zh' ? FILM_ZH[state.film] : FILM_EN[state.film];
  const hasSize = !isNaN(qw) || !isNaN(qh);
  /* a restored session keeps its own width/drop — only snap to the photo
     opening when nothing was saved and no size came in through the link */
  setScene(state.scene, !hasSize && !restored);

  /* ---------- hover + click a bay ---------- */
  const ray = new THREE.Raycaster();
  const ptr = new THREE.Vector2();
  const bayEl = document.getElementById('vbay');
  const hintEl = document.getElementById('vhint');
  let down = null;
  let hovered = -1;

  function proj(x, y, z) {
    v.set(x, y, z).project(camera);
    return { x: (v.x * 0.5 + 0.5) * W(), y: (-v.y * 0.5 + 0.5) * H() };
  }

  function panelAt(e) {
    const r = canvas.getBoundingClientRect();
    ptr.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    ptr.y = -((e.clientY - r.top) / r.height) * 2 + 1;
    ray.setFromCamera(ptr, camera);
    const hit = ray.intersectObjects(panelsMeshes, false)[0];
    return hit ? hit.object.userData.panel : -1;
  }

  function paintHover(e) {
    if (hovered < 0) {
      if (bayEl) bayEl.classList.remove('on');
      if (hintEl) hintEl.classList.remove('on');
      return;
    }
    const p = panels[hovered];
    if (!p) return;
    const cx = p.cx, pw = p.pw;
    const a = proj(cx - pw / 2 + 0.012, state.drop * (1 - 0.96 * p.value), 0.1);
    const b = proj(cx + pw / 2 - 0.012, state.drop, 0.1);
    if (bayEl) {
      bayEl.classList.add('on');
      bayEl.style.left = a.x.toFixed(1) + 'px';
      bayEl.style.top = b.y.toFixed(1) + 'px';
      bayEl.style.width = Math.max(10, b.x - a.x).toFixed(1) + 'px';
      bayEl.style.height = Math.max(10, a.y - b.y).toFixed(1) + 'px';
    }
    if (hintEl && e) {
      const st = stage.getBoundingClientRect();
      hintEl.classList.add('on');
      hintEl.style.left = (e.clientX - st.left).toFixed(1) + 'px';
      hintEl.style.top = (e.clientY - st.top).toFixed(1) + 'px';
      const open = p.target > 0.5;
      hintEl.textContent = (window.lang === 'zh')
        ? (open ? '点击放下这片' : '点击升起这片')
        : (open ? 'Click to lower this bay' : 'Click to lift this bay');
    }
  }

  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    const i = panelAt(e);
    if (i !== hovered) {
      hovered = i;
      canvas.style.cursor = i >= 0 ? 'pointer' : '';
    }
    paintHover(e);
  });

  canvas.addEventListener('pointerleave', () => {
    hovered = -1;
    canvas.style.cursor = '';
    paintHover(null);
  });

  canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; pauseAR(); });
  canvas.addEventListener('pointerup', (e) => {
    if (!down) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    down = null;
    if (moved > 6) { scheduleAR(); return; }
    if (abOn) return;

    const i = panelAt(e);
    if (i < 0) { scheduleAR(); return; }
    const p = panels[i];
    p.target = p.target > 0.5 ? 0 : 1;
    const all = panels.every((x) => x.target > 0.5);
    const none = panels.every((x) => x.target < 0.5);
    modeBtns.filter((x) => x.dataset.group === 'lift').forEach((x) => {
      x.classList.toggle('on', (x.dataset.value === 'open' && all) || (x.dataset.value === 'closed' && none));
    });
    updateReadout();
    paintHover(null);
    scheduleAR();
  });

  /* ---------- loop ---------- */
  const clock = new THREE.Clock();
  let visible = true;

  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => { visible = e.isIntersecting; });
  }, { threshold: 0.08 });
  io.observe(stage);

  let _roTimer = null;
  const ro = new ResizeObserver(() => {
    const w = W(), h = H();
    if (!w || !h) return;
    /* immediately resize the canvas so the viewport never letterboxes,
       but debounce the camera re-solve — frameModel re-places the photo
       plane and re-targets OrbitControls, which is expensive on a drag. */
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, w < 700 ? 1.6 : 2));
    if (_roTimer) clearTimeout(_roTimer);
    _roTimer = setTimeout(() => { _roTimer = null; frameModel(); }, 100);
  });
  ro.observe(stage);

  /* keeps the blind welded to the paving in the photograph */
  const shadowEl = document.getElementById('vshadow');
  function updateShadow() {
    if (!shadowEl) return;
    const xAt = (x) => {
      v.set(x, 0, 0.07).project(camera);
      return (v.x * 0.5 + 0.5) * W();
    };
    const l = xAt(-state.w / 2 - 0.06), r = xAt(state.w / 2 + 0.06);
    v.set(0, 0, 0.07).project(camera);
    const y = (-v.y * 0.5 + 0.5) * H();
    shadowEl.style.display = 'block';
    shadowEl.style.left = (l - 12) + 'px';
    shadowEl.style.width = Math.max(28, r - l + 24) + 'px';
    shadowEl.style.top = (y - 2) + 'px';
    shadowEl.style.height = '28px';
  }

  function frame() {
    requestAnimationFrame(frame);
    if (!visible) return;

    const dt = Math.min(clock.getDelta(), 0.05);
    panels.forEach((p) => {
      p.value += (p.target - p.value) * Math.min(1, dt * 4.2);
      const k = 1 - 0.96 * p.value;          // film shrinks toward the top
      p.film.scale.y = k;
      const r = 0.02 + 0.98 * p.value;        // roller bundle grows as film winds on
      p.roll.scale.set(r, 1, r);
      p.roll.visible = p.value > 0.02;
    });

    controls.update();
    placeHotspots();
    updateDims();
    updateShadow();
    if (hovered >= 0) paintHover(null);
    renderer.render(scene, camera);
  }

  camera.updateMatrixWorld();
  renderer.render(scene, camera);
  placeHotspots();
  updateDims();
  updateShadow();
  frame();

  /* ---------- A/B before–after comparison ---------- */
  function abPaint() {
    if (!abEl) return;
    const sc = SCENES[state.scene] || SCENES.terrace;
    abEl.style.backgroundImage = 'url("' + sc.img + '")';
    abEl.style.backgroundPosition =
      (sc.focus.x * 100).toFixed(1) + '% ' + (sc.focus.y * 100).toFixed(1) + '%';
    abEl.style.clipPath = 'inset(0 ' + (100 - abPos).toFixed(2) + '% 0 0)';
    if (abLine) abLine.style.left = abPos.toFixed(2) + '%';
  }

  function setAB(on) {
    abOn = on;
    if (abEl) abEl.classList.toggle('on', on);
    if (abLine) abLine.hidden = !on;
    if (abBtn) {
      abBtn.classList.toggle('on', on);
      abBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    if (controls) controls.enabled = !on;
    if (on) {
      pauseAR();
      hovered = -1;
      paintHover(null);
      abPaint();
    } else {
      scheduleAR();
    }
  }

  if (abBtn) abBtn.addEventListener('click', () => setAB(!abOn));

  if (abLine) {
    let abDrag = false;
    const abFrom = (e) => {
      const r = stage.getBoundingClientRect();
      if (!r.width) return;
      abPos = Math.max(4, Math.min(96, ((e.clientX - r.left) / r.width) * 100));
      abPaint();
    };
    abLine.addEventListener('pointerdown', (e) => {
      abDrag = true;
      try { abLine.setPointerCapture(e.pointerId); } catch (err) { /* older engines */ }
      e.preventDefault();
      e.stopPropagation();
      abFrom(e);
    });
    abLine.addEventListener('pointermove', (e) => { if (abDrag) abFrom(e); });
    const abEnd = (e) => {
      abDrag = false;
      try { abLine.releasePointerCapture(e.pointerId); } catch (err) { /* already released */ }
    };
    abLine.addEventListener('pointerup', abEnd);
    abLine.addEventListener('pointercancel', abEnd);
  }

  /* ---------- printable specification sheet ---------- */
  function printSpec() {
    const zh = window.lang === 'zh';
    const sc = SCENES[state.scene] || SCENES.terrace;
    const split = stockSplit(state.w);
    const n = split.panels.length, j = split.joiners.length;
    const panelList = split.panels.map(x => Math.round(x * 100) + ' cm').join(' + ');
    const area = state.w * state.drop;
    const esc = (s) => String(s).replace(/[&<>"]/g, (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const L = (en, cn) => esc(zh ? cn : en);

    const rows = [
      [L('Opening', '开口尺寸'), state.w.toFixed(2) + ' × ' + state.drop.toFixed(2) + ' m'],
      [L('Panels', '帘片数'), n + ' × [' + panelList + ']'],
      [L('Zip joiners', '拉链连接件'), j ? split.joiners.map(x => Math.round(x * 100)).join(' + ') + ' × 210 cm' : 'none'],
      [L('Film area', '膜材面积'), area.toFixed(2) + ' m²'],
      [L('Film weight', '膜材重量'), '≈ ' + (area * 1.05).toFixed(1) + ' kg'],
      [L('Frame finish', '边框颜色'), esc(zh ? FRAME_ZH[state.colour] : FRAME_EN[state.colour])],
      [L('Scene', '场景'), esc(zh ? sc.zh : sc.en)],
      [L('Film', '膜材'), (zh ? FILMS[state.film].zh : FILMS[state.film].en) + ' — ' +
        L('0.7 mm, UV stabilised, welded zip edge both sides.',
          '0.7 毫米，抗紫外线，两侧焊接拉链边。')]
    ];

    const now = new Date();
    const stamp = now.getFullYear() + '-' +
      String(now.getMonth() + 1).padStart(2, '0') + '-' +
      String(now.getDate()).padStart(2, '0');
    const ref = 'AL-' + state.scene.slice(0, 3).toUpperCase() + '-' +
      Math.round(state.w * 100) + 'x' + Math.round(state.drop * 100) + '-' +
      now.getFullYear().toString().slice(2) + String(now.getMonth() + 1).padStart(2, '0') + String(now.getDate()).padStart(2, '0');
    const img = new URL(sc.img, location.href).href;

    const html = '<!doctype html><html lang="' + (zh ? 'zh' : 'en') + '"><head><meta charset="utf-8">' +
      '<title>' + ref + '</title><style>' +
      '*{box-sizing:border-box}body{margin:0;padding:34px 38px;font:14px/1.55 -apple-system,"Segoe UI",Helvetica,Arial,sans-serif;color:#12202e}' +
      '.hd{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid #12202e;padding-bottom:14px}' +
      '.brand{font-size:21px;font-weight:800;letter-spacing:3px}' +
      '.sub{font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#6c7d8c;margin-top:5px}' +
      '.ref{text-align:right;font-size:11px;letter-spacing:1px;color:#6c7d8c}' +
      '.ref b{display:block;font-size:14px;color:#12202e;letter-spacing:1.4px;margin-bottom:3px}' +
      'h1{font-size:17px;margin:26px 0 12px;letter-spacing:.2px}' +
      '.shot{width:100%;max-height:270px;object-fit:cover;display:block;border:1px solid #d7dee4}' +
      'table{width:100%;border-collapse:collapse;margin-top:20px}' +
      'th,td{text-align:left;padding:10px 4px;border-bottom:1px solid #e3e8ec;font-size:13px}' +
      'th{width:34%;font-weight:600;color:#5a6b7a;letter-spacing:.4px}' +
      'td{font-weight:700}' +
      '.big{display:flex;gap:26px;margin-top:22px;padding:16px 18px;background:#f4f6f8;border-left:3px solid #ae9a64}' +
      '.big div{font-size:11px;letter-spacing:1.4px;text-transform:uppercase;color:#6c7d8c}' +
      '.big b{display:block;font-size:19px;letter-spacing:0;color:#12202e;margin-top:4px;text-transform:none}' +
      '.ft{margin-top:30px;padding-top:12px;border-top:1px solid #e3e8ec;font-size:10.5px;color:#8494a1;letter-spacing:.6px;line-height:1.7}' +
      '@media print{@page{margin:14mm}body{padding:0}}' +
      '</style></head><body>' +
      '<div class="hd"><div><div class="brand">AILISI</div><div class="sub">' +
      L('Outdoor clear PVC systems', '户外透明 PVC 系统') + '</div></div>' +
      '<div class="ref"><b>' + ref + '</b>' + stamp + '</div></div>' +
      '<h1>' + L('Configuration specification', '配置规格单') + '</h1>' +
      '<img class="shot" src="' + img + '" alt="">' +
      '<div class="big"><div>' + L('Opening width', '开口宽度') + '<b>' + state.w.toFixed(2) + ' m</b></div>' +
      '<div>' + L('Drop', '帘高') + '<b>' + state.drop.toFixed(2) + ' m</b></div>' +
      '<div>' + L('Panels', '帘片') + '<b>' + n + ' × [' + panelList + ']</b></div>' +
      '<div>' + L('Film area', '膜材面积') + '<b>' + area.toFixed(2) + ' m²</b></div></div>' +
      '<table>' + rows.map((r) => '<tr><th>' + r[0] + '</th><td>' + r[1] + '</td></tr>').join('') + '</table>' +
      '<div class="ft">' + L(
        'Indicative take-off generated from the online configurator. Final quantities, pricing and lead time are confirmed on survey.',
        '本清单由在线配置器自动生成，仅供初步参考。最终数量、报价与交期以现场测量确认为准。') +
      '<br>AILISI · ailisi.com.au</div>' +
      '</body></html>';

    /* print through a hidden same-origin frame: no pop-up blocker involved,
       and the sheet never inherits the site's print stylesheet */
    const frame = document.createElement('iframe');
    frame.setAttribute('aria-hidden', 'true');
    frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
    document.body.appendChild(frame);
    const fdoc = frame.contentWindow && frame.contentWindow.document;
    if (!fdoc) {
      frame.remove();
      if (bPrint) {
        bPrint.textContent = zh ? '打印窗口被阻止' : 'Print blocked by browser';
        setTimeout(() => { bPrint.textContent = zh ? '打印规格' : 'Print spec'; }, 2600);
      }
      return;
    }
    fdoc.open();
    fdoc.write(html);
    fdoc.close();

    let waited = 0;
    const fire = () => {
      const shot = fdoc.querySelector('img.shot');
      if (shot && !shot.complete && waited < 4000) {
        waited += 100;
        setTimeout(fire, 100);
        return;
      }
      try {
        frame.contentWindow.focus();
        frame.contentWindow.print();
      } catch (e) { /* the dialog is optional — user can still Ctrl/Cmd-P */ }
      setTimeout(() => { if (frame.parentNode) frame.remove(); }, 90000);
    };
    setTimeout(fire, 150);
  }

  if (bPrint) bPrint.addEventListener('click', printSpec);

  if (bReset) bReset.addEventListener('click', () => {
    try { localStorage.removeItem(STORE_KEY); } catch (e) { /* storage blocked */ }
    state.colour = 'anthracite';
    state.drop = SCENES[state.scene].drop;
    state.w = openWidth(SCENES[state.scene]);
    matFrame.color.setHex(COLOURS.anthracite);
    matFrame.roughness = 0.38;
    sec.querySelectorAll('.swb').forEach((x) =>
      x.classList.toggle('on', x.dataset.colour === 'anthracite'));
    const sv = document.getElementById('bSaved');
    if (sv) sv.hidden = true;
    _quietNext = true;
    build();
  });

  window.ailisiAfterLang = updateReadout;
  window.__ailisi3d = true;
}
