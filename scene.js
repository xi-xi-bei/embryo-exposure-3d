import * as THREE from 'three';
import { OrbitControls } from './vendor/OrbitControls.js';
import { buildStage } from './vendor/embryo-explorer/models.js';

/**
 * 3D anatomy meshes are adapted from Embryo Explorer by Pratik Gandhi
 * (https://github.com/pratikgx/embryo-explorer), MIT License.
 * See ./vendor/embryo-explorer/LICENSE and CREDITS.txt.
 */

export const SIGNAL_COLORS = {
  increased: 0xf97316,
  decreased: 0x0f9f8f,
  no_significant_association: 0x8b9aa6,
  mixed: 0xfb7185,
  insufficient: 0x94a3b8,
  none: 0x2dd4bf,
};

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// 16 representative Embryo Explorer stages mapped onto a continuous 0-40 week timeline.
const STAGE_BOUNDS = [1.0, 2.0, 3.0, 3.7, 4.6, 6.0, 8.5, 11.0, 14.0, 18.0, 22.0, 26.0, 30.0, 34.0, 38.0];
export function stageIndexForWeek(week) {
  const w = Number(week) || 0;
  for (let i = 0; i < STAGE_BOUNDS.length; i++) if (w < STAGE_BOUNDS[i]) return i;
  return 15;
}

const STAGE_INFO = [
  { phase: '受精卵（Day 1）', carnegie: '受精–卵裂', event: '单个受精卵被透明带包围，原核可见；随后开始卵裂。', weeks: '0–1 周' },
  { phase: '卵裂期（Day 3）', carnegie: '卵裂', event: '细胞数目增加但总体积近似不变，形成卵裂球。', weeks: '1–2 周' },
  { phase: '囊胚期（Day 5）', carnegie: '囊胚', event: '囊胚腔与内细胞团出现；滋养层包裹在外，即将着床。', weeks: '2–3 周' },
  { phase: '着床期（Day 10）', carnegie: '着床 / 二胚层', event: '二胚层胚盘形成，羊膜腔与卵黄囊出现。', weeks: '3–3.7 周' },
  { phase: '三胚层期（Week 4）', carnegie: '原肠胚', event: '外、中、内三胚层建立，脊索与体轴形成。', weeks: '3.7–4.6 周' },
  { phase: '胚胎折叠 / 体节期（Week 5）', carnegie: 'Carnegie 约 12–14 期', event: '扁平胚盘折叠成 C 形；神经管从中段先闭合，头尾两端（神经孔）仍暂时开放；心管、体节与卵黄囊出现。', weeks: '4.6–6 周' },
  { phase: '器官发生早期（Week 7）', carnegie: 'Carnegie 约 18–20 期', event: '脑泡扩张，心脏分隔；肝、肺、肾原基与肢芽出现。', weeks: '6–8.5 周' },
  { phase: '胚胎晚期（Week 10）', carnegie: 'Carnegie 约 23 期', event: '指/趾分开，尾退化；肠管暂时疝入脐带基部。', weeks: '8.5–11 周' },
  { phase: '胎儿早期（Week 12）', carnegie: '胎儿期开始', event: '胎儿头大、四肢成形，肠管回到腹腔。', weeks: '11–14 周' },
  { phase: '胎儿生长期（Week 16）', carnegie: '胎儿早期', event: '颈部与四肢变长，软骨开始骨化。', weeks: '14–18 周' },
  { phase: '胎儿中期（Week 20）', carnegie: '胎儿中期', event: '身体比例变匀称，面部可辨，大脑快速发育。', weeks: '18–22 周' },
  { phase: '胎儿中期（Week 24）', carnegie: '胎儿中期', event: '脑与肺结构更复杂，皮下脂肪仍少。', weeks: '22–26 周' },
  { phase: '胎儿晚期（Week 28）', carnegie: '胎儿晚期', event: '大脑皮层沟回加深，眼睑可睁，脂肪增加。', weeks: '26–30 周' },
  { phase: '胎儿晚期（Week 32）', carnegie: '胎儿晚期', event: '脸颊与四肢变丰满，器官继续成熟。', weeks: '30–34 周' },
  { phase: '胎儿晚期（Week 36）', carnegie: '胎儿晚期', event: '轮廓更平滑、四肢更饱满，姿势更蜷曲。', weeks: '34–38 周' },
  { phase: '足月（Week 40）', carnegie: '近分娩', event: '接近足月形态；循环与肺仍为胎儿期状态。', weeks: '38–40 周' },
];

export function getStageInfo(week) {
  return STAGE_INFO[stageIndexForWeek(week)];
}

const PART_TO_ORGAN = {
  neural: 'neural', heart: 'heart', liver: 'abdomen', gut: 'abdomen', kidneys: 'urinary',
  skeleton: 'limbs', support: 'placenta', body: 'whole', lungs: 'lungs', somites: 'whole',
  yolk: 'whole', zona: 'whole', cell: 'whole', nuclei: 'whole', blastomeres: 'whole',
  trophoblast: 'whole', inner: 'whole', epiblast: 'whole', hypoblast: 'whole', amnion: 'whole',
  ectoderm: 'whole', mesoderm: 'whole', endoderm: 'whole', axis: 'whole',
};
const ORGAN_TO_PARTS = {
  neural: ['neural'], brain: ['neural'], heart: ['heart'], lungs: ['lungs'], limbs: ['skeleton', 'body'], skeleton: ['skeleton'],
  face: ['body'], reproductive: ['body'], urinary: ['kidneys'], abdomen: ['gut', 'liver'], placenta: ['support'], whole: ['body'],
};
const INTERNAL_ORGANS = new Set(['neural', 'brain', 'heart', 'lungs', 'limbs', 'skeleton', 'urinary', 'abdomen', 'placenta']);
const ORGAN_PRIMARY_PART = { neural: 'neural', brain: 'neural', heart: 'heart', lungs: 'lungs', limbs: 'skeleton', skeleton: 'skeleton', face: 'body', reproductive: 'body', urinary: 'kidneys', abdomen: 'gut', placenta: 'support', whole: 'body' };
const ORGAN_LABEL_ZH = { neural: '神经管', brain: '脑/神经', heart: '心脏', lungs: '肺', limbs: '四肢/骨骼', skeleton: '骨骼', face: '口面', reproductive: '生殖系统', urinary: '肾/泌尿', abdomen: '腹壁/消化', placenta: '胎盘/脐带', whole: '整体' };
function organLabelAtWeek(organ, week) {
  const w = Number(week) || 0;
  if (organ === 'neural' || organ === 'brain') {
    if (w < 6.5) return '神经管 / 神经褶';
    if (w < 9) return '脑泡 / 神经管原基';
    return '脑与脊髓（发育中）';
  }
  if (organ === 'heart') return w < 6.5 ? '心管' : w < 9 ? '心管 / 原始心腔' : '心脏（发育中）';
  if (organ === 'lungs') return w < 7 ? '肺芽 / 呼吸原基' : '肺（发育中）';
  if (organ === 'limbs' || organ === 'skeleton') return w < 7.5 ? '肢芽' : w < 9 ? '肢芽 / 软骨原基' : '四肢与骨骼（发育中）';
  if (organ === 'face') return w < 9 ? '鳃弓 / 面突' : '口面（发育中）';
  if (organ === 'reproductive') return w < 9 ? '生殖结节 / 未分化生殖器' : '生殖系统（分化中）';
  if (organ === 'urinary') return w < 9 ? '肾原基 / 中肾' : '肾与泌尿（发育中）';
  if (organ === 'abdomen') return w < 9 ? '原始肠管 / 肝原基' : '腹壁与消化（发育中）';
  if (organ === 'placenta') return w < 9 ? '绒毛膜 / 早期胎盘' : '胎盘与脐带';
  if (organ === 'whole') return w < 9 ? '胚胎整体' : '胎儿整体';
  if (organ === 'postnatal') return '出生后神经发育随访';
  return ORGAN_LABEL_ZH[organ] || organ;
}

export class EmbryoScene {
  constructor(canvas, onOrganClick) {
    this.canvas = canvas;
    this.onOrganClick = onOrganClick;
    this.week = 5.6;
    this.highlights = {};
    this.selectedOrgan = null;
    this.activePartHighlights = new Map();
    this.activeHighlightMeshes = [];
    this.models = new Map();
    this.loads = new Map();
    this.currentIndex = -1;
    this.currentGroup = null;
    this.targetIndex = -1;
    this.fade = null;
    this.xray = false;
    this.time = 0;
    this.autoRotate = true;
    this.pointerDown = null;
    this.onCallouts = null;
    this.calloutTimer = 0;
    this.exposureActive = false;
    this.exposureIntensity = 0;
    this.exposureDirection = 'none';
    this.exposureBurst = 0;
    this.xrayRequested = false;
    this._init();
    this._applyWeek(this.week, true);
    this._loop();
  }

  _init() {
    const rect = this.canvas.getBoundingClientRect();
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(Math.max(1, rect.width), Math.max(1, rect.height), false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(33, Math.max(0.1, rect.width / Math.max(1, rect.height)), 0.05, 60);
    this.camera.position.set(3.3, 0.6, 6.6);
    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.enablePan = false;
    this.controls.minDistance = 2.6;
    this.controls.maxDistance = 13;
    this.controls.target.set(0, 0.1, 0);
    this.controls.autoRotate = true;
    this.controls.autoRotateSpeed = 0.55;
    this.controls.update();
    this.controls.saveState();

    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x7b8d86, 1.55));
    const key = new THREE.DirectionalLight(0xfff5ed, 2.75); key.position.set(3, 6, 7);
    this.scene.add(key);
    const rim = new THREE.DirectionalLight(0xe0f4f0, 1.65); rim.position.set(-4, 2, -4); this.scene.add(rim);
    const fill = new THREE.DirectionalLight(0xfff9f1, 0.5); fill.position.set(-3, 0, 3); this.scene.add(fill);

    // Stage platform (functional scale reference)
    const disc = new THREE.Mesh(new THREE.CircleGeometry(2.25, 72), new THREE.MeshBasicMaterial({ color: 0x5cc7b7, transparent: true, opacity: 0.045, depthWrite: false }));
    disc.rotation.x = -Math.PI / 2; disc.position.y = -1.455; this.scene.add(disc);
    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(2.25, 0.007, 8, 96), new THREE.MeshBasicMaterial({ color: 0x6fd3c4, transparent: true, opacity: 0.34 }));
    ring1.rotation.x = Math.PI / 2; ring1.position.y = -1.45; this.scene.add(ring1);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.72, 0.004, 6, 96), new THREE.MeshBasicMaterial({ color: 0x6fd3c4, transparent: true, opacity: 0.16 }));
    ring2.rotation.x = Math.PI / 2; ring2.position.y = -1.445; this.scene.add(ring2);
    this.exposureRing = new THREE.Mesh(new THREE.TorusGeometry(2.55, 0.016, 10, 96), new THREE.MeshBasicMaterial({ color: 0x7dd3c7, transparent: true, opacity: 0, depthWrite: false }));
    this.exposureRing.rotation.x = Math.PI / 2; this.exposureRing.position.y = -1.43; this.exposureRing.visible = false; this.scene.add(this.exposureRing);
    this.exposureHalo = new THREE.Mesh(new THREE.TorusGeometry(1.88, 0.014, 8, 96), new THREE.MeshBasicMaterial({ color: 0x7dd3c7, transparent: true, opacity: 0, depthWrite: false }));
    this.exposureHalo.rotation.x = Math.PI / 2; this.exposureHalo.position.y = -0.35; this.exposureHalo.visible = false; this.scene.add(this.exposureHalo);
    this.exposureParticleMaterial = new THREE.MeshBasicMaterial({ color: 0x7dd3c7, transparent: true, opacity: 0, depthWrite: false });
    this.exposureParticles = new THREE.Group();
    const particleGeo = new THREE.SphereGeometry(0.032, 8, 8);
    for (let i = 0; i < 18; i++) {
      const mesh = new THREE.Mesh(particleGeo, this.exposureParticleMaterial);
      mesh.userData = { phase: (i / 18) * Math.PI * 2, lane: (i % 3) - 1, lift: ((i * 7) % 11) / 10 };
      this.exposureParticles.add(mesh);
    }
    this.exposureParticles.visible = false;
    this.scene.add(this.exposureParticles);
    this.adminAnim = null;
    this.adminActive = false;
    this.adminGlowMat = new THREE.MeshBasicMaterial({ color: 0x7dd3c7, transparent: true, opacity: 0, depthWrite: false });
    this.adminGroup = new THREE.Group();
    const doseBody = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.105, 0.31, 6, 16),
      new THREE.MeshStandardMaterial({ color: 0xd8f7ef, emissive: 0x0f766e, emissiveIntensity: 1.0, roughness: 0.24, metalness: 0.08 }),
    );
    doseBody.rotation.z = Math.PI / 2;
    this.adminGroup.add(doseBody);
    this.adminBandMat = new THREE.MeshStandardMaterial({ color: 0xf1c27d, emissive: 0xb96d12, emissiveIntensity: 0.8, roughness: 0.3 });
    const doseBand = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.018, 8, 24), this.adminBandMat);
    doseBand.rotation.y = Math.PI / 2;
    this.adminGroup.add(doseBand);
    this.adminGroup.add(new THREE.Mesh(new THREE.SphereGeometry(0.25, 16, 12), this.adminGlowMat));
    this.adminGroup.visible = false;
    this.scene.add(this.adminGroup);
    this.adminTrailMat = new THREE.MeshBasicMaterial({ color: 0x7dd3c7, transparent: true, opacity: 0, depthWrite: false });
    this.adminTrail = new THREE.Group();
    const trailGeo = new THREE.SphereGeometry(0.032, 8, 8);
    for (let i = 0; i < 10; i++) this.adminTrail.add(new THREE.Mesh(trailGeo, this.adminTrailMat));
    this.adminTrail.visible = false;
    this.scene.add(this.adminTrail);
    this.adminPulseRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.3, 0.02, 10, 96),
      new THREE.MeshBasicMaterial({ color: 0x7dd3c7, transparent: true, opacity: 0, depthWrite: false }),
    );
    this.adminPulseRing.rotation.x = Math.PI / 2;
    this.adminPulseRing.position.y = -0.55;
    this.adminPulseRing.visible = false;
    this.scene.add(this.adminPulseRing);

    this.root = new THREE.Group();
    this.scene.add(this.root);
    this.raycaster = new THREE.Raycaster();
    this._bindPointer();
    this.resizeObserver = new ResizeObserver(() => this.resize());
    if (this.canvas.parentElement) this.resizeObserver.observe(this.canvas.parentElement);
    window.addEventListener('resize', () => this.resize());
  }

  _bindPointer() {
    this.canvas.addEventListener('pointerdown', (e) => { this.pointerDown = { x: e.clientX, y: e.clientY }; });
    this.canvas.addEventListener('pointerup', (e) => {
      if (!this.pointerDown) return;
      const dx = e.clientX - this.pointerDown.x, dy = e.clientY - this.pointerDown.y;
      this.pointerDown = null;
      if (Math.hypot(dx, dy) > 6 || !this.currentGroup) return;
      const rect = this.canvas.getBoundingClientRect();
      const ndc = new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
      this.raycaster.setFromCamera(ndc, this.camera);
      const hits = this.raycaster.intersectObjects(this.currentGroup.children, true);
      for (const h of hits) {
        let o = h.object, partKey = null;
        while (o && o !== this.currentGroup) {
          if (o.userData && o.userData.key) { partKey = o.userData.key; break; }
          o = o.parent;
        }
        if (partKey) { const organ = PART_TO_ORGAN[partKey] || 'whole'; if (this.onOrganClick) this.onOrganClick(organ); break; }
      }
    });
  }

  _dispatchLoading(loading, index) {
    window.dispatchEvent(new CustomEvent('embryo3d:loading', { detail: { loading, index, info: STAGE_INFO[index] } }));
  }

  _ensureStage(index) {
    if (this.models.has(index)) return Promise.resolve(this.models.get(index));
    if (this.loads.has(index)) return this.loads.get(index);
    this._dispatchLoading(true, index);
    const p = buildStage(index).then((group) => {
      group.visible = false;
      group.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = true; o.receiveShadow = false;
        if (o.material) {
          o.material.side = THREE.DoubleSide;
          o.material.transparent = true;
          o.userData._baseOpacity = o.userData.baseOpacity ?? o.material.opacity ?? 1;
          o.userData._baseEmissive = o.material.emissive ? o.material.emissive.getHex() : 0;
          o.userData._baseEmissiveIntensity = o.material.emissiveIntensity ?? 0;
        }
      });
      this.root.add(group);
      this.models.set(index, group);
      return group;
    }).finally(() => {
      this.loads.delete(index);
      if (this.targetIndex === index || this.currentIndex === index) this._dispatchLoading(false, index);
    });
    this.loads.set(index, p);
    return p;
  }

  _applyWeek(week, force = false) {
    this.week = clamp(Number(week) || 0, 0, 40);
    const idx = stageIndexForWeek(this.week);
    if (!force && idx === this.targetIndex && this.currentGroup) return;
    this.targetIndex = idx;
    if (this.models.has(idx)) { this._switchTo(idx); return; }
    this._ensureStage(idx).then(() => {
      if (this.targetIndex === idx) this._switchTo(idx);
    }).catch((e) => { console.error('Stage load failed', e); this._dispatchLoading(false, idx); });
  }

  _switchTo(idx) {
    const next = this.models.get(idx);
    if (!next) return;
    if (this.currentGroup === next) {
      next.visible = true;
      return;
    }
    const prev = this.currentGroup;
    // Hide every stale stage group, including one left over from an interrupted fade.
    for (const [, group] of this.models) {
      if (group !== next && group !== prev) group.visible = false;
    }
    next.visible = true;
    next.scale.setScalar(0.965);
    this.fade = { prev, next, t: 0, dur: prev ? 0.42 : 0.4 };
    this.currentIndex = idx;
    this.currentGroup = next;
    this.parts = next.userData?.parts || {};
    this._setGroupAlpha(prev, 1);
    this._setGroupAlpha(next, 0);
    this._applyPartHighlights();
  }

  _setGroupAlpha(group, alpha) {
    if (!group) return;
    group.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      const base = o.userData._baseOpacity ?? 1;
      o.material.transparent = true;
      o.material.opacity = base * alpha;
    });
  }

  _bodyOpaqueForXray(xray) {
    if (!this.currentGroup) return;
    const g = this.currentGroup;
    const bodyPart = g.userData?.parts?.body;
    if (bodyPart) {
      bodyPart.traverse((o) => {
        if (!o.isMesh || !o.material) return;
        const base = o.userData._baseOpacity ?? 1;
        o.material.transparent = true;
        o.material.opacity = base * (xray ? 0.34 : 1) * (this._currentAlpha ?? 1);
        o.material.depthWrite = !xray;
      });
    }
    const skeletonPart = g.userData?.parts?.skeleton;
    if (skeletonPart) {
      skeletonPart.traverse((o) => {
        if (!o.isMesh || !o.material) return;
        const base = o.userData._baseOpacity ?? 1;
        o.material.transparent = true;
        o.material.opacity = base * (xray ? 0.34 : 1) * (this._currentAlpha ?? 1);
      });
    }
  }

  _currentAlpha = 1;

  _applyPartHighlights() {
    if (!this.currentGroup) return;
    const active = new Map();
    for (const [organ, h] of Object.entries(this.highlights || {})) {
      if (!h) continue;
      const actionable = ['increased', 'decreased', 'mixed'].includes(h.direction);
      const isSelected = organ === this.selectedOrgan;
      if (!actionable && !isSelected && h.direction !== 'none') continue;
      const parts = ORGAN_TO_PARTS[organ] || [];
      for (const p of parts) {
        const prev = active.get(p);
        const priority = isSelected ? 2 : 1;
        if (!prev || priority > prev.priority) active.set(p, { ...h, organ, priority });
      }
    }
    this.activePartHighlights = active;
    // Surface view is the default. Internal primordia/organs are shown only when the user turns on x-ray.
    this.xray = this.xrayRequested;
    const g = this.currentGroup;
    const highlighted = [];
    g.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      const key = o.userData.key;
      const h = key ? active.get(key) : null;
      if (h) {
        if (o.material.emissive) {
          const col = h.direction === 'none' ? SIGNAL_COLORS.none : (SIGNAL_COLORS[h.direction] || SIGNAL_COLORS.insufficient);
          o.material.emissive.setHex(col);
          o.material.emissiveIntensity = h.priority === 2 ? 0.46 : 0.34;
        }
        highlighted.push({ mesh: o, priority: h.priority });
      } else if (o.material.emissive) {
        o.material.emissive.setHex(o.userData._baseEmissive ?? 0);
        o.material.emissiveIntensity = o.userData._baseEmissiveIntensity ?? 0;
      }
    });
    this.activeHighlightMeshes = highlighted;
    this._currentAlpha = 1;
    this._bodyOpaqueForXray(this.xray);
  }

  setWeek(week) { this._applyWeek(week, false); }

  setHighlights(highlights, selectedOrgan = null) {
    this.highlights = highlights || {};
    this.selectedOrgan = selectedOrgan || null;
    this._applyPartHighlights();
  }

  setExposure(active, intensity = 0, direction = 'none') {
    const nextActive = !!active;
    const nextIntensity = clamp(Number(intensity) || 0, 0, 100);
    const nextDirection = direction || 'none';
    const changed = nextActive !== this.exposureActive
      || Math.abs(nextIntensity - this.exposureIntensity) > 0.5
      || nextDirection !== this.exposureDirection;
    this.exposureActive = nextActive;
    this.exposureIntensity = nextIntensity;
    this.exposureDirection = nextDirection;
    if (changed && nextActive) this.triggerExposurePulse(1);
  }

  triggerExposurePulse(amount = 1) { this.exposureBurst = Math.max(this.exposureBurst, clamp(Number(amount) || 1, 0, 1)); }

  playAdministration() {
    if (!this.adminGroup) return;
    this.adminAnim = { t: 0, dur: 2.0 };
    this.adminActive = true;
    this.adminGroup.visible = true;
    this.adminTrail.visible = true;
    this.adminPulseRing.visible = true;
    this.exposureBurst = Math.max(this.exposureBurst, 0.75);
  }

  setXray(on) {
    this.xrayRequested = !!on;
    this._applyPartHighlights();
  }

  _updateCallouts() {
    if (!this.onCallouts) return;
    if (!this.currentGroup || !this.highlights) { this.onCallouts([]); return; }
    const rect = this.canvas.getBoundingClientRect();
    const items = [];
    const order = { mixed: 4, increased: 3, decreased: 2, none: 1, no_significant_association: 0, insufficient: 0 };
    for (const [organ, h] of Object.entries(this.highlights)) {
      if (!h) continue;
      const selected = organ === this.selectedOrgan;
      if (!selected && !['increased', 'decreased', 'mixed'].includes(h.direction)) continue;
      const partKey = ORGAN_PRIMARY_PART[organ];
      const part = partKey ? this.parts?.[partKey] : null;
      if (!part) continue;
      const center = part.userData?.center ? part.userData.center.clone() : new THREE.Vector3(0, 0, 0);
      const world = center.applyMatrix4(this.currentGroup.matrixWorld);
      const ndc = world.clone().project(this.camera);
      if (ndc.z < -1 || ndc.z > 1) continue;
      const x = clamp((ndc.x * 0.5 + 0.5) * rect.width, 62, rect.width - 62);
      const y = clamp((-ndc.y * 0.5 + 0.5) * rect.height, 56, rect.height - 190);
      const direction = selected && h.direction === 'no_significant_association' ? 'none' : h.direction;
      const dirText = { increased: '风险升高', decreased: '风险降低', mixed: '结果不一致', none: '仅定位' }[direction] || '';
      const baseLabel = h.label || organLabelAtWeek(organ, this.week);
      const label = `${baseLabel}${dirText && !h.label ? ' · ' + dirText : ''}`;
      items.push({ organ, label, direction, x, y, priority: selected ? 10 : (order[h.direction] || 0) });
    }
    items.sort((a, b) => b.priority - a.priority);
    const placed = [];
    for (const it of items) {
      if (placed.length >= 4) break;
      let y = it.y;
      for (const p of placed) if (Math.abs(p.x - it.x) < 110 && Math.abs(p.y - y) < 32) y = p.y + 32;
      placed.push({ ...it, y: clamp(y, 56, rect.height - 190) });
    }
    this.onCallouts(placed);
  }

  setAutoRotate(on) { this.autoRotate = !!on; if (this.controls) this.controls.autoRotate = !!on; }
  resetView() { if (this.controls) { this.controls.reset(); this.controls.autoRotate = this.autoRotate; } }

  resize() {
    if (!this.renderer || !this.canvas.parentElement) return;
    const rect = this.canvas.parentElement.getBoundingClientRect();
    const w = Math.max(1, rect.width), h = Math.max(1, rect.height);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    const aspect = w / h;
    let cx = 3.3, cyOffset = 0.6, cz = 6.6, topPad = 46;
    if (aspect < 0.85) { cx = 4.5; cyOffset = 0.75; cz = 9.4; topPad = 64; }
    else if (aspect < 1.25) { cx = 3.7; cyOffset = 0.65; cz = 7.4; topPad = 52; }
    const timelinePanel = this.canvas.parentElement.querySelector('.timeline-panel');
    const timelineHeight = timelinePanel ? timelinePanel.getBoundingClientRect().height : 150;
    const visibleHeight = Math.max(h * 0.38, h - timelineHeight - topPad);
    const visibleCenterY = topPad + visibleHeight / 2;
    const shiftPixels = Math.max(0, h / 2 - visibleCenterY);
    const distance = Math.hypot(cx, cz);
    const worldHeight = 2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * distance;
    const targetY = 0.1 - (shiftPixels / h) * worldHeight;
    this.camera.position.set(cx, targetY + cyOffset, cz);
    this.controls.target.set(0, targetY, 0);
    this.controls.update();
    this.camera.updateProjectionMatrix();
    this.controls.saveState();
  }

  _loop() {
    const clock = new THREE.Clock();
    const tick = () => {
      this.raf = requestAnimationFrame(tick);
      const dt = Math.min(0.05, clock.getDelta());
      this.time += dt;
      this.controls.update();
      // Crossfade between stages
      if (this.fade) {
        this.fade.t += dt / this.fade.dur;
        const t = clamp(this.fade.t, 0, 1);
        const ease = t * t * (3 - 2 * t);
        this._setGroupAlpha(this.fade.prev, 1 - ease);
        this._currentAlpha = ease;
        this._setGroupAlpha(this.fade.next, ease);
        this.fade.next.scale.setScalar(0.965 + 0.035 * ease);
        this._bodyOpaqueForXray(this.xray);
        if (t >= 1) {
          if (this.fade.prev) this.fade.prev.visible = false;
          this._setGroupAlpha(this.fade.next, 1);
          this._currentAlpha = 1;
          this._bodyOpaqueForXray(this.xray);
          this.fade = null;
        }
      }
      if (this.currentGroup) {
        this.root.rotation.y = Math.sin(this.time * 0.28) * 0.018;
        const exposureK = this.exposureIntensity / 100;
        const burst = Math.max(0, this.exposureBurst);
        this.exposureBurst = Math.max(0, this.exposureBurst - dt / 1.15);
        const signalColor = SIGNAL_COLORS[this.exposureDirection] || 0x7dd3c7;
        this.exposureRing.material.color.setHex(signalColor);
        this.exposureHalo.material.color.setHex(signalColor);
        this.exposureParticleMaterial.color.setHex(signalColor);
        const heart = this.parts?.heart;
        if (heart) {
          const beatHz = clamp(1.55 - this.week * 0.01, 1.0, 1.6);
          const beat = Math.pow(Math.max(0, Math.sin((this.time * beatHz) * Math.PI * 2)), 6);
          heart.scale.setScalar(1 + beat * 0.03);
        }
        const pulseRate = 2.4 + (this.exposureActive ? this.exposureIntensity / 100 * 2.2 : 0);
        const pulse = 0.5 + 0.5 * Math.sin(this.time * pulseRate);
        for (const { mesh, priority } of this.activeHighlightMeshes) {
          if (mesh.material.emissive) mesh.material.emissiveIntensity = (priority === 2 ? 0.40 : 0.28) + pulse * 0.14 + burst * 0.22;
        }
        if (this.exposureParticles) {
          this.exposureParticles.visible = this.exposureActive;
          this.exposureParticleMaterial.opacity = this.exposureActive ? clamp(0.22 + exposureK * 0.58 + burst * 0.2, 0, 0.95) : 0;
          if (this.exposureActive) {
            for (const mesh of this.exposureParticles.children) {
              const d = mesh.userData;
              const u = (this.time * (0.15 + exposureK * 0.25) + d.phase / (Math.PI * 2)) % 1;
              const angle = d.phase + this.time * (0.24 + exposureK * 0.55);
              const radius = 2.12 - u * (1.05 + exposureK * 0.35) + d.lane * 0.08;
              const lift = 0.65 + d.lift * 0.5;
              mesh.position.set(
                Math.cos(angle) * radius,
                -0.95 + u * lift + Math.sin(d.phase * 2 + this.time * 0.5) * 0.08,
                Math.sin(angle) * radius,
              );
              const size = Math.sin(Math.PI * u);
              mesh.scale.setScalar(Math.max(0.18, (0.48 + exposureK * 0.82) * (0.55 + size * 0.85) * (1 + burst * 0.55)));
            }
          }
        }
      }
      // Exposure window ring: shows when current week lies inside the administration window.
      if (this.exposureRing) {
        if (this.exposureActive) {
          const k = this.exposureIntensity / 100;
          const p = 0.5 + 0.5 * Math.sin(this.time * (2.0 + k * 2.0));
          const burst = Math.max(0, this.exposureBurst);
          this.exposureRing.visible = true;
          this.exposureRing.material.opacity = 0.10 + 0.30 * k + 0.05 * p + burst * 0.24;
          this.exposureRing.scale.setScalar(1 + 0.012 * p * (0.5 + k) + burst * 0.08);
          this.exposureHalo.visible = true;
          this.exposureHalo.rotation.z += dt * (0.22 + k * 0.9);
          this.exposureHalo.material.opacity = 0.07 + 0.25 * k + 0.06 * p + burst * 0.24;
          this.exposureHalo.scale.setScalar(1 + 0.022 * p * (0.5 + k) + burst * 0.16);
        } else {
          this.exposureRing.visible = false;
          this.exposureHalo.visible = false;
          if (this.exposureParticles) this.exposureParticles.visible = false;
        }
      }
      if (this.adminAnim) {
        const a = this.adminAnim;
        a.t += dt;
        const t = clamp(a.t / a.dur, 0, 1);
        const signalColor = SIGNAL_COLORS[this.exposureDirection] || 0x7dd3c7;
        this.adminGlowMat.color.setHex(signalColor);
        this.adminTrailMat.color.setHex(signalColor);
        this.adminPulseRing.material.color.setHex(signalColor);
        this.adminBandMat.emissive.setHex(signalColor);
        const approach = smooth(0, 0.3, t);
        const inject = smooth(0.3, 0.62, t);
        const retreat = smooth(0.78, 1, t);
        this.adminGroup.position.set(
          -2.85 + approach * 2.0 - retreat * 2.3,
          1.0 - approach * 0.8 - inject * 0.08 + retreat * 0.55,
          1.05 - approach * 0.55,
        );
        this.adminGroup.rotation.set(
          0.12 * Math.sin(this.time * 2.1),
          0.25 * (1 - approach),
          -0.18 + 0.15 * approach,
        );
        this.adminGroup.scale.setScalar(0.78 + 0.22 * approach + 0.08 * Math.sin(Math.PI * inject));
        this.adminGlowMat.opacity = clamp(0.12 + 0.22 * Math.sin(Math.PI * t) + 0.18 * inject, 0, 0.85);
        const trailT = clamp((t - 0.32) / 0.32, 0, 1);
        this.adminTrailMat.opacity = (t > 0.28 && t < 0.9) ? Math.sin(Math.PI * clamp((t - 0.28) / 0.58, 0, 1)) * 0.78 : 0;
        if (t > 0.28 && t < 0.9) {
          for (let i = 0; i < this.adminTrail.children.length; i++) {
            const mesh = this.adminTrail.children[i];
            const u = clamp(trailT * 1.18 - i * 0.075, 0, 1);
            const sx = -0.55, sy = 0.2 + Math.sin(i * 1.7) * 0.08, sz = 0.55;
            const ex = 0.08 + Math.cos(i * 1.3) * 0.18, ey = 0.08 + Math.sin(i * 1.1) * 0.12, ez = 0.1 + Math.sin(i * 1.7) * 0.14;
            mesh.position.set(sx + (ex - sx) * u, sy + (ey - sy) * u + Math.sin(Math.PI * u) * 0.08, sz + (ez - sz) * u);
            mesh.scale.setScalar(0.45 + u * 0.85);
          }
        }
        const ringT = clamp((t - 0.42) / 0.5, 0, 1);
        this.adminPulseRing.scale.setScalar(0.35 + ringT * 1.4);
        this.adminPulseRing.material.opacity = ringT > 0 ? (1 - ringT) * 0.55 : 0;
        if (t >= 1) {
          this.adminAnim = null;
          this.adminActive = false;
          this.adminGroup.visible = false;
          this.adminTrail.visible = false;
          this.adminPulseRing.visible = false;
        }
      }
      this.calloutTimer += dt;
      if (this.calloutTimer >= 0.08) { this.calloutTimer = 0; this._updateCallouts(); }
      this.renderer.render(this.scene, this.camera);
    };
    tick();
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.resizeObserver?.disconnect();
    this.renderer?.dispose();
  }
}
