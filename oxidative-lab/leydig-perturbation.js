import * as THREE from 'three';
import { OrbitControls } from './vendor/OrbitControls.js';
import { LEYDIG_SCREEN_DATA } from './leydig-perturbation-data.js';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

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
};

function prettyLabel(task) {
  if (task.label.startsWith('Mute ')) return `${task.label.slice(5)} 敲低`;
  return task.label;
}

function taskScope(task) {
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
    opacity: 0.64,
  }),
);
nucleusGroup.add(nucleus);
const nucleusInner = new THREE.Mesh(
  new THREE.SphereGeometry(0.48, 30, 20),
  new THREE.MeshBasicMaterial({
    color: COLORS.nucleusInner,
    transparent: true,
    opacity: 0.52,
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
  while (group.children.length) {
    const child = group.children.pop();
    if (child.material) {
      if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
      else child.material.dispose();
    }
    if (child.geometry) child.geometry.dispose();
  }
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
    const radius = 1.58 + (index % 5) * 0.18;
    const position = fibonacciPoint(index, count, radius);
    const baseSize = Math.max(0.045, 0.105 - (entry.rank - 1) * 0.003);
    const size = overlap ? baseSize * 1.45 : baseSize;

    const node = new THREE.Mesh(
      new THREE.SphereGeometry(size, 16, 12),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.98,
      }),
    );
    node.position.copy(position);
    node.userData.phase = index * 0.41;
    node.userData.baseScale = 1;
    geneRoot.add(node);

    const halo = new THREE.Mesh(
      new THREE.SphereGeometry(size * 1.9, 14, 10),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: overlap ? 0.2 : 0.11,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    halo.position.copy(position);
    halo.userData.phase = index * 0.41 + 0.3;
    geneRoot.add(halo);

    if (entry.rank <= 5) {
      const css = overlap ? '#ff92b2' : (entry.direction === 'up' ? '#ffc47f' : '#8fe8f4');
      const label = makeLabelSprite(gene, css);
      label.position.copy(position).add(new THREE.Vector3(0, size + 0.2, 0));
      label.userData.labelFor = gene;
      geneRoot.add(label);
    }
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
  seedRoot.visible = state.showSeed;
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

  $$('.lp-task-grid button').forEach((button) => {
    button.classList.toggle('active', button.dataset.task === task.id);
  });
  $$('#taskTable tr').forEach((row) => {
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
  $('#mimicCount').textContent = String(mimic);
  $('#rescueCount').textContent = String(rescue);

  renderGeneList($('#upList'), task.up || [], 'up', overlapGenes);
  renderGeneList($('#downList'), task.down || [], 'down', overlapGenes);

  const note = $('#stageNote');
  note.classList.remove('warn');
  if (totalOverlap === 0) {
    note.textContent = '与小鼠 DEHP 种子重叠 0 个；随机期望约 0.7。当前没有观察到跨细胞语境的签名保留。';
    note.classList.add('warn');
  } else if (totalOverlap === 1) {
    note.textContent = `仅重叠 1 个基因（同向 ${mimic}、反向 ${rescue}），与随机期望接近，只能作为候选线索。`;
  } else {
    note.textContent = `重叠 ${totalOverlap} 个基因（同向 ${mimic}、反向 ${rescue}），仍需人源 Leydig 同扰动验证。`;
  }

  $('#boundaryText').textContent =
    `这是 ${task.dataset === 'tahoe' ? 'Tahoe' : 'K562'} 人源细胞系的预计算虚拟扰动。` +
    '它不能证明 DEHP、MEHP 或淫羊藿苷在人源 Leydig 中产生同样变化，也不能用于判断临床风险。';

  buildGeneNodes(task);
  buildSeedNodes(task);
}

function buildControls() {
  const drugRoot = $('#drugTasks');
  const geneRootDom = $('#geneTasks');
  const tableRoot = $('#taskTable');

  LEYDIG_SCREEN_DATA.tasks.forEach((task) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.task = task.id;
    button.textContent = task.kind === 'drug' ? prettyLabel(task) : task.label.replace('Mute ', '');
    (task.kind === 'drug' ? drugRoot : geneRootDom).appendChild(button);
  });

  LEYDIG_SCREEN_DATA.tasks.forEach((task) => {
    const row = document.createElement('tr');
    row.dataset.task = task.id;
    const scope = task.kind === 'drug' ? 'Tahoe · 药物' : 'K562 · 敲低';
    const mimic = (task.mimic_genes || []).length;
    const rescue = (task.rescue_genes || []).length;
    row.innerHTML = `
      <td class="task-name">${prettyLabel(task)}</td>
      <td class="scope-cell">${scope}</td>
      <td>${(task.up || []).length}</td>
      <td>${(task.down || []).length}</td>
      <td>${mimic}</td>
      <td>${rescue}</td>
      <td>≈0.7</td>
    `;
    row.addEventListener('click', () => {
      state.taskId = task.id;
      renderTask();
    });
    tableRoot.appendChild(row);
  });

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
  nucleusInner.material.opacity = 0.46 + Math.sin(state.elapsed * 1.9) * 0.08;
  nucleusHalo.material.opacity = 0.05 + Math.sin(state.elapsed * 1.15) * 0.014;
  mitochondriaGroup.rotation.y -= dt * 0.06;
  mitochondriaGroup.children.forEach((mesh) => {
    const s = 1 + Math.sin(state.elapsed * 1.4 + mesh.userData.phase) * 0.045;
    mesh.scale.x = 0.72 * s;
    mesh.scale.z = 0.72 * s;
  });

  geneRoot.children.forEach((child) => {
    if (child.isSprite) return;
    if (child.userData.phase == null) return;
    const pulse = 1 + Math.sin(state.elapsed * 1.8 + child.userData.phase) * 0.08;
    child.scale.setScalar(pulse);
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
  groups: { cellRoot, geneRoot, seedRoot },
  currentTask,
};
