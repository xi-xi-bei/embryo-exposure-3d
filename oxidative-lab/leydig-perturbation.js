import * as THREE from 'three';
import { OrbitControls } from './vendor/OrbitControls.js';
import { LEYDIG_SCREEN_DATA } from './leydig-perturbation-data.js';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const smooth = (value) => value * value * (3 - 2 * value);

const COLORS = {
  up: 0xf6a142,
  down: 0x55cbe0,
  overlap: 0xe65d87,
  seed: 0x80968e,
  membrane: 0x2b9d8e,
  nucleus: 0x2fc1b3,
  nucleusInner: 0x8df4e6,
  amber: 0xd98a3c,
};

const state = {
  taskId: LEYDIG_SCREEN_DATA.tasks[0].id,
  showSeed: true,
  elapsed: 0,
  burstStart: 0,
};

function prettyLabel(task) {
  if (task.label.startsWith('Mute ')) return `${task.label.slice(5)} 敲低`;
  return task.label;
}

function taskScope(task) {
  if (task.mode === 'fetal_rank_only') {
    const info = task.fetal_rank_only || {};
    const vocabulary = String(info.vocabulary_dataset || '').toUpperCase();
    return {
      tag: 'FetalLeydig 自定义 baseline · rank-only',
      title: `FetalLeydig · ${prettyLabel(task)}`,
      text: '研究一 E-MTAB-10551 的 2,408 个 FetalLeydig 细胞构造的自定义 baseline。没有 FetalLeydig 专用 ExpressionDecoder，因此只保留 +GENE/-GENE 排序。',
      contextLabel: `${vocabulary} 词表 · FetalLeydig baseline`,
      contextNote: '自定义 baseline 是域外探索；结果不能转成连续 LFC，也不是 FetalLeydig 实测。',
      sub: `${vocabulary} 词表 · rank-only · 无 ExpressionDecoder`,
      scope: '域外探索 · FetalLeydig rank-only',
    };
  }
  if (task.kind === 'drug') {
    return {
      tag: '人源细胞系药物虚拟扰动',
      title: `Tahoe · ${prettyLabel(task)}`,
      text: '使用 ChEMBL 核验的 canonical SMILES。0.5 µM 只是 CellGemma 输入条件，不是人体或临床剂量。',
      contextLabel: 'Tahoe · 人源细胞系',
      contextNote: '当前结果来自人源细胞系药物扰动，不是 Leydig 细胞。',
      sub: '0.5 µM 模型输入条件 · 不是人体或临床剂量',
      scope: '人源细胞系虚拟扰动 · Tahoe',
    };
  }
  return {
    tag: '人源细胞系 CRISPR 虚拟扰动',
    title: `K562 · ${prettyLabel(task)}`,
    text: 'K562 是白血病细胞系，不是 Leydig 细胞。这里仅用于观察候选基因敲低后的 RNA 排序。',
    contextLabel: 'K562 · 人源细胞系',
    contextNote: '当前结果来自 K562 CRISPR 敲低语境，不能外推为 Leydig 睾酮功能。',
    sub: 'K562 CRISPR 敲低语境 · 不是 Leydig 细胞',
    scope: '人源细胞系虚拟扰动 · K562',
  };
}

function currentTask() {
  return LEYDIG_SCREEN_DATA.tasks.find((task) => task.id === state.taskId) || LEYDIG_SCREEN_DATA.tasks[0];
}

function overlapSetFor(task) {
  return new Set([...(task.mimic_genes || []), ...(task.rescue_genes || [])].map((gene) => gene.toUpperCase()));
}

function wangAnchorHits(task) {
  const anchors = task.full_matrix?.wang_anchors || [];
  return anchors.map((item) => ({
    ...item,
    hit: item.present_in_matrix
      && item.predicted_lfc !== ""
      && Math.abs(Number(item.predicted_lfc)) >= 0.05,
  }));
}

/* ---------- 3D scene ---------- */

const canvas = $('#lpCanvas');
const wrap = $('#lpCanvasWrap');
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
  preserveDrawingBuffer: true,
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x061713, 0.058);

const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
camera.position.set(0.2, 0.25, 8.4);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.autoRotate = true;
controls.autoRotateSpeed = 0.42;
controls.minDistance = 5.2;
controls.maxDistance = 12.5;
controls.target.set(0, 0, 0);
controls.update();

scene.add(new THREE.HemisphereLight(0xa7f4e6, 0x03100d, 2.6));
const keyLight = new THREE.DirectionalLight(0x7fe2d2, 3.1);
keyLight.position.set(-4, 5, 5);
scene.add(keyLight);
const warmLight = new THREE.PointLight(0xf0a04d, 16, 13, 2);
warmLight.position.set(2.8, -1.2, 2.4);
scene.add(warmLight);
const coolLight = new THREE.PointLight(0x4fc8dc, 12, 12, 2);
coolLight.position.set(-2.6, 1.4, -2.2);
scene.add(coolLight);

const cellRoot = new THREE.Group();
scene.add(cellRoot);

const membraneMaterial = new THREE.MeshPhysicalMaterial({
  color: COLORS.membrane,
  transparent: true,
  opacity: 0.11,
  roughness: 0.28,
  metalness: 0.04,
  side: THREE.DoubleSide,
  depthWrite: false,
});
const membrane = new THREE.Mesh(new THREE.SphereGeometry(2.86, 56, 36), membraneMaterial);
cellRoot.add(membrane);

function makeSurfacePoints(radius, count, color, size, opacity) {
  const positions = new Float32Array(count * 3);
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < count; i++) {
    const y = 1 - (2 * (i + 0.5)) / count;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const a = i * golden;
    positions[i * 3] = Math.cos(a) * r * radius;
    positions[i * 3 + 1] = y * radius;
    positions[i * 3 + 2] = Math.sin(a) * r * radius;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  return new THREE.Points(
    geometry,
    new THREE.PointsMaterial({
      color,
      size,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
}
cellRoot.add(makeSurfacePoints(2.9, 760, 0x70d5c6, 0.024, 0.32));
cellRoot.add(makeSurfacePoints(2.45, 320, 0xf0a04d, 0.018, 0.21));

const nucleusGroup = new THREE.Group();
cellRoot.add(nucleusGroup);
const nucleus = new THREE.Mesh(
  new THREE.SphereGeometry(0.92, 42, 28),
  new THREE.MeshStandardMaterial({
    color: COLORS.nucleus,
    emissive: 0x0d6259,
    emissiveIntensity: 0.95,
    roughness: 0.26,
    metalness: 0.08,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  }),
);
nucleusGroup.add(nucleus);
const nucleusInner = new THREE.Mesh(
  new THREE.SphereGeometry(0.32, 30, 20),
  new THREE.MeshBasicMaterial({
    color: COLORS.nucleusInner,
    transparent: true,
    opacity: 0.16,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }),
);
nucleusGroup.add(nucleusInner);
const nucleusHalo = new THREE.Mesh(
  new THREE.SphereGeometry(1.24, 30, 20),
  new THREE.MeshBasicMaterial({
    color: 0x4dc7b7,
    transparent: true,
    opacity: 0.055,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }),
);
nucleusGroup.add(nucleusHalo);

const dnaGroup = new THREE.Group();
nucleusGroup.add(dnaGroup);

function helixCurve(phase) {
  const points = [];
  const turns = 2.7;
  for (let index = 0; index <= 72; index++) {
    const t = index / 72;
    const y = -0.68 + t * 1.36;
    const angle = t * Math.PI * 2 * turns + phase;
    points.push(new THREE.Vector3(Math.cos(angle) * 0.27, y, Math.sin(angle) * 0.27));
  }
  return new THREE.CatmullRomCurve3(points);
}

const dnaStrandA = new THREE.Mesh(
  new THREE.TubeGeometry(helixCurve(0), 96, 0.026, 7, false),
  new THREE.MeshStandardMaterial({
    color: 0x55d9c9,
    emissive: 0x0c6b61,
    emissiveIntensity: 0.85,
    roughness: 0.28,
    metalness: 0.08,
  }),
);
const dnaStrandB = new THREE.Mesh(
  new THREE.TubeGeometry(helixCurve(Math.PI), 96, 0.026, 7, false),
  new THREE.MeshStandardMaterial({
    color: 0xf0a04d,
    emissive: 0x7b3c0b,
    emissiveIntensity: 0.72,
    roughness: 0.3,
    metalness: 0.06,
  }),
);
dnaGroup.add(dnaStrandA, dnaStrandB);

const rungPositions = [];
for (let index = 0; index <= 44; index += 2) {
  const t = index / 44;
  const y = -0.68 + t * 1.36;
  const angle = t * Math.PI * 2 * 2.7;
  rungPositions.push(
    new THREE.Vector3(Math.cos(angle) * 0.27, y, Math.sin(angle) * 0.27),
    new THREE.Vector3(-Math.cos(angle) * 0.27, y, -Math.sin(angle) * 0.27),
  );
}
const dnaRungs = new THREE.LineSegments(
  new THREE.BufferGeometry().setFromPoints(rungPositions),
  new THREE.LineBasicMaterial({ color: 0xb8f3ea, transparent: true, opacity: 0.48 }),
);
dnaGroup.add(dnaRungs);

const transcriptionPulse = new THREE.Mesh(
  new THREE.TorusGeometry(0.33, 0.024, 10, 44),
  new THREE.MeshBasicMaterial({
    color: 0xd7fff7,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }),
);
transcriptionPulse.rotation.x = Math.PI / 2;
transcriptionPulse.visible = false;
nucleusGroup.add(transcriptionPulse);

const mitochondriaGroup = new THREE.Group();
cellRoot.add(mitochondriaGroup);
const mitoMaterialA = new THREE.MeshStandardMaterial({
  color: 0xdc8a3f,
  emissive: 0x6b3510,
  emissiveIntensity: 0.55,
  roughness: 0.46,
  transparent: true,
  opacity: 0.58,
});
const mitoMaterialB = new THREE.MeshStandardMaterial({
  color: 0x3cc2b0,
  emissive: 0x0e5b51,
  emissiveIntensity: 0.42,
  roughness: 0.46,
  transparent: true,
  opacity: 0.5,
});
for (let i = 0; i < 12; i++) {
  const angle = (i / 12) * Math.PI * 2 + (i % 3) * 0.4;
  const radius = 1.42 + (i % 4) * 0.19;
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.085, 14, 10),
    i % 2 === 0 ? mitoMaterialA : mitoMaterialB,
  );
  mesh.scale.set(0.72, 1.65 + (i % 3) * 0.28, 0.72);
  mesh.position.set(
    Math.cos(angle) * radius,
    Math.sin(angle * 1.7) * 0.78 + (i % 5 - 2) * 0.22,
    Math.sin(angle) * radius * 0.72,
  );
  mesh.rotation.set(angle * 1.4, angle * 0.6, angle * 1.8);
  mesh.userData.phase = i * 0.7;
  mitochondriaGroup.add(mesh);
}

const orbitMaterial = new THREE.LineBasicMaterial({ color: 0x55b7a8, transparent: true, opacity: 0.13 });
for (const [radius, tiltX, tiltY] of [[2.32, 0.3, 0.1], [3.16, -0.28, 0.42]]) {
  const points = [];
  for (let i = 0; i <= 140; i++) {
    const a = (i / 140) * Math.PI * 2;
    points.push(new THREE.Vector3(Math.cos(a) * radius, 0, Math.sin(a) * radius));
  }
  const orbit = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(points),
    orbitMaterial,
  );
  orbit.rotation.x = tiltX;
  orbit.rotation.y = tiltY;
  cellRoot.add(orbit);
}

const geneRoot = new THREE.Group();
cellRoot.add(geneRoot);
const seedRoot = new THREE.Group();
cellRoot.add(seedRoot);

function disposeGroup(group) {
  const disposeNode = (child) => {
    if (child.children?.length) child.children.slice().forEach(disposeNode);
    if (child.material) {
      const materials = Array.isArray(child.material) ? child.material : [child.material];
      materials.forEach((material) => {
        if (material.map) material.map.dispose();
        material.dispose();
      });
    }
    if (child.geometry) child.geometry.dispose();
  };
  group.children.slice().forEach((child) => {
    disposeNode(child);
    group.remove(child);
  });
}

function makeLabelSprite(text, colorCss) {
  const labelCanvas = document.createElement('canvas');
  labelCanvas.width = 256;
  labelCanvas.height = 72;
  const ctx = labelCanvas.getContext('2d');
  ctx.clearRect(0, 0, labelCanvas.width, labelCanvas.height);
  ctx.fillStyle = 'rgba(5, 22, 18, 0.78)';
  roundRect(ctx, 6, 12, 244, 48, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 2;
  roundRect(ctx, 6, 12, 244, 48, 14);
  ctx.stroke();
  ctx.font = '700 27px Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = colorCss;
  ctx.fillText(text, 128, 37);
  const texture = new THREE.CanvasTexture(labelCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(0.92, 0.26, 1);
  return sprite;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function fibonacciPoint(index, count, radius) {
  const y = 1 - (2 * (index + 0.5)) / count;
  const r = Math.sqrt(Math.max(0, 1 - y * y));
  const angle = index * Math.PI * (3 - Math.sqrt(5));
  return new THREE.Vector3(Math.cos(angle) * r * radius, y * radius * 0.82, Math.sin(angle) * r * radius * 0.78);
}

function makeMRNAGeometry(index) {
  const points = [];
  for (let step = 0; step <= 5; step++) {
    const t = step / 5;
    points.push(
      new THREE.Vector3(
        -0.22 + t * 0.44,
        Math.sin(t * Math.PI * 2.4 + index * 0.37) * 0.027,
        Math.cos(t * Math.PI * 1.8 + index * 0.23) * 0.018,
      ),
    );
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 15, 0.018, 5, false);
}

function buildGeneNodes(task) {
  disposeGroup(geneRoot);
  const overlapGenes = overlapSetFor(task);
  const up = (task.up || []).slice(0, 18);
  const down = (task.down || []).slice(0, 18);
  const entries = [
    ...up.map((gene, index) => ({ gene, direction: 'up', rank: index + 1 })),
    ...down.map((gene, index) => ({ gene, direction: 'down', rank: index + 1 })),
  ];
  const count = entries.length;

  entries.forEach((entry, index) => {
    const gene = entry.gene.toUpperCase();
    const overlap = overlapGenes.has(gene);
    const color = overlap ? COLORS.overlap : (entry.direction === 'up' ? COLORS.up : COLORS.down);
    const radius = 1.62 + (index % 5) * 0.18;
    const target = fibonacciPoint(index, count, radius);
    const startAngle = index * 2.17;
    const start = new THREE.Vector3(
      Math.cos(startAngle) * 0.17,
      -0.54 + (index % 7) * 0.18,
      Math.sin(startAngle) * 0.15,
    );
    const strandGroup = new THREE.Group();
    strandGroup.position.copy(start);
    strandGroup.userData = {
      start,
      target,
      delay: index * 0.044,
      travel: 1.35,
      phase: index * 0.41,
      baseRotY: index * 0.83,
      direction: entry.direction,
      gene,
    };

    const strand = new THREE.Mesh(
      makeMRNAGeometry(index),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: overlap ? 1 : 0.9,
      }),
    );
    strandGroup.add(strand);

    const tip = new THREE.Mesh(
      new THREE.SphereGeometry(overlap ? 0.065 : 0.045, 14, 10),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.96,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    tip.position.x = 0.2;
    strandGroup.add(tip);

    if (entry.rank <= 5) {
      const css = overlap ? '#ff92b2' : (entry.direction === 'up' ? '#ffc47f' : '#8fe8f4');
      const label = makeLabelSprite(gene, css);
      label.position.set(0.02, 0.17, 0);
      label.scale.set(0.84, 0.24, 1);
      label.userData.labelFor = gene;
      strandGroup.add(label);
    }
    geneRoot.add(strandGroup);
  });
}

function buildSeedNodes(task) {
  disposeGroup(seedRoot);
  const overlapGenes = overlapSetFor(task);
  const genes = LEYDIG_SCREEN_DATA.mouse_dehp_seed.genes;
  genes.forEach((item, index) => {
    const gene = item.gene;
    const overlap = overlapGenes.has(gene);
    const position = fibonacciPoint(index, genes.length, 3.4);
    const node = new THREE.Mesh(
      new THREE.SphereGeometry(overlap ? 0.07 : 0.032, 12, 8),
      new THREE.MeshBasicMaterial({
        color: overlap ? COLORS.overlap : COLORS.seed,
        transparent: true,
        opacity: overlap ? 1 : 0.7,
      }),
    );
    node.position.copy(position);
    node.userData.phase = index * 0.37;
    seedRoot.add(node);

    if (overlap) {
      const label = makeLabelSprite(gene, '#ff9fba');
      label.position.copy(position).add(new THREE.Vector3(0, 0.23, 0));
      label.scale.set(0.8, 0.22, 1);
      seedRoot.add(label);
    }
  });
  seedRoot.visible = state.showSeed && task.mode !== 'fetal_rank_only';
}

function resetView() {
  camera.position.set(0.2, 0.25, 8.4);
  controls.target.set(0, 0, 0);
  controls.update();
}

/* ---------- DOM rendering ---------- */

function geneChip(gene, direction, overlapGenes) {
  const span = document.createElement('span');
  const overlap = overlapGenes.has(gene.toUpperCase());
  span.className = `lp-gene-chip ${direction}${overlap ? ' overlap' : ''}`;
  span.textContent = `${direction === 'up' ? '+' : '-'}${gene}${overlap ? ' · 重叠' : ''}`;
  return span;
}

function renderGeneList(target, genes, direction, overlapGenes) {
  target.textContent = '';
  genes.slice(0, 10).forEach((gene) => target.appendChild(geneChip(gene, direction, overlapGenes)));
}

function renderTask() {
  const task = currentTask();
  const scope = taskScope(task);
  const overlapGenes = overlapSetFor(task);
  const mimic = (task.mimic_genes || []).length;
  const rescue = (task.rescue_genes || []).length;
  const totalOverlap = mimic + rescue;
  const isCustom = task.mode === 'fetal_rank_only';

  $$('.lp-task-grid button').forEach((button) => {
    button.classList.toggle('active', button.dataset.task === task.id);
  });
  $$('#taskTable tr, #customTable tr').forEach((row) => {
    row.classList.toggle('active', row.dataset.task === task.id);
  });

  $('#stageScope').textContent = scope.scope;
  $('#stageLabel').textContent = prettyLabel(task);
  $('#stageSub').textContent = scope.sub;
  $('#stageBadge').textContent = `${(task.up || []).length} 上调 · ${(task.down || []).length} 下调`;
  $('#contextLabel').textContent = scope.contextLabel;
  $('#contextNote').textContent = scope.contextNote;
  $('#scopeTag').textContent = scope.tag;
  $('#scopeTitle').textContent = scope.title;
  $('#scopeText').textContent = scope.text;
  const seedButton = $('#btnSeed');
  if (isCustom) {
    seedButton.disabled = true;
    seedButton.classList.remove('active');
    seedButton.setAttribute('aria-pressed', 'false');
    $('#seedLegend').classList.add('off');
  } else {
    seedButton.disabled = false;
    seedButton.classList.toggle('active', state.showSeed);
    seedButton.setAttribute('aria-pressed', String(state.showSeed));
    $('#seedLegend').classList.toggle('off', !state.showSeed);
  }

  renderGeneList($('#upList'), task.up || [], 'up', overlapGenes);
  renderGeneList($('#downList'), task.down || [], 'down', overlapGenes);
  $('#overlapGrid').classList.toggle('lp-hidden', isCustom);
  $('#fullMatrixPanel').classList.toggle('lp-hidden', isCustom);
  $('#wangPanel').classList.toggle('lp-hidden', isCustom);
  $('#customRankPanel').classList.toggle('lp-hidden', !isCustom);

  const note = $('#stageNote');
  note.classList.remove('warn');
  if (isCustom) {
    const info = task.fetal_rank_only || {};
    $('#customCoverage').textContent =
      `${Number(info.n_cells || 0).toLocaleString()} cells · ` +
      `${Number(info.present_in_source || 0).toLocaleString()}/${Number(info.vocabulary_gene_count || 0).toLocaleString()} genes`;
    $('#customMeta').textContent =
      `词表 ${String(info.vocabulary_dataset || '').toUpperCase()} · 缺失置 0 ${info.missing_set_to_zero} · ` +
      `零全局偏移先验 · Decoder: OFF · 用时 ${info.elapsed_seconds}s`;
    const moduleLabels = {
      steroid: '类固醇',
      ecm: 'ECM',
      precursor: '前体',
      sertoli_negative: 'Sertoli 负向',
    };
    $('#customModules').innerHTML = (info.module_comparison || [])
      .map((row) => {
        const net = Number(row.rank_only_net_toplist_direction || 0);
        const agree = row.direction_agrees === true || row.direction_agrees === 'True';
        const study1Raw = row.study1_human_fetal_leydig_delta;
        const hasStudy1 = study1Raw !== '' && study1Raw != null && Number.isFinite(Number(study1Raw));
        const studyLabel = hasStudy1
          ? `研究一 ${Number(study1Raw).toFixed(4)}`
          : '无研究一 Icariin 对照';
        const directionLabel = hasStudy1
          ? (agree ? '方向一致' : (row.direction_agrees === '' || row.direction_agrees == null ? '无命中' : '不一致'))
          : '仅 rank-only';
        return `<div class="lp-custom-module">
          <span>${moduleLabels[row.module] || row.module}</span>
          <b>${studyLabel} · rank ${net >= 0 ? '+' : ''}${net}</b>
          <small>上调 ${row.rank_only_up_count} · 下调 ${row.rank_only_down_count} · ${directionLabel}</small>
        </div>`;
      })
      .join('');
    const anchor = $('#customAnchor');
    if (info.literature_anchor) {
      anchor.textContent =
        '文献提示（小鼠 Leydig）：淫羊藿苷被报道支持类固醇生成并降低 ROS；' +
        '当前 FetalLeydig 域外 rank-only 排序没有显示这一方向，不能当作人源实测或因果结论。';
      anchor.classList.remove('lp-hidden');
    } else {
      anchor.textContent = '';
      anchor.classList.add('lp-hidden');
    }
    const stageRoot = $('#stageSensitivity');
    const stageInfo = info.stage_sensitivity || info.icariin_stage_sensitivity || {};
    if ((stageInfo.stages || []).length) {
      const pooled = stageInfo.pooled || {};
      const featureLabel = stageInfo.feature_label || 'STAR';
      const moduleLabels = {
        ecm: 'ECM',
        heat_shock_ubiquitin: '热休克/泛素',
        oxidative_lipid: '氧化/脂质',
      };
      const featureLabelText = (direction, rank) => {
        if (direction === 'down') return `${featureLabel} 下调 #${rank}`;
        if (direction === 'up') return `${featureLabel} 上调 #${rank}`;
        return `${featureLabel} 未进入候选`;
      };
      stageRoot.classList.remove('lp-hidden');
      const pooledDirection = pooled.star_direction || pooled.target_direction;
      const pooledRank = pooled.star_rank ?? pooled.target_rank;
      const pooledCells = Number(pooled.n_cells || 0);
      $('#stageSensitivitySummary').textContent = pooledCells
        ? `合并 ${pooledCells.toLocaleString()} cells · ${pooled.n_up || 0} 上调 / ${pooled.n_down || 0} 下调`
        : `合并 ${pooled.n_up || 0} 上调 / ${pooled.n_down || 0} 下调 · ${featureLabelText(pooledDirection, pooledRank)}`;
      $('#stageSensitivityRows').innerHTML = stageInfo.stages
        .map((stage) => `<div class="lp-stage-sensitivity-row">
          <b>${stage.stage_label}</b>
          <span>${Number(stage.n_cells || 0).toLocaleString()} cells · ${stage.n_up} 上调 / ${stage.n_down} 下调</span>
          <strong>${featureLabelText(stage.star_direction || stage.target_direction, stage.star_rank ?? stage.target_rank)}</strong>
          <small>${
            stage.module_name
              ? `${moduleLabels[stage.module_name] || stage.module_name} ${stage.module_up_count} 上调 / ${stage.module_down_count} 下调`
              : (stage.pooled_down_overlap_count != null
                ? `与合并下调重合 ${stage.pooled_down_overlap_count}/45 · J ${Number(stage.pooled_down_jaccard || 0).toFixed(2)}`
                : '仅用于胎龄敏感性检查')
          }</small>
        </div>`)
        .join('');
      const pooledLabel = featureLabelText(pooledDirection, pooledRank);
      const generatedNote = stageInfo.all_stage_runs_missing_star
        ? `合并 baseline 为 ${pooledLabel}；三个胎龄层分别运行后 STAR 都没有进入 Top 45。说明之前的下调信号对胎龄合并和生成排序敏感，没有出现“随胎龄翻向”，不能当作稳定的 Icariin 效应。`
        : `合并 baseline 为 ${pooledLabel}；胎龄分层结果见上方，仅用于敏感性检查，仍需实验验证。`;
      $('#stageSensitivityNote').textContent = stageInfo.note || generatedNote;
    } else {
      stageRoot.classList.add('lp-hidden');
      $('#stageSensitivityRows').innerHTML = '';
      $('#stageSensitivityNote').textContent = '';
    }
    note.textContent =
      `自定义 FetalLeydig baseline 的 rank-only 输出：${(task.up || []).length} 上调 / ${(task.down || []).length} 下调。` +
      '没有调用 ExpressionDecoder，不生成连续 LFC；词表切换会改变输出。';
    note.classList.add('warn');
    $('#boundaryText').textContent =
      '这是研究一人源 FetalLeydig 自定义 baseline 的 out-of-domain rank-only 探索。' +
      '它可用于候选排序和模块对照，不能写成实测 RNA 变化、连续 LFC 或因果验证。';
    state.burstStart = state.elapsed;
    buildGeneNodes(task);
    buildSeedNodes(task);
    return;
  }

  $('#mimicCount').textContent = String(mimic);
  $('#rescueCount').textContent = String(rescue);
  const full = task.full_matrix || {};
  const spearman = full.spearman_rank_rank === "" || full.spearman_rank_rank == null
    ? null
    : Number(full.spearman_rank_rank);
  $('#spearmanTop').textContent = spearman == null ? '—' : spearman.toFixed(3);
  $('#spearmanNote').textContent = `${Number(full.common_genes || 0).toLocaleString()} 同源基因`;

  const programLabels = {
    oxidative_stress: '氧化应激',
    mitochondrial_mt_encoded: 'MT 编码呼吸链',
    mitochondrial_nuclear_oxphos: '核编码 OXPHOS',
    steroidogenesis: '类固醇合成',
  };
  const programs = full.programs || {};
  $('#programGrid').innerHTML = Object.entries(programLabels)
    .map(([key, label]) => {
      const item = programs[key];
      if (!item) return `<div class="lp-program-chip"><span>${label}</span><b>—</b></div>`;
      const nes = Number(item.nes);
      const p = Number(item.p_empirical);
      const cls = Number.isFinite(nes) && nes < 0 ? ' neg' : '';
      const nesText = Number.isFinite(nes) ? nes.toFixed(2) : '—';
      return `<div class="lp-program-chip${cls}"><span>${label}</span><b>NES ${nesText} · p=${p.toFixed(3)}</b></div>`;
    })
    .join('');

  const wangHits = wangAnchorHits(task);
  const wangHitCount = wangHits.filter((item) => item.hit).length;
  $('#wangHitCount').textContent = `${wangHitCount}/${wangHits.length}`;
  $('#wangAnchorList').innerHTML = wangHits
    .map((item) => {
      const cls = item.hit ? ' hit' : '';
      if (!item.present_in_matrix) {
        return `<span class="lp-wang-chip${cls}">${item.gene} 未入矩阵</span>`;
      }
      const lfc = Number(item.predicted_lfc).toFixed(3);
      const pct = Number(item.up_percentile).toFixed(0);
      return `<span class="lp-wang-chip${cls}">${item.gene} ${lfc} · ${pct}%</span>`;
    })
    .join('');

  const spearmanText = spearman == null ? '—' : spearman.toFixed(3);
  note.textContent =
    `Top 90 重叠 ${totalOverlap} 个；全矩阵 Spearman ${spearmanText}（${Number(full.common_genes || 0).toLocaleString()} 个同源基因）。` +
    '没有观察到全局复现；DNA 双螺旋和 mRNA 流向仅作排序示意。';
  if (Math.abs(spearman || 0) < 0.1) note.classList.add('warn');

  $('#boundaryText').textContent =
    `这是 ${task.dataset === 'tahoe' ? 'Tahoe' : 'K562'} 人源细胞系的预计算虚拟扰动。` +
    '它不能证明 DEHP、MEHP 或淫羊藿苷在人源 Leydig 中产生同样变化，也不能用于判断临床风险。';

  state.burstStart = state.elapsed;
  buildGeneNodes(task);
  buildSeedNodes(task);
}

function buildStageGeneTable() {
  const body = $('#stageGeneTable');
  const section = $('#stageGeneSection');
  const payload = LEYDIG_SCREEN_DATA.stage_gene_sensitivity || {};
  const rows = payload.rows || [];
  if (!rows.length) {
    section.classList.add('lp-hidden');
    return;
  }
  section.classList.remove('lp-hidden');
  const stageCell = (stage) => {
    const direction = stage.target_direction || 'not_in_toplist';
    const status = direction === 'not_in_toplist'
      ? '靶基因未入榜'
      : `靶基因 ${direction === 'up' ? '↑' : '↓'} #${stage.target_rank}`;
    const moduleText = stage.module_name
      ? `<em>${stage.module_name === 'ecm' ? 'ECM' : stage.module_name === 'heat_shock_ubiquitin' ? '热休克' : '氧化/脂质'} ${stage.module_up_count}/${stage.module_down_count}</em>`
      : '';
    return `<td class="stage-gene-cell">
      <b>↑${stage.n_up} / ↓${stage.n_down}</b>
      <small>${status}</small>
      ${moduleText}
    </td>`;
  };
  body.innerHTML = rows.map((row) => `<tr data-target="${row.target}" data-vocabulary="${row.vocabulary}">
    <td class="task-name">${row.target}</td>
    <td class="scope-cell">${String(row.vocabulary || '').toUpperCase()}</td>
    ${(row.stages || []).map(stageCell).join('')}
    <td class="stage-gene-note">${row.note || ''}</td>
  </tr>`).join('');
  const ablation = payload.hspa1b_prompt_ablation || {};
  const note = $('#hspa1bAblationNote');
  if (ablation.conclusion) {
    note.textContent =
      `HSPA1B 对照：${ablation.conclusion} 对照只用于判断提示词敏感性，不替代标准 CellGemma 输入。`;
  } else {
    note.textContent = '分层结果仍是域外 rank-only 排序，不是湿实验验证。';
  }
}

function buildControls() {
  const drugRoot = $('#drugTasks');
  const geneRootDom = $('#geneTasks');
  const customRoot = $('#customTasks');
  const tableRoot = $('#taskTable');
  const customTableRoot = $('#customTable');
  const standardTasks = LEYDIG_SCREEN_DATA.tasks.filter((task) => task.mode !== 'fetal_rank_only');
  const customTasks = LEYDIG_SCREEN_DATA.tasks.filter((task) => task.mode === 'fetal_rank_only');

  standardTasks.forEach((task) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.task = task.id;
    button.textContent = task.kind === 'drug' ? prettyLabel(task) : task.label.replace('Mute ', '');
    (task.kind === 'drug' ? drugRoot : geneRootDom).appendChild(button);
  });

  customTasks.forEach((task) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.task = task.id;
    const tf = task.label
      .replace('FetalLeydig ', '')
      .replace(' 敲低', '');
    const vocab = String(task.fetal_rank_only?.vocabulary_dataset || '').toUpperCase();
    button.textContent = `${tf} · ${vocab}`;
    customRoot.appendChild(button);
  });

  standardTasks.forEach((task) => {
    const row = document.createElement('tr');
    row.dataset.task = task.id;
    const scope = task.kind === 'drug' ? 'Tahoe · 药物' : 'K562 · 敲低';
    const mimic = (task.mimic_genes || []).length;
    const rescue = (task.rescue_genes || []).length;
    const wangHitCount = wangAnchorHits(task).filter((item) => item.hit).length;
    const full = task.full_matrix || {};
    const spearman = Number(full.spearman_rank_rank);
    const spearmanText = Number.isFinite(spearman) ? spearman.toFixed(3) : '—';
    row.innerHTML = `
      <td class="task-name">${prettyLabel(task)}</td>
      <td class="scope-cell">${scope}</td>
      <td>${(task.up || []).length}</td>
      <td>${(task.down || []).length}</td>
      <td>${mimic}</td>
      <td>${rescue}</td>
      <td>${wangHitCount}/5</td>
      <td>${spearmanText}</td>
    `;
    row.addEventListener('click', () => {
      state.taskId = task.id;
      renderTask();
    });
    tableRoot.appendChild(row);
  });

  customTasks.forEach((task) => {
    const row = document.createElement('tr');
    row.dataset.task = task.id;
    const info = task.fetal_rank_only || {};
    const moduleHits = (info.module_comparison || []).filter(
      (item) => Number(item.rank_only_up_count) + Number(item.rank_only_down_count) > 0
    ).length;
    row.innerHTML = `
      <td class="task-name">${prettyLabel(task)}</td>
      <td class="scope-cell">${String(info.vocabulary_dataset || '').toUpperCase()}</td>
      <td>${Number(info.n_cells || 0).toLocaleString()} cells · ${info.present_in_source}/${info.vocabulary_gene_count}</td>
      <td>${(task.up || []).length}</td>
      <td>${(task.down || []).length}</td>
      <td>${moduleHits}/4</td>
      <td>OFF</td>
    `;
    row.addEventListener('click', () => {
      state.taskId = task.id;
      renderTask();
    });
    customTableRoot.appendChild(row);
  });

  buildStageGeneTable();

  $$('.lp-task-grid').forEach((group) => {
    group.addEventListener('click', (event) => {
      const button = event.target.closest('[data-task]');
      if (!button) return;
      state.taskId = button.dataset.task;
      renderTask();
    });
  });

  $('#btnSeed').addEventListener('click', () => {
    state.showSeed = !state.showSeed;
    const button = $('#btnSeed');
    button.classList.toggle('active', state.showSeed);
    button.setAttribute('aria-pressed', String(state.showSeed));
    seedRoot.visible = state.showSeed;
    $('#seedLegend').classList.toggle('off', !state.showSeed);
  });

  $('#btnResetView').addEventListener('click', resetView);
}

function resize() {
  const width = Math.max(1, wrap.clientWidth);
  const height = Math.max(1, wrap.clientHeight);
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
}

const resizeObserver = new ResizeObserver(resize);
resizeObserver.observe(wrap);
window.addEventListener('resize', resize);

let lastTime = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  state.elapsed += dt;

  cellRoot.rotation.y += dt * 0.055;
  nucleusGroup.scale.setScalar(1 + Math.sin(state.elapsed * 1.35) * 0.012);
  nucleusInner.material.opacity = 0.14 + Math.sin(state.elapsed * 1.9) * 0.035;
  nucleusHalo.material.opacity = 0.05 + Math.sin(state.elapsed * 1.15) * 0.014;
  dnaGroup.rotation.y = state.elapsed * 0.32;
  dnaGroup.rotation.z = Math.sin(state.elapsed * 0.7) * 0.035;

  const pulseProgress = clamp((state.elapsed - state.burstStart) / 1.55, 0, 1);
  const pulseActive = state.elapsed - state.burstStart <= 1.55;
  transcriptionPulse.visible = pulseActive;
  if (pulseActive) {
    transcriptionPulse.position.y = -0.67 + pulseProgress * 1.34;
    transcriptionPulse.material.opacity = Math.sin(Math.PI * pulseProgress) * 0.82;
    const pulseScale = 0.72 + 0.55 * pulseProgress;
    transcriptionPulse.scale.setScalar(pulseScale);
  }

  mitochondriaGroup.rotation.y -= dt * 0.06;
  mitochondriaGroup.children.forEach((mesh) => {
    const s = 1 + Math.sin(state.elapsed * 1.4 + mesh.userData.phase) * 0.045;
    mesh.scale.x = 0.72 * s;
    mesh.scale.z = 0.72 * s;
  });

  geneRoot.children.forEach((strand) => {
    const data = strand.userData;
    if (!data.start || !data.target) return;
    const progress = clamp(
      (state.elapsed - state.burstStart - data.delay) / data.travel,
      0,
      1,
    );
    const eased = smooth(progress);
    strand.position.lerpVectors(data.start, data.target, eased);
    if (progress >= 1) {
      strand.position.y += Math.sin(state.elapsed * 1.05 + data.phase) * 0.025;
    }
    strand.scale.setScalar(0.32 + 0.68 * eased);
    strand.rotation.y = data.baseRotY + state.elapsed * 0.12 * eased;
    strand.rotation.z = Math.sin(state.elapsed * 0.9 + data.phase) * 0.16 * eased;
  });
  if (seedRoot.visible) {
    seedRoot.rotation.y -= dt * 0.075;
    seedRoot.children.forEach((child) => {
      if (child.isSprite || child.userData.phase == null) return;
      const pulse = 1 + Math.sin(state.elapsed * 1.5 + child.userData.phase) * 0.1;
      child.scale.setScalar(pulse);
    });
  }

  controls.update();
  renderer.render(scene, camera);
}

buildControls();
renderTask();
resize();
requestAnimationFrame(animate);

window.__leydigPerturbation = {
  state,
  data: LEYDIG_SCREEN_DATA,
  renderer,
  scene,
  camera,
  controls,
  groups: { cellRoot, geneRoot, seedRoot, dnaGroup, transcriptionPulse },
  currentTask,
};
