import * as THREE from 'three';
import { OrbitControls } from './vendor/OrbitControls.js';

const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => Array.from(root.querySelectorAll(s));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

const EXPOSURE_INFO = {
  none: {
    label: '无暴露',
    hint: '不加入实验毒物，观察小鼠胚胎的自然植入前发育。',
    particleLabel: '',
  },
  mehp: {
    label: 'MEHP',
    hint: 'MEHP 是 2026 年小鼠胚胎研究直接使用的暴露物；观察 ACSL4、脂质过氧化与桑椹胚→囊胚转换。',
    particleLabel: 'MEHP 暴露粒子',
  },
  h2o2: {
    label: 'H₂O₂',
    hint: 'H₂O₂ 是 2017 年氧化损伤研究使用的刺激；观察抗氧化保护如何影响胚胎发育。',
    particleLabel: 'H₂O₂ 氧化刺激',
  },
};

const EVIDENCE = [
  {
    tag: '直接胚胎实验',
    title: 'MEHP 暴露与 HSPA1B–ACSL4–脂质过氧化轴',
    text: '小鼠植入前胚中，MEHP 使 ACSL4 积累、脂质过氧化升高，导致桑椹胚→囊胚转换受阻；过表达 Hspa1b 可通过 K48 泛素化促进 ACSL4 降解并恢复囊胚形成；同时敲低 Hspa1b 与 Acsl4 也可恢复 Hspa1b 敲低造成的发育缺陷和脂质稳态。',
    meta: 'Journal of Reproduction and Development · 2026',
    doi: '10.1262/jrd.2026-120',
  },
  {
    tag: '直接胚胎实验',
    title: '淫羊藿苷减轻 H₂O₂ 诱导的胚胎氧化损伤',
    text: '在 H₂O₂ 诱导氧化损伤的小鼠植入前胚模型中，淫羊藿苷处理减轻氧化损伤并改善胚胎发育。',
    meta: 'Oxidative Medicine and Cellular Longevity · 2017',
    doi: '10.1155/2017/2704532',
  },
  {
    tag: '机制线索',
    title: 'Peroxiredoxin II 在卵巢和植入前胚中的表达',
    text: '小鼠卵巢、输卵管、子宫和植入前胚中检测到 Peroxiredoxin II 的表达与定位，提示早期生殖组织具备过氧化物清除防御机制。',
    meta: 'The Anatomical Record · 2010',
    doi: '10.1002/ar.21031',
  },
  {
    tag: '相关毒理背景',
    title: '淫羊藿苷保护 Leydig 细胞睾酮合成免受 DEHP 影响',
    text: 'DEHP 暴露可干扰小鼠 Leydig 细胞睾酮合成；淫羊藿苷在细胞实验中显示出保护作用。这是生殖内分泌背景研究，不是本页胚胎暴露实验的直接结果。',
    meta: 'Toxicology and Applied Pharmacology · 2019',
    doi: '10.1016/j.taap.2019.114612',
  },
];

const params = new URLSearchParams(location.search);
const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const state = {
  exposure: ['none', 'mehp', 'h2o2'].includes(params.get('exposure')) ? params.get('exposure') : 'mehp',
  intensity: clamp(Number(params.get('intensity') ?? 70), 0, 100),
  genetic: ['normal', 'hspa1b_oe', 'hspa1b_kd', 'double_kd'].includes(params.get('genetic')) ? params.get('genetic') : 'normal',
  protect: { prdx2: false, icariin: false },
  day: clamp(Number(params.get('day') ?? 1), 1, 5),
  playing: params.get('autoplay') !== '0' && !reducedMotion,
  metrics: null,
  stageIndex: 1,
  evidence: null,
};

function metricsFor() {
  const I = state.intensity / 100;
  const p = state.protect;
  const exp = state.exposure;
  const g = state.genetic;
  let acsl4 = 0, knownAcsl4 = true, ros = 0, lipid = 0, blast = 100;
  let directRescue = false, clueOnly = false;
  const aoRos = p.prdx2 ? 0.58 : 1;
  const aoLipid = p.prdx2 ? 0.84 : 1;
  const icRos = p.icariin ? 0.84 : 1;
  const icLipid = p.icariin ? 0.92 : 1;

  if (exp === 'none' || I <= 0.001) {
    if (g === 'hspa1b_kd') {
      acsl4 = 78; ros = 36; lipid = 56; blast = 45;
    } else if (g === 'double_kd') {
      acsl4 = 16; ros = 16; lipid = 14; blast = 86;
    } else {
      acsl4 = g === 'hspa1b_oe' ? 8 : 5;
      ros = 5; lipid = 4; blast = 100;
    }
  } else if (exp === 'mehp') {
    if (g === 'hspa1b_oe' || g === 'double_kd') {
      acsl4 = g === 'double_kd' ? 8 + 8 * (1 - I) : 8 + 18 * (1 - I);
      ros = 52 * I * aoRos * icRos;
      lipid = clamp((0.28 * acsl4 + 0.19 * ros) * aoLipid * icLipid, 0, 100);
      blast = clamp(98 - lipid * 0.22, 85, 98);
      directRescue = true;
    } else if (g === 'hspa1b_kd') {
      acsl4 = 100 * I;
      ros = 68 * I * aoRos * icRos;
      lipid = clamp((0.70 * acsl4 + 0.30 * ros) * aoLipid * icLipid, 0, 100);
      blast = clamp(88 - 92 * I + (p.prdx2 ? 4 : 0) + (p.icariin ? 4 : 0), 6, 100);
    } else {
      acsl4 = 100 * I;
      ros = 58 * I * aoRos * icRos;
      lipid = clamp((0.64 * acsl4 + 0.36 * ros) * aoLipid * icLipid, 0, 100);
      blast = clamp(100 - 84 * I + (p.prdx2 ? 6 : 0) + (p.icariin ? 6 : 0), 8, 100);
      if (I <= 0.22) blast = Math.max(blast, 65);
      clueOnly = (p.prdx2 || p.icariin) && I > 0.3;
    }
  } else if (exp === 'h2o2') {
    knownAcsl4 = false;
    acsl4 = 0;
    ros = 94 * I * (p.prdx2 ? 0.48 : 1) * (p.icariin ? 0.44 : 1);
    lipid = clamp(ros * 0.78 * (p.prdx2 ? 0.88 : 1) * (p.icariin ? 0.82 : 1), 0, 100);
    blast = clamp(100 - 0.92 * ros + (p.prdx2 ? 6 : 0) + (p.icariin ? 10 : 0), 8, 100);
    directRescue = !!p.icariin || I <= 0.22;
  }

  const arrested = blast < 60;
  return {
    acsl4, knownAcsl4, ros, lipid, blast, arrested,
    maxReach: arrested ? 4 : 5,
    directRescue, clueOnly,
    antioxidantActive: p.prdx2 || p.icariin,
    geneticActive: g !== 'normal',
    load: exp === 'none' ? 0 : I * 100,
  };
}

function stageForDay(day) {
  if (day < 1.55) return { index: 1, title: '受精卵', sub: '单细胞阶段，透明带完整；两个原核可见。' };
  if (day < 2.55) return { index: 2, title: '2 细胞期', sub: '第一次卵裂完成，胚胎开始切换到自身基因程序。' };
  if (day < 3.55) return { index: 3, title: '4–8 细胞期', sub: '卵裂球继续增多，细胞之间开始致密化。' };
  if (day < 4.55) return { index: 4, title: '桑椹胚', sub: '细胞致密聚集，正在准备形成囊胚腔。' };
  return { index: 5, title: '囊胚', sub: '囊胚腔与内细胞团形成，透明带逐渐变薄。' };
}

function exposureOutcome() {
  const m = state.metrics;
  const p = state.protect;
  const g = state.genetic;
  if (state.exposure === 'none' || state.intensity === 0) {
    if (g === 'hspa1b_kd') {
      return {
        tone: 'warn', title: 'Hspa1b 敲低损伤囊胚形成',
        text: '2026 年研究显示，敲低 Hspa1b 会损害小鼠囊胚形成，并造成 ACSL4 积累和脂质过氧化升高。',
      };
    }
    if (g === 'double_kd') {
      return {
        tone: 'good', title: '同时敲低 Acsl4 可恢复发育',
        text: '2026 年研究显示，同时敲低 Hspa1b 和 Acsl4 可恢复胚胎发育缺陷并改善脂质稳态。',
      };
    }
    return {
      tone: 'good', title: '自然发育到囊胚',
      text: '不加环境暴露时，小鼠胚胎沿 Day 1 到 Day 5 时间线继续发育。',
    };
  }
  if (state.exposure === 'mehp') {
    if (g === 'hspa1b_oe') {
      return {
        tone: 'good', title: 'Hspa1b 过表达缓解 MEHP 胚胎毒性',
        text: '2026 年小鼠胚胎研究显示，Hspa1b 过表达可减轻 MEHP 诱导的 ACSL4 积累和脂质过氧化，帮助胚胎形成囊胚。',
      };
    }
    if (g === 'double_kd') {
      return {
        tone: m.arrested ? 'warn' : 'good', title: 'Hspa1b + Acsl4 双敲低恢复发育（组合推演）',
        text: '研究直接显示同时敲低 Acsl4 可恢复 Hspa1b 敲低导致的发育缺陷；把双敲低与 MEHP 叠加属于机制推演。',
      };
    }
    if (g === 'hspa1b_kd') {
      return {
        tone: 'warn', title: 'Hspa1b 敲低加重发育缺陷（组合推演）',
        text: 'Hspa1b 敲低本身会损伤囊胚形成；与 MEHP 的组合是依据同一通路做的推演，不是论文中完整测试的组合。',
      };
    }
    if (m.arrested) {
      if (m.clueOnly) {
        return {
          tone: 'warn', title: '发育仍受阻；抗氧化保护只是线索',
          text: 'PRDX2 / 淫羊藿苷降低部分氧化指标，但 2026 年 MEHP 胚胎研究未直接证明它们能逆转该阻滞。',
        };
      }
      return {
        tone: 'warn', title: '桑椹胚→囊胚转换受阻',
        text: 'MEHP 使 ACSL4 积累、脂质过氧化升高，胚胎停在 Day 4 附近，无法形成囊胚。',
      };
    }
    return {
      tone: 'good', title: '较低暴露下仍可形成囊胚',
      text: '在较低实验情景强度下，胚胎继续发育；研究中的高暴露更接近发育阻滞表型。',
    };
  }
  if (p.icariin && !m.arrested) {
    return {
      tone: 'good', title: '淫羊藿苷减轻 H₂O₂ 氧化损伤',
      text: '2017 年小鼠胚胎研究中，淫羊藿苷减轻 H₂O₂ 诱导的氧化损伤，帮助胚胎继续发育。',
    };
  }
  if (p.prdx2 && !m.arrested) {
    return {
      tone: 'good', title: '抗氧化防御增强，发育改善',
      text: 'PRDX2 研究提示早期生殖组织具备过氧化物清除机制；本页把这一机制用作抗氧化情景演示。',
    };
  }
  if (g !== 'normal') {
    return {
      tone: m.arrested ? 'warn' : 'good', title: 'H₂O₂ + 遗传扰动属于模型推演',
      text: '2017 年 H₂O₂ 研究没有直接测试该遗传扰动；当前结果只作为机制推演。',
    };
  }
  if (m.arrested) {
    return {
      tone: 'warn', title: '氧化损伤抑制胚胎发育',
      text: '高 H₂O₂ 使氧化应激和脂质过氧化升高，胚胎停在桑椹胚附近。',
    };
  }
  return {
    tone: 'good', title: '较低氧化刺激下继续发育',
    text: '当前实验情景强度较低，胚胎仍可向囊胚发育。',
  };
}

function evidenceForScenario() {
  const exp = state.exposure;
  const g = state.genetic;
  const p = state.protect;
  if (exp === 'none' || state.intensity === 0) {
    if (g === 'hspa1b_kd' || g === 'double_kd') return { label: '直接实验证据', tone: 'direct', note: '2026 年研究直接验证 Hspa1b 敲低损伤囊胚形成、双敲低恢复发育。' };
    if (g === 'hspa1b_oe') return { label: '机制线索', tone: 'clue', note: 'Hspa1b 过表达在 MEHP 暴露中有直接救援证据；无暴露对照下为机制展示。' };
    return { label: '正常对照', tone: 'control', note: '不加入暴露或遗传扰动。' };
  }
  if (exp === 'mehp') {
    if (g === 'hspa1b_oe' && !p.prdx2 && !p.icariin) return { label: '直接实验证据', tone: 'direct', note: 'Hspa1b 过表达缓解 MEHP 毒性为论文直接结果。' };
    if (g !== 'normal') return { label: '组合推演', tone: 'inference', note: '遗传扰动本身有直接证据，但与其他处理的组合超出论文原始实验。' };
    if (p.prdx2 || p.icariin) return { label: '研究线索', tone: 'clue', note: 'PRDX2 / 淫羊藿苷在 MEHP 胚胎阻滞中的直接救援尚未验证。' };
    return { label: '直接实验证据', tone: 'direct', note: 'MEHP 诱导 ACSL4 积累、脂质过氧化和囊胚前阻滞为论文直接结果。' };
  }
  if (exp === 'h2o2') {
    if (g !== 'normal') return { label: '模型推演', tone: 'inference', note: '2017 年 H₂O₂ 研究未直接测试该遗传扰动。' };
    if (p.icariin && !p.prdx2) return { label: '直接实验证据', tone: 'direct', note: '淫羊藿苷减轻 H₂O₂ 诱导的胚胎氧化损伤为论文直接结果。' };
    if (p.prdx2) return { label: '机制线索', tone: 'clue', note: 'PRDX2 为抗氧化防御线索，并非该 H₂O₂ 救援实验的直接处理。' };
    return { label: '直接实验证据', tone: 'direct', note: 'H₂O₂ 诱导小鼠胚胎氧化损伤为论文实验模型。' };
  }
  return { label: '当前情景', tone: 'control', note: '' };
}

function morphAt(day) {
  const knots = [[1, 1], [2, 2], [3, 6], [4, 24], [5, 46]];
  let cells = 1;
  for (let i = 0; i < knots.length - 1; i++) {
    if (day >= knots[i][0] && day <= knots[i + 1][0]) {
      const t = (day - knots[i][0]) / (knots[i + 1][0] - knots[i][0]);
      cells = knots[i][1] + (knots[i + 1][1] - knots[i][1]) * t;
      break;
    }
  }
  const compaction = clamp(6 + smooth(2.0, 4.0, day) * 82 + smooth(4.1, 5.0, day) * 7, 0, 100);
  let cavity = clamp(smooth(3.78, 4.94, day) * 100, 0, 100);
  if (state.metrics?.arrested && day >= 3.95) cavity = Math.min(cavity, 6);
  const zona = clamp(100 - smooth(3.0, 5.0, day) * 68, 28, 100);
  return {
    cells: Math.round(cells),
    compaction: Math.round(compaction),
    cavity: Math.round(cavity),
    zona: Math.round(zona),
  };
}

function trajectorySeries() {
  const target = state.metrics;
  const rescue = target.directRescue || (state.exposure === 'h2o2' && (state.protect.prdx2 || state.protect.icariin));
  const current = [];
  const baseline = [];
  for (let i = 0; i <= 40; i++) {
    const day = 1 + i / 10;
    let ac = 4 + (target.acsl4 - 4) * smooth(1.15, 3.65, day);
    let ros = 5 + (target.ros - 5) * smooth(1.0, 3.4, day);
    let lip = 4 + (target.lipid - 4) * smooth(1.35, 3.9, day);
    let blast;
    if (target.arrested) {
      blast = 100 - (100 - target.blast) * smooth(1.4, 4.0, day);
    } else if (rescue && target.load > 23) {
      const dip = smooth(1.4, 3.3, day) * (1 - smooth(3.45, 4.85, day));
      const peakBlastLoss = Math.min(40, 16 + target.load * 0.24);
      blast = 100 - peakBlastLoss * dip - (100 - target.blast) * 0.25 * smooth(1.5, 4.7, day);
      if (target.ros > 14) {
        const peakRos = Math.min(92, Math.max(target.ros + 24, 40));
        ros = day < 3.25 ? 5 + (peakRos - 5) * smooth(0.9, 3.25, day) : peakRos - (peakRos - target.ros) * smooth(3.25, 4.9, day);
      }
      if (target.lipid > 10) {
        const peakLipid = Math.min(84, Math.max(target.lipid + 25, 42));
        lip = day < 3.35 ? 4 + (peakLipid - 4) * smooth(1.25, 3.35, day) : peakLipid - (peakLipid - target.lipid) * smooth(3.35, 4.9, day);
      }
      if (state.exposure === 'mehp' && state.genetic === 'hspa1b_oe') {
        const peakAc = Math.min(56, Math.max(target.acsl4 + 34, 42));
        ac = day < 3.35 ? 4 + (peakAc - 4) * smooth(1.15, 3.35, day) : peakAc - (peakAc - target.acsl4) * smooth(3.35, 4.9, day);
      }
    } else {
      blast = 100 - (100 - target.blast) * smooth(1.4, 4.7, day);
    }
    current.push({ day, acsl4: clamp(ac, 0, 100), ros: clamp(ros, 0, 100), lipid: clamp(lip, 0, 100), blast: clamp(blast, 0, 100) });
    baseline.push({ day, acsl4: 5, ros: 5, lipid: 4, blast: 100 });
  }
  return { current, baseline };
}

/* ---------- Three.js scene ---------- */

function seededRandom(seed = 20261218) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
const rnd = seededRandom();

function fibonacciSphere(count, radius) {
  const pts = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < count; i++) {
    const y = 1 - 2 * (i + 0.5) / count;
    const rr = Math.sqrt(Math.max(0, 1 - y * y));
    const a = i * golden;
    pts.push(new THREE.Vector3(Math.cos(a) * rr * radius, y * radius, Math.sin(a) * rr * radius));
  }
  return pts;
}

function addCell(parent, pos, radius, color, opacity = 1, depthWrite = true) {
  const geometry = new THREE.SphereGeometry(radius, 28, 20);
  const material = new THREE.MeshPhysicalMaterial({
    color, roughness: 0.56, metalness: 0, clearcoat: 0.09, clearcoatRoughness: 0.5,
    transparent: opacity < 1, opacity, depthWrite,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.copy(pos);
  parent.add(mesh);
  return mesh;
}

function buildEmbryoStages() {
  const cellColors = ['#edb9a4', '#e8ad9a', '#f0c3ae', '#e5a998', '#eab39e'];
  const stages = {};
  const makeGroup = () => { const g = new THREE.Group(); g.visible = false; return g; };

  const g1 = makeGroup();
  addCell(g1, new THREE.Vector3(0, 0, 0), 0.72, '#eab39e', 0.72, false);
  addCell(g1, new THREE.Vector3(-0.22, 0.12, 0.43), 0.145, '#bd8ca0', 1);
  addCell(g1, new THREE.Vector3(0.2, -0.05, 0.45), 0.135, '#bd8ca0', 1);
  addCell(g1, new THREE.Vector3(0.95, 0.62, 0.2), 0.1, '#d6a89a', 0.9);
  stages[1] = g1;

  const g2 = makeGroup();
  addCell(g2, new THREE.Vector3(-0.41, 0.02, 0.02), 0.51, cellColors[0], 0.93);
  addCell(g2, new THREE.Vector3(0.41, -0.02, -0.03), 0.51, cellColors[2], 0.93);
  stages[2] = g2;

  const g3 = makeGroup();
  const p3 = [
    [-0.43, 0.32, 0.34], [0.34, 0.42, 0.36], [-0.5, -0.22, 0.32], [0.46, -0.27, 0.3],
    [-0.08, 0.08, -0.53], [0.08, -0.48, 0.38], [-0.22, -0.46, -0.3], [0.46, 0.16, -0.28],
  ];
  p3.forEach((p, i) => addCell(g3, new THREE.Vector3(...p), 0.34 + (i % 3) * 0.018, cellColors[i % cellColors.length], 0.94));
  stages[3] = g3;

  const g4 = makeGroup();
  fibonacciSphere(22, 0.62).forEach((p, i) => {
    const jitter = new THREE.Vector3((rnd() - 0.5) * 0.08, (rnd() - 0.5) * 0.08, (rnd() - 0.5) * 0.08);
    addCell(g4, p.add(jitter), 0.215 + (i % 3) * 0.01, cellColors[i % cellColors.length], 0.95);
  });
  stages[4] = g4;

  const g5 = makeGroup();
  const cavity = new THREE.Mesh(
    new THREE.SphereGeometry(0.83, 36, 28),
    new THREE.MeshPhysicalMaterial({ color: 0x72c8c1, transparent: true, opacity: 0.25, roughness: 0.08, clearcoat: 0.8, depthWrite: false }),
  );
  g5.add(cavity);
  fibonacciSphere(27, 1.04).forEach((p, i) => addCell(g5, p, 0.198 + (i % 2) * 0.012, cellColors[i % cellColors.length], 0.9));
  const icm = [
    [-0.47, 0.14, 0.0], [-0.4, 0.02, 0.18], [-0.34, 0.12, -0.14], [-0.52, -0.04, 0.12],
    [-0.38, -0.12, 0.02], [-0.26, 0.04, 0.05], [-0.55, 0.18, -0.12], [-0.4, -0.02, -0.2],
    [-0.24, -0.08, -0.12], [-0.48, -0.18, -0.08],
  ];
  icm.forEach((p, i) => addCell(g5, new THREE.Vector3(...p), 0.15 + (i % 2) * 0.012, '#e5a38d', 0.98));
  stages[5] = g5;

  Object.values(stages).forEach((g) => {
    g.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      o.userData.baseOpacity = o.material.opacity ?? 1;
      o.userData.baseDepthWrite = o.material.depthWrite !== false;
      o.material.transparent = true;
    });
  });
  return stages;
}

const canvas = $('#labCanvas');
const canvasWrap = $('#canvasWrap');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(34, 1, 0.05, 60);
camera.position.set(3.6, 1.35, 7.0);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.enablePan = false;
controls.minDistance = 4.2;
controls.maxDistance = 12;
controls.target.set(0, 0.02, 0);
controls.autoRotate = !reducedMotion;
controls.autoRotateSpeed = 0.34;

scene.add(new THREE.HemisphereLight(0xf4fffb, 0x10231f, 1.55));
const key = new THREE.DirectionalLight(0xfff2e6, 2.65); key.position.set(3.5, 5, 6.5); scene.add(key);
const rim = new THREE.DirectionalLight(0x9ce6dc, 1.35); rim.position.set(-4, 2.5, -4.5); scene.add(rim);
const fill = new THREE.DirectionalLight(0xffd4b0, 0.55); fill.position.set(-3.5, -1, 4); scene.add(fill);

const disc = new THREE.Mesh(
  new THREE.CircleGeometry(2.55, 72),
  new THREE.MeshBasicMaterial({ color: 0x4cb6a7, transparent: true, opacity: 0.055, depthWrite: false }),
);
disc.rotation.x = -Math.PI / 2;
disc.position.y = -1.72;
scene.add(disc);
const discRing = new THREE.Mesh(
  new THREE.TorusGeometry(2.55, 0.008, 8, 96),
  new THREE.MeshBasicMaterial({ color: 0x62c7b7, transparent: true, opacity: 0.26 }),
);
discRing.rotation.x = Math.PI / 2;
discRing.position.y = -1.71;
scene.add(discRing);

const embryoRoot = new THREE.Group();
scene.add(embryoRoot);
const zonaShell = new THREE.Mesh(
  new THREE.SphereGeometry(1.42, 56, 40),
  new THREE.MeshPhysicalMaterial({ color: 0xa8d8cf, transparent: true, opacity: 0.14, roughness: 0.08, clearcoat: 0.75, depthWrite: false }),
);
embryoRoot.add(zonaShell);
const zonaWire = new THREE.Mesh(
  new THREE.SphereGeometry(1.425, 24, 18),
  new THREE.MeshBasicMaterial({ color: 0xb4e2d9, wireframe: true, transparent: true, opacity: 0.055, depthWrite: false }),
);
embryoRoot.add(zonaWire);
const stageGroups = buildEmbryoStages();
Object.values(stageGroups).forEach((g) => embryoRoot.add(g));

// Exposure particles
const exposureMaterial = new THREE.MeshBasicMaterial({
  color: 0xf59e0b, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending,
});
const exposureParticles = new THREE.Group();
const pGeo = new THREE.SphereGeometry(0.035, 8, 8);
for (let i = 0; i < 64; i++) {
  const mesh = new THREE.Mesh(pGeo, exposureMaterial);
  mesh.userData = { phase: rnd(), speed: 0.68 + rnd() * 0.7, lift: rnd() * 2 - 1 };
  exposureParticles.add(mesh);
}
scene.add(exposureParticles);

// ROS particles
const rosMaterial = new THREE.MeshBasicMaterial({
  color: 0xf26a82, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending,
});
const rosParticles = new THREE.Group();
const rosGeo = new THREE.SphereGeometry(0.026, 8, 8);
for (let i = 0; i < 34; i++) {
  const mesh = new THREE.Mesh(rosGeo, rosMaterial);
  mesh.userData = { phase: i / 34, radius: 1.2 + rnd() * 0.55, y: (rnd() - 0.5) * 1.2 };
  rosParticles.add(mesh);
}
scene.add(rosParticles);

// Lipid droplets
const lipidMaterial = new THREE.MeshStandardMaterial({
  color: 0xe29a39, emissive: 0xb96511, emissiveIntensity: 0.55, roughness: 0.4, transparent: true, opacity: 0.82,
});
const lipidDrops = new THREE.Group();
const lipidGeo = new THREE.SphereGeometry(1, 12, 10);
fibonacciSphere(24, 0.78).forEach((p, i) => {
  const mesh = new THREE.Mesh(lipidGeo, lipidMaterial);
  mesh.position.copy(p).multiplyScalar(0.86 + rnd() * 0.18);
  const s = 0.055 + rnd() * 0.05;
  mesh.scale.setScalar(s);
  mesh.userData = { base: s, phase: rnd() * Math.PI * 2 };
  lipidDrops.add(mesh);
});
scene.add(lipidDrops);

// Proteasome and ubiquitin tags
const proteasomeGroup = new THREE.Group();
const proteasomeMat = new THREE.MeshStandardMaterial({ color: 0x29a58f, emissive: 0x0f655a, emissiveIntensity: 0.75, roughness: 0.34, metalness: 0.12 });
const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.68, 18, 1), proteasomeMat);
proteasomeGroup.add(barrel);
for (const y of [-0.22, 0.22]) {
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.045, 8, 28), proteasomeMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = y;
  proteasomeGroup.add(ring);
}
proteasomeGroup.position.set(2.32, 0.18, -0.18);
proteasomeGroup.rotation.z = 0.1;
proteasomeGroup.visible = false;
scene.add(proteasomeGroup);

const ubMaterial = new THREE.MeshBasicMaterial({ color: 0x6be0c9, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending });
const ubTags = new THREE.Group();
const ubGeo = new THREE.SphereGeometry(0.042, 8, 8);
for (let i = 0; i < 16; i++) {
  const mesh = new THREE.Mesh(ubGeo, ubMaterial);
  mesh.userData = { phase: i / 16, angle: i * 2.39996, height: (rnd() - 0.5) * 0.8 };
  ubTags.add(mesh);
}
ubTags.visible = false;
scene.add(ubTags);

// Antioxidant shield rings
const shieldRings = new THREE.Group();
const shieldMats = [
  new THREE.MeshBasicMaterial({ color: 0x56c8b7, transparent: true, opacity: 0.48, depthWrite: false }),
  new THREE.MeshBasicMaterial({ color: 0x65b8e8, transparent: true, opacity: 0.36, depthWrite: false }),
];
for (let i = 0; i < 2; i++) {
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.65 + i * 0.1, 0.016, 8, 96), shieldMats[i]);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = -0.32 + i * 0.64;
  shieldRings.add(ring);
}
shieldRings.visible = false;
scene.add(shieldRings);

const arrestRing = new THREE.Mesh(
  new THREE.TorusGeometry(1.68, 0.027, 10, 96),
  new THREE.MeshBasicMaterial({ color: 0xf06a86, transparent: true, opacity: 0.75, depthWrite: false }),
);
arrestRing.rotation.x = Math.PI / 2;
arrestRing.position.y = -0.48;
arrestRing.visible = false;
scene.add(arrestRing);

function stageMixForDay(day) {
  const bounds = [1.55, 2.55, 3.55, 4.55];
  const half = 0.18;
  for (let i = 0; i < bounds.length; i++) {
    const b = bounds[i];
    if (day >= b - half && day <= b + half) {
      const t = smooth(b - half, b + half, day);
      return [{ index: i + 1, alpha: 1 - t }, { index: i + 2, alpha: t }];
    }
  }
  const index = day < bounds[0] ? 1 : day < bounds[1] ? 2 : day < bounds[2] ? 3 : day < bounds[3] ? 4 : 5;
  return [{ index, alpha: 1 }];
}

function applyEmbryoMix(day) {
  const mix = stageMixForDay(day);
  const amounts = new Map(mix.map((x) => [x.index, x.alpha]));
  const primary = mix.reduce((a, b) => (b.alpha > a.alpha ? b : a)).index;
  for (const [key, group] of Object.entries(stageGroups)) {
    const alpha = amounts.get(Number(key)) || 0;
    group.visible = alpha > 0.004;
    if (!group.visible) continue;
    group.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      o.material.opacity = (o.userData.baseOpacity ?? 1) * alpha;
      o.material.depthWrite = (o.userData.baseDepthWrite ?? true) && alpha > 0.98;
    });
    group.scale.setScalar(0.88 + 0.12 * alpha);
  }
  if (state.stageIndex !== primary) {
    state.stageIndex = primary;
    activeStagePop = 0;
  }
  return primary;
}

function resize() {
  const rect = canvasWrap.getBoundingClientRect();
  const w = Math.max(1, rect.width), h = Math.max(1, rect.height);
  renderer.setSize(w, h, false);
  const aspect = w / h;
  camera.aspect = aspect;
  if (aspect < 0.85) camera.position.set(4.5, 1.55, 8.7);
  else if (aspect < 1.12) camera.position.set(4.0, 1.45, 7.8);
  else camera.position.set(3.6, 1.35, 7.0);
  camera.updateProjectionMatrix();
  controls.update();
  drawTrajectory();
}
const resizeObserver = new ResizeObserver(resize);
resizeObserver.observe(canvasWrap);

function drawTrajectory() {
  const canvasEl = $('#trajectoryCanvas');
  if (!canvasEl) return;
  const rect = canvasEl.getBoundingClientRect();
  if (rect.width < 20 || rect.height < 20) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const cw = Math.round(rect.width * dpr), ch = Math.round(rect.height * dpr);
  if (canvasEl.width !== cw || canvasEl.height !== ch) {
    canvasEl.width = cw;
    canvasEl.height = ch;
  }
  const ctx = canvasEl.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const W = rect.width, H = rect.height;
  ctx.clearRect(0, 0, W, H);
  const pad = { l: 42, r: 18, t: 16, b: 30 };
  const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
  const x = (day) => pad.l + ((day - 1) / 4) * pw;
  const y = (v) => pad.t + (1 - clamp(v, 0, 100) / 100) * ph;

  ctx.lineWidth = 1;
  ctx.font = '10px Consolas, monospace';
  ctx.fillStyle = '#7b8982';
  ctx.strokeStyle = '#e2e8e1';
  for (const v of [0, 25, 50, 75, 100]) {
    ctx.beginPath(); ctx.moveTo(pad.l, y(v)); ctx.lineTo(W - pad.r, y(v)); ctx.stroke();
    ctx.textAlign = 'right'; ctx.fillText(String(v), pad.l - 7, y(v) + 3);
  }
  ctx.textAlign = 'center';
  for (let d = 1; d <= 5; d++) ctx.fillText(`Day ${d}`, x(d), H - 9);

  const { current, baseline } = trajectorySeries();
  function drawLine(series, key, color, width = 2, dash = []) {
    ctx.save();
    ctx.beginPath();
    ctx.setLineDash(dash);
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    series.forEach((p, i) => {
      const px = x(p.day), py = y(p[key]);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.stroke();
    ctx.restore();
  }

  drawLine(baseline, 'blast', '#9db4ad', 1.5, [5, 5]);
  drawLine(current, 'acsl4', '#d97706', 2.1);
  drawLine(current, 'ros', '#d1526b', 2.1);
  drawLine(current, 'lipid', '#9a6a2d', 2.1);
  drawLine(current, 'blast', '#20a18c', 2.5);

  const idx = clamp(Math.round((state.day - 1) * 10), 0, current.length - 1);
  const p = current[idx];
  ctx.save();
  ctx.setLineDash([3, 4]);
  ctx.strokeStyle = '#6a7e76';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(x(state.day), pad.t); ctx.lineTo(x(state.day), pad.t + ph); ctx.stroke();
  ctx.restore();
  const dots = [['acsl4', '#d97706'], ['ros', '#d1526b'], ['lipid', '#9a6a2d'], ['blast', '#20a18c']];
  for (const [key, color] of dots) {
    ctx.beginPath();
    ctx.arc(x(state.day), y(p[key]), 3.4, 0, Math.PI * 2);
    ctx.fillStyle = '#fff';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = color;
    ctx.stroke();
  }
}

/* ---------- UI rendering ---------- */

function setMeter(key, value, known = true) {
  const row = $(`.meter-row[data-meter="${key}"]`);
  const bar = $(`#${key}Bar`);
  const label = $(`#${key}Label`);
  if (!row || !bar || !label) return;
  row.classList.toggle('unknown', !known);
  if (!known) {
    label.textContent = '未直接检测';
    return;
  }
  const v = Math.round(clamp(value, 0, 100));
  bar.style.width = `${v}%`;
  let word = '低';
  if (v >= 68) word = '高';
  else if (v >= 36) word = '中';
  if (key === 'blast') {
    bar.style.width = `${v}%`;
    label.textContent = v >= 78 ? `较高 · ${v}%` : v >= 60 ? `可形成 · ${v}%` : `受阻 · ${v}%`;
  } else {
    label.textContent = `${word} · ${v}%`;
  }
}

function renderExperimentUI() {
  const m = state.metrics;
  const info = EXPOSURE_INFO[state.exposure];
  $$('#exposureType button').forEach((b) => b.classList.toggle('active', b.dataset.exposure === state.exposure));
  $$('#geneticType button').forEach((b) => b.classList.toggle('active', b.dataset.genetic === state.genetic));
  $('#exposureHint').textContent = info.hint;
  $('#intensity').value = String(state.intensity);
  $('#intensityVal').textContent = String(Math.round(state.intensity));
  $('#intensity').disabled = state.exposure === 'none';
  $$('.protect-toggle').forEach((b) => b.classList.toggle('active', !!state.protect[b.dataset.protect]));

  if (state.exposure === 'h2o2') {
    $('#geneticHint').textContent = '2017 年 H₂O₂ 研究未直接测试这些遗传扰动；选择后会标记为“模型推演”。';
    $('#protectHint').textContent = 'H₂O₂ 情景：淫羊藿苷有直接保护研究；PRDX2 为抗氧化机制线索。';
  } else if (state.exposure === 'mehp') {
    $('#geneticHint').textContent = '2026 年研究直接验证：Hspa1b 过表达缓解 MEHP；Hspa1b 敲低损伤发育；同时敲低 Acsl4 可恢复发育。';
    $('#protectHint').textContent = 'PRDX2 / 淫羊藿苷在 MEHP 胚胎阻滞中的直接救援尚未验证，只作为抗氧化线索。';
  } else {
    $('#geneticHint').textContent = '直接证据：Hspa1b 敲低损害囊胚形成；同时敲低 Acsl4 可恢复发育。';
    $('#protectHint').textContent = '无暴露情景下抗氧化开关不产生明显变化。';
  }

  state.evidence = evidenceForScenario();
  const outcome = exposureOutcome();
  const card = $('#outcomeCard');
  card.classList.remove('good', 'warn');
  card.classList.add(outcome.tone);
  $('#outcomeKicker').textContent = '实验结论';
  $('#outcomeTitle').textContent = (m.arrested && state.day < 3.75 && !outcome.title.startsWith('当前条件下'))
    ? `当前条件下：${outcome.title}`
    : outcome.title;
  $('#outcomeText').textContent = outcome.text;
  const pill = $('#evidencePill');
  pill.textContent = state.evidence.label;
  pill.className = `evidence-pill ${state.evidence.tone === 'direct' ? '' : state.evidence.tone}`.trim();
  const tb = $('#trajectoryBadge');
  tb.textContent = state.evidence.label;
  tb.className = `trajectory-badge ${state.evidence.tone === 'direct' ? '' : state.evidence.tone}`.trim();

  setMeter('acsl4', m.acsl4, m.knownAcsl4);
  setMeter('ros', m.ros, true);
  setMeter('lipid', m.lipid, true);
  setMeter('blast', m.blast, true);

  $('.pathway-node[data-node="exposure"]').classList.toggle('active', m.load > 18);
  $('.pathway-node[data-node="acsl4"]').classList.toggle('active', m.knownAcsl4 && m.acsl4 > 25);
  $('.pathway-node[data-node="lipid"]').classList.toggle('active', m.lipid > 28);
  $('.pathway-node[data-node="arrest"]').classList.toggle('active', m.arrested);
  const hspLine = $('.rescue-line[data-rescue="hspa1b"]');
  if (state.genetic === 'double_kd') {
    hspLine.innerHTML = '<b>Hspa1b + Acsl4 双敲低</b> → 去除 ACSL4，恢复脂质稳态';
    hspLine.classList.add('active');
  } else if (state.genetic === 'hspa1b_oe') {
    hspLine.innerHTML = '<b>Hspa1b 过表达</b> → K48 泛素化 → 蛋白酶体降解 ACSL4';
    hspLine.classList.add('active');
  } else if (state.genetic === 'hspa1b_kd') {
    hspLine.innerHTML = '<b>Hspa1b 敲低</b> → ACSL4 积累 → 脂质过氧化升高';
    hspLine.classList.remove('active');
  } else {
    hspLine.innerHTML = '<b>HSPA1B</b> → K48 泛素化 → 蛋白酶体降解 ACSL4';
    hspLine.classList.remove('active');
  }
  $('.rescue-line[data-rescue="antioxidant"]').classList.toggle('active', m.antioxidantActive && state.exposure !== 'none');

  const tagP = $('#tagParticles');
  tagP.textContent = info.particleLabel || '暴露粒子';
  tagP.classList.toggle('show', state.exposure !== 'none' && state.intensity > 0);
  $('#tagRos').classList.toggle('show', m.ros > 20);
  $('#tagProteasome').classList.toggle('show', state.genetic === 'hspa1b_oe' && state.exposure !== 'none');
  $('#tagShield').classList.toggle('show', m.antioxidantActive && state.exposure !== 'none');

  exposureParticles.visible = state.exposure !== 'none' && state.intensity > 0;
  exposureMaterial.color.setHex(state.exposure === 'h2o2' ? 0x57b5ee : 0xf59e0b);
  rosParticles.visible = m.ros > 17;
  rosMaterial.opacity = clamp(0.16 + m.ros / 100 * 0.75, 0.12, 0.9);
  lipidDrops.visible = m.lipid > 13;
  lipidMaterial.opacity = clamp(0.2 + m.lipid / 100 * 0.66, 0.15, 0.9);
  proteasomeGroup.visible = state.genetic === 'hspa1b_oe' && state.exposure !== 'none';
  ubTags.visible = state.genetic === 'hspa1b_oe' && state.exposure !== 'none';
  shieldRings.visible = m.antioxidantActive && state.exposure !== 'none';
  arrestRing.visible = m.arrested;
  drawTrajectory();
}

function renderDayUI() {
  const stage = stageForDay(state.day);
  const m = state.metrics;
  $('#dayBadge').textContent = `Day ${state.day.toFixed(1)}`;
  $('#stageTitle').textContent = stage.title;
  $('#stageSub').textContent = stage.sub;
  $('#daySlider').value = String(state.day);
  $('#daySlider').style.setProperty('--pct', `${((state.day - 1) / 4) * 100}%`);
  $$('#dayJumps button').forEach((b) => {
    const d = Number(b.dataset.day);
    b.classList.toggle('active', Math.abs(d - state.day) < 0.55);
    b.classList.toggle('locked', d > m.maxReach + 0.02);
  });

  const badge = $('#outcomeBadge');
  badge.classList.remove('warn', 'good');
  if (m.arrested) {
    badge.textContent = state.day >= 3.75 ? '囊胚形成受阻' : '预计在 Day 4 受阻';
    badge.classList.add('warn');
  } else if (state.day >= 4.9) {
    badge.textContent = '囊胚形成';
    badge.classList.add('good');
  } else {
    badge.textContent = '发育进行中';
  }

  const note = $('#stageNote');
  note.classList.remove('warn', 'good');
  let text = stage.sub;
  if (m.arrested && state.day >= 3.75) {
    text = 'Day 4 桑椹胚：细胞已经致密化，但跨向囊胚的转换被阻滞。';
    note.classList.add('warn');
  } else if (state.genetic === 'hspa1b_oe' && state.exposure === 'mehp' && state.day >= 3.55) {
    text = 'Hspa1b 过表达通过 K48 泛素化把 ACSL4 送入蛋白酶体，脂质过氧化下降，胚胎继续向囊胚发育。';
    note.classList.add('good');
  } else if (state.genetic === 'double_kd' && state.day >= 3.55) {
    text = 'Hspa1b + Acsl4 双敲低去除了 ACSL4 积累的来源，脂质稳态和囊胚形成恢复。';
    note.classList.add('good');
  } else if (state.genetic === 'hspa1b_kd' && state.day >= 3.55) {
    text = 'Hspa1b 敲低使 ACSL4 无法及时降解，脂质过氧化升高，胚胎更易停在桑椹胚阶段。';
    note.classList.add('warn');
  } else if (state.exposure === 'h2o2' && state.protect.icariin && state.day >= 3.55) {
    text = '淫羊藿苷作为抗氧化保护线索，减轻 H₂O₂ 诱导的氧化损伤。';
    note.classList.add('good');
  } else if (!m.arrested && state.day >= 4.78) {
    text = 'Day 5 囊胚：囊胚腔与内细胞团形成，透明带逐渐变薄。';
    note.classList.add('good');
  }
  note.textContent = text;

  const btn = $('#btnPlay');
  if (state.playing) btn.textContent = '暂停发育';
  else if (state.day >= m.maxReach - 0.01) btn.textContent = '重新播放';
  else btn.textContent = '继续发育';

  const morph = morphAt(state.day);
  $('#mCell').textContent = String(morph.cells);
  $('#mCompaction').textContent = `${morph.compaction}%`;
  $('#mCavity').textContent = `${morph.cavity}%`;
  $('#mZona').textContent = `${morph.zona}%`;

  zonaShell.material.opacity = 0.14 - smooth(4.0, 5.0, state.day) * 0.055;
  zonaWire.material.opacity = 0.055 - smooth(4.0, 5.0, state.day) * 0.025;
  applyEmbryoMix(state.day);
  drawTrajectory();
}

function refreshMetrics({ autoResume = true } = {}) {
  const prevArrest = state.metrics?.arrested;
  state.metrics = metricsFor();
  if (state.day > state.metrics.maxReach) state.day = state.metrics.maxReach;
  if (autoResume && prevArrest && !state.metrics.arrested && state.day >= 3.95 && state.day < 4.9) {
    state.playing = true;
  }
  renderExperimentUI();
  renderDayUI();
}

function setPlaying(on) {
  state.playing = !!on;
  renderDayUI();
}

function renderEvidence() {
  $('#evidenceGrid').innerHTML = EVIDENCE.map((e) => `<a class="evidence-card" href="https://doi.org/${e.doi}" target="_blank" rel="noopener">
    <span class="ev-tag ${e.tag === '直接胚胎实验' ? '' : 'clue'}">${e.tag}</span>
    <h3>${e.title}</h3>
    <p>${e.text}</p>
    <span class="ev-meta">${e.meta}</span>
    <span class="ev-doi">DOI ${e.doi} ↗</span>
  </a>`).join('');
}

/* ---------- Evidence and interactions ---------- */

$('#exposureType').addEventListener('click', (e) => {
  const b = e.target.closest('[data-exposure]');
  if (!b) return;
  state.exposure = b.dataset.exposure;
  if (state.exposure === 'none' && state.day > 5) state.day = 5;
  refreshMetrics();
});

$('#intensity').addEventListener('input', (e) => {
  state.intensity = clamp(Number(e.target.value), 0, 100);
  refreshMetrics();
});

$('#geneticType').addEventListener('click', (e) => {
  const b = e.target.closest('[data-genetic]');
  if (!b) return;
  state.genetic = b.dataset.genetic;
  refreshMetrics();
});

$$('.protect-toggle').forEach((b) => b.addEventListener('click', () => {
  state.protect[b.dataset.protect] = !state.protect[b.dataset.protect];
  refreshMetrics();
}));

$('#btnReset').addEventListener('click', () => {
  state.exposure = 'mehp';
  state.intensity = 70;
  state.genetic = 'normal';
  state.protect = { prdx2: false, icariin: false };
  state.day = 1;
  state.playing = !reducedMotion;
  state.metrics = metricsFor();
  renderExperimentUI();
  renderDayUI();
});

$('#btnExport').addEventListener('click', () => {
  const m = state.metrics;
  const record = {
    project: 'EmbryoOxidativeLab',
    version: '1.2.0',
    generated_at: new Date().toISOString(),
    scenario: {
      exposure: state.exposure,
      intensity: state.intensity,
      genetic: state.genetic,
      protect: { ...state.protect },
      day: Number(state.day.toFixed(2)),
      metrics: Object.fromEntries(Object.entries(m).map(([k, v]) => [k, typeof v === 'number' ? Number(v.toFixed(2)) : v])),
      evidence: state.evidence,
      morphometrics: morphAt(state.day),
    },
    evidence: EVIDENCE,
    boundary: '小鼠实验教学情景，不是人体剂量、个人风险预测或治疗处方。',
  };
  const blob = new Blob([JSON.stringify(record, null, 2)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `embryo-oxidative-${state.exposure}-${state.genetic}-day${state.day.toFixed(1)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

$('#btnPlay').addEventListener('click', () => {
  if (!state.playing && state.day >= state.metrics.maxReach - 0.01) {
    state.day = 1;
    state.playing = true;
  } else {
    state.playing = !state.playing;
  }
  renderDayUI();
});

$('#daySlider').addEventListener('input', (e) => {
  state.playing = false;
  state.day = clamp(Number(e.target.value), 1, state.metrics.maxReach);
  renderDayUI();
});

$('#dayJumps').addEventListener('click', (e) => {
  const b = e.target.closest('[data-day]');
  if (!b) return;
  state.playing = false;
  state.day = clamp(Number(b.dataset.day), 1, state.metrics.maxReach);
  renderDayUI();
});

$('#btnGuide').addEventListener('click', () => $('#guideModal').classList.remove('hidden'));
$('#btnEvidenceJump').addEventListener('click', () => $('#evidenceSection').scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' }));
$$('[data-close-modal]').forEach((el) => el.addEventListener('click', () => $('#guideModal').classList.add('hidden')));
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') $('#guideModal').classList.add('hidden');
});

/* ---------- Animation loop ---------- */

let elapsed = 0;
let lastTime = performance.now();
let activeStagePop = 1;

function updateParticles(dt) {
  const m = state.metrics;
  const k = state.intensity / 100;
  const c = controls.autoRotate ? 1 : 0.7;
  if (exposureParticles.visible) {
    exposureMaterial.opacity = clamp(0.2 + k * 0.62, 0.12, 0.9);
    for (const mesh of exposureParticles.children) {
      const d = mesh.userData;
      const u = (elapsed * (0.12 + k * 0.2) * d.speed + d.phase) % 1;
      const angle = d.phase * Math.PI * 2 + elapsed * (0.18 + k * 0.4) * c;
      const radius = 2.75 - u * (1.15 + k * 0.45);
      mesh.position.set(
        Math.cos(angle) * radius,
        -1.2 + u * 2.25 + Math.sin(d.phase * 11 + elapsed * 0.7) * 0.18,
        Math.sin(angle) * radius * 0.72,
      );
      mesh.scale.setScalar(0.65 + k * 0.75 + Math.sin(Math.PI * u) * 0.25);
    }
  }
  if (rosParticles.visible) {
    const strength = clamp(m.ros / 100, 0.1, 1);
    for (const mesh of rosParticles.children) {
      const d = mesh.userData;
      const angle = d.phase * Math.PI * 2 + elapsed * (0.2 + strength * 0.35);
      mesh.position.set(
        Math.cos(angle) * d.radius,
        d.y * 0.58 + Math.sin(elapsed * 1.6 + d.phase * 12) * 0.15,
        Math.sin(angle) * d.radius * 0.72,
      );
      mesh.scale.setScalar((0.45 + strength * 0.65) * (0.7 + 0.3 * Math.sin(elapsed * 4 + d.phase * 30)));
    }
  }
  if (lipidDrops.visible) {
    const s = clamp(m.lipid / 100, 0.12, 1);
    for (const mesh of lipidDrops.children) {
      const d = mesh.userData;
      const pulse = 0.82 + 0.18 * Math.sin(elapsed * 2 + d.phase);
      mesh.scale.setScalar(d.base * (0.65 + s * 0.9) * pulse);
    }
  }
  if (proteasomeGroup.visible) proteasomeGroup.rotation.y += dt * 0.62;
  if (ubTags.visible) {
    for (const mesh of ubTags.children) {
      const d = mesh.userData;
      const u = (elapsed * 0.62 + d.phase) % 1;
      const start = new THREE.Vector3(Math.cos(d.angle) * 0.95, d.height * 0.45, Math.sin(d.angle) * 0.72);
      const end = new THREE.Vector3(2.18, 0.18 + d.height * 0.08, -0.18);
      mesh.position.lerpVectors(start, end, smooth(0, 1, u));
      mesh.position.y += Math.sin(Math.PI * u) * 0.42;
      mesh.scale.setScalar(0.55 + 0.7 * Math.sin(Math.PI * u));
    }
  }
  if (shieldRings.visible) {
    shieldRings.children[0].rotation.z += dt * 0.45;
    shieldRings.children[1].rotation.z -= dt * 0.34;
    const pulse = 0.5 + 0.5 * Math.sin(elapsed * 2.2);
    shieldMats[0].opacity = 0.32 + pulse * 0.22;
    shieldMats[1].opacity = 0.24 + (1 - pulse) * 0.18;
  }
  if (arrestRing.visible) {
    arrestRing.rotation.z += dt * 0.3;
    const p = 0.5 + 0.5 * Math.sin(elapsed * 4.2);
    arrestRing.scale.setScalar(1 + p * 0.035);
    arrestRing.material.opacity = 0.45 + p * 0.4;
  }
}

function tick(now) {
  requestAnimationFrame(tick);
  const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
  lastTime = now;
  elapsed += dt;

  if (state.playing) {
    const speed = state.metrics.arrested ? 0.25 : 0.28;
    state.day += dt * speed;
    if (state.day >= state.metrics.maxReach) {
      state.day = state.metrics.maxReach;
      state.playing = false;
    }
    renderDayUI();
  }

  for (const group of Object.values(stageGroups)) {
    if (!group.visible) continue;
    group.rotation.y += dt * (state.playing ? 0.13 : 0.035);
    group.position.x = 0;
  }
  const current = stageGroups[state.stageIndex];
  if (current && state.metrics.arrested && state.stageIndex === 4) {
    current.position.x = Math.sin(elapsed * 28) * 0.0035;
  }
  embryoRoot.rotation.z = Math.sin(elapsed * 0.34) * 0.018;
  updateParticles(dt);
  controls.update();
  renderer.render(scene, camera);
}

function init() {
  renderEvidence();
  state.metrics = metricsFor();
  if (state.day > state.metrics.maxReach) state.day = state.metrics.maxReach;
  state.stageIndex = 0;
  applyEmbryoMix(state.day);
  renderExperimentUI();
  renderDayUI();
  resize();
  window.__oxidativeLab = state;
  window.__oxidativeLabScene = {
    renderer, scene, camera, controls, stageGroups, exposureParticles, rosParticles, lipidDrops,
    proteasomeGroup, ubTags, shieldRings, arrestRing, trajectorySeries, morphAt,
  };
  requestAnimationFrame(tick);
}

init();
