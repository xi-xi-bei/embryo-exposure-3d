import { EmbryoScene, getStageInfo } from './scene.js?v=0.11.7';

const DATA = window.EMBRYO3D_DATA;
const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => Array.from(root.querySelectorAll(s));
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const icon = (name) => `<i data-lucide="${name}"></i>`;
const drugById = Object.fromEntries(DATA.drugs.map((d) => [d.id, d]));
const recordById = Object.fromEntries(DATA.records.map((r) => [r.record_id, r]));
const ML_COLORS = ['#0f766e', '#b96d12', '#b23a48', '#5d7180', '#6b7f3a'];
const REGIMENS = window.EMBRYO3D_REGIMENS?.drugs || {};

const DIR_LABEL = {
  increased: '风险升高', decreased: '风险降低', no_significant_association: '没有明显关联', mixed: '研究结果不一致',
  reported: '只有描述性报告', insufficient: '证据不足',
};
const DIR_CLASS = { increased: 'inc', decreased: 'dec', no_significant_association: 'null', mixed: 'mix', reported: 'none', insufficient: 'none' };
const DIR_SYM = { increased: '▲', decreased: '▼', no_significant_association: '＝', mixed: '⚠', reported: '…', insufficient: '？' };
const LEVEL_SHORT = { A: '较高（A级）', B: '中等（B级）', 'B-': '有限（B-级）', C: '较低（C级）' };
const LEVEL_LONG = {
  A: '较高（A级：系统综述、Meta分析、随机试验或目标试验模拟）',
  B: '中等（B级：样本量≥1000的队列、病例对照或登记研究）',
  'B-': '有限（B-级：观察性研究，但样本量较小或未报告）',
  C: '较低（C级：病例报告、叙述性综述或药物警戒等）',
};
const DIR_PLAIN_SENTENCE = {
  increased: '研究观察到该结局的风险升高',
  decreased: '研究观察到该结局的风险降低',
  no_significant_association: '研究没有发现明显关联',
  mixed: '不同研究或亚组的结果不一致',
  reported: '研究只做了描述性报告，不能判断风险升高或降低',
  insufficient: '目前证据不足',
};
const WEIGHTS = { A: 3, B: 2, 'B-': 1.5, C: 1 };
const ORGAN_LIST = [
  ['all', '全部'], ['neural', '神经管'], ['heart', '心脏'], ['lungs', '肺'], ['limbs', '四肢'], ['face', '口面'],
  ['reproductive', '生殖系统'], ['urinary', '肾/泌尿'], ['abdomen', '腹壁'], ['placenta', '胎盘'], ['skeleton', '骨骼'], ['whole', '整体'],
];
const ORGAN_MIN_WEEK = { all: 0, whole: 0, neural: 3, heart: 3, lungs: 6, limbs: 4, face: 4, reproductive: 6, urinary: 4, abdomen: 4, placenta: 4, skeleton: 6 };
const WHOLE_OUTCOME_META = {
  birth_weight_growth: {
    title: '生长/出生体重',
    detail: '发育迟缓样生长受限或 SGA/LGA',
    short: '生长/体重',
  },
  miscarriage_stillbirth: {
    title: '流产/死胎/非活产',
    detail: '孕期不同阶段含义不同：早孕多为流产，孕20周后关注死胎',
    short: '流产/死胎',
  },
  preterm_birth: {
    title: '早产/分娩孕周',
    detail: '早产或分娩孕周提前/改变',
    short: '早产',
  },
  neonatal_outcomes: {
    title: '新生儿结局',
    detail: 'Apgar/NICU/呼吸等；本库未单列“胎儿窘迫”诊断',
    short: '新生儿适应',
  },
  congenital_malformation_overall: {
    title: '总体先天畸形',
    detail: '总体结构畸形；具体系统见其他信号',
    short: '总体畸形',
  },
  ectopic_pregnancy: {
    title: '异位妊娠',
    detail: '受精卵着床位置异常',
    short: '异位妊娠',
  },
  other: {
    title: '其他发育/健康结局',
    detail: '按原记录，可含胎儿窘迫、胎盘早剥等',
    short: '其他整体结局',
  },
};
const ORGAN_ZH = Object.fromEntries(ORGAN_LIST.filter(([k]) => k !== 'all'));
Object.values(DATA.outcomes).forEach((o) => { if (o.organZh && !ORGAN_ZH[o.organ]) ORGAN_ZH[o.organ] = o.organZh; });
function organLabel(organ, week = state.week) {
  const w = Number(week) || 0;
  if (organ === 'all') return '全部';
  if (organ === 'neural' || organ === 'brain') return w < 6.5 ? '神经管/神经褶' : w < 9 ? '脑泡/神经管原基' : '脑与脊髓（发育中）';
  if (organ === 'heart') return w < 6.5 ? '心管' : w < 9 ? '心管/原始心腔' : '心脏（发育中）';
  if (organ === 'lungs') return w < 7 ? '肺芽/呼吸原基' : '肺（发育中）';
  if (organ === 'limbs') return w < 7.5 ? '肢芽' : w < 9 ? '肢芽/软骨原基' : '四肢与骨骼（发育中）';
  if (organ === 'skeleton') return w < 9 ? '软骨原基' : '骨骼（发育中）';
  if (organ === 'face') return w < 9 ? '鳃弓/面突' : '口面（发育中）';
  if (organ === 'reproductive') return w < 9 ? '生殖结节/未分化生殖器' : '生殖系统（分化中）';
  if (organ === 'urinary') return w < 9 ? '肾原基/中肾' : '肾与泌尿（发育中）';
  if (organ === 'abdomen') return w < 9 ? '原始肠管/肝原基' : '腹壁与消化（发育中）';
  if (organ === 'placenta') return w < 9 ? '绒毛膜/早期胎盘' : '胎盘与脐带';
  if (organ === 'whole') return w < 9 ? '胚胎整体' : '胎儿整体';
  if (organ === 'postnatal') return '出生后神经发育随访';
  return ORGAN_ZH[organ] || organ;
}

const state = {
  tab: 'embryo', week: 5.6, drugId: 'apap', organFilter: 'all', playing: true, speed: 1, xray: false,
  scene: null, lastUIWeek: -999, lastEvidenceWeek: -999, lastStageKey: '', lastFrame: 0,
  exposure: { startWeek: 5.5, durationDays: 3, regimenId: 'short_standard' }, lastExposureKey: '',
  mlSelected: 'apap', profileLens: 'system', library: { drug: 'all', outcome: 'all', direction: 'all', query: '', selectedId: DATA.records[0]?.record_id || null },
  reverse: { week: 5.6, outcome: 'neural_tube_defects', direction: 'all', initialized: false },
};

const EMPTY_REGIMEN = {
  id: 'none', label: '仅观察自然发育', short: '未选择药物', doseText: '无',
  route: '无', frequency: '无', defaultStartWeek: 0, defaultDurationDays: 1,
  intensity: 0, profile: 'none', source: '', note: '选择药物后载入对应临床用药方案。',
};

function regimenListFor(drugId) {
  return REGIMENS[drugId]?.regimens || [];
}

function getRegimen(drugId, regimenId) {
  const list = regimenListFor(drugId);
  return list.find((r) => r.id === regimenId) || list[0] || EMPTY_REGIMEN;
}

function currentRegimen(s = state.exposure, drugId = state.drugId) {
  if (!drugId) return EMPTY_REGIMEN;
  return getRegimen(drugId, s.regimenId);
}

function resetExposureForDrug(drugId, { overrideStart = null, minDuration = null, jumpToStart = false } = {}) {
  if (!drugId) {
    state.exposure = { startWeek: 5.5, durationDays: 3, regimenId: 'short_standard' };
    syncScene(true);
    return;
  }
  const entry = REGIMENS[drugId];
  const reg = getRegimen(drugId, entry?.defaultId);
  state.exposure.regimenId = reg.id;
  state.exposure.startWeek = overrideStart == null ? reg.defaultStartWeek : overrideStart;
  state.exposure.durationDays = Math.max(minDuration == null ? 1 : minDuration, reg.defaultDurationDays);
  state.lastExposureKey = '';
  if (jumpToStart) {
    setPlaying(false);
    setWeek(state.exposure.startWeek, true);
    if (state.scene?.playAdministration) state.scene.playAdministration();
  } else {
    syncScene(true);
  }
}

function selectDrug(drugId, opts = {}) {
  state.drugId = drugId || null;
  if (drugId) state.mlSelected = drugId;
  state.organFilter = 'all';
  if (state.drugId) {
    renderDrugList();
    resetExposureForDrug(state.drugId, { jumpToStart: opts.jumpToStart !== false, overrideStart: opts.overrideStart, minDuration: opts.minDuration });
  } else {
    renderDrugList();
    resetExposureForDrug(null);
  }
}

function setExposureWindow(startWeek, durationDays, { jump = false, burst = false, force = false } = {}) {
  const nextStart = Math.max(0, Math.min(40, Math.round((Number(startWeek) || 0) * 2) / 2));
  const nextDuration = Math.max(1, Math.min(280, Math.round(Number(durationDays) || 1)));
  state.exposure.startWeek = nextStart;
  state.exposure.durationDays = nextDuration;
  state.lastExposureKey = '';
  if (jump) {
    setPlaying(false);
    setWeek(nextStart, true);
    if (burst && state.scene && exposureActiveAt(state.week)) state.scene.triggerExposurePulse(1);
  } else {
    syncScene(force);
  }
}

function playAdministrationDemo({ jump = true } = {}) {
  if (!state.drugId) return false;
  setPlaying(false);
  if (jump) {
    setExposureWindow(state.exposure.startWeek, state.exposure.durationDays, { jump: true, burst: false, force: true });
  } else {
    syncScene(true);
  }
  if (state.scene?.playAdministration) state.scene.playAdministration();
  return true;
}

function refreshIcons() {
  if (window.lucide && typeof window.lucide.createIcons === 'function') {
    try { window.lucide.createIcons(); } catch {}
  }
}

function dirPill(direction) {
  return `<span class="dir-pill ${DIR_CLASS[direction] || 'none'}"><span class="dir-sym">${DIR_SYM[direction] || '•'}</span>${esc(DIR_LABEL[direction] || direction)}</span>`;
}

function recordSummaryHtml(r, { showWindow = false } = {}) {
  return `<button class="ev-record" data-record="${esc(r.record_id)}">
    <div class="rec-top"><span class="rec-outcome">${esc(r.outcome_zh)}</span>${dirPill(r.direction)}</div>
    <p class="rec-plain">${esc(DIR_PLAIN_SENTENCE[r.direction] || '研究结果见详情')}。证据可信度：<strong>${esc(LEVEL_SHORT[r.evidence_level] || r.evidence_level)}</strong>。</p>
    <div class="rec-meta">${showWindow ? `研究时段：${esc(r.exposure_window)} · ` : ''}${esc(r.year)}年 · 点击查看详情</div>
  </button>`;
}

// ---------- Exposure scenario (literature-grounded, not PK/PD prediction) ----------
function exposureEndWeek() {
  return Math.min(40, state.exposure.startWeek + state.exposure.durationDays / 7);
}
function exposureActiveAt(week) {
  return !!state.drugId && week >= state.exposure.startWeek - 0.02 && week <= exposureEndWeek() + 0.02;
}
function exposureIntensity() {
  const reg = currentRegimen();
  return Math.round(Math.max(0, Math.min(100, Number(reg.intensity) || 0)));
}
function conditionMet(r, s = state.exposure) {
  const reg = currentRegimen(s);
  if (r.drug_id === 'apap') {
    if (r.pmid === '37431475' && />=\s*29\s*days/i.test(r.effect)) return s.durationDays >= 29;
    if (r.pmid === '24163279' && />\s*28\s*days/i.test(r.effect)) return s.durationDays >= 28;
    if (r.pmid === '20805751' && />\s*4\s*weeks|weeks 8-14/i.test(r.effect)) return s.durationDays >= 28;
  }
  if (r.drug_id === 'coc') {
    if (r.pmid === '7597655') {
      if (/>\s*4\s*weeks/i.test(r.effect)) return s.startWeek >= 3 && s.durationDays >= 28;
      if (/OC use after conception/i.test(r.effect)) return s.startWeek >= 3;
    }
    if (r.pmid === '7750279') return reg.profile === 'historical_high';
  }
  if (r.drug_id === 'ritodrine' && r.pmid === '29289935') return ['iv_continuous', 'oral_history'].includes(reg.profile) || s.durationDays >= 14;
  if (r.drug_id === 'bpg') {
    const late = (r.pmid === '33109116' && /Third- vs first/i.test(r.effect)) || (r.pmid === '28444157' && /Early vs late BPG/i.test(r.effect)) || (r.pmid === '41671009' && /third trimester/i.test(r.effect));
    if (late) return s.startWeek >= 28;
  }
  if (r.drug_id === 'magnesium' && ['cerebral_palsy', 'neurodevelopment_other'].includes(r.outcome_key) && ['38830233', '19461430', '26735551', '37391507', '27453378', '29510423', '31809499'].includes(r.pmid)) return s.startWeek < 34;
  return true;
}
function scenarioTriggers() {
  const id = state.drugId, s = state.exposure, out = [];
  if (!id) return out;
  const reg = currentRegimen();
  const noDose = () => out.push({ tone: 'muted', text: `当前方案「${reg.label}」：文献未提供可合并的剂量—反应数据；切换方案只改变动画演示强度，不虚构效应方向。` });
  if (id === 'apap') {
    if (s.durationDays >= 28) out.push({ tone: 'warn', text: '长疗程（≥28 天）触发：神经发育（>28 天）与隐睾（>4 周，孕 8–14 周）长期使用信号；短期使用（1–27 天）的弱信号仍保留。' });
    else out.push({ tone: 'muted', text: '短疗程（<28 天）：长疗程（≥28 天）神经发育/隐睾信号未触发。' });
    out.push({ tone: 'muted', text: '总体先天畸形：倾向评分匹配后 aRR 1.04（0.98–1.10），无显著增加；未见可靠剂量—反应。' });
    if (s.startWeek >= 3 && s.startWeek < 6 && s.durationDays < 14) out.push({ tone: 'muted', text: '神经管缺陷的“风险降低”来自伴发热/感染的亚组（aOR 0.35），不能解读为 APAP 直接保护神经管。' });
  } else if (id === 'coc') {
    if (reg.profile === 'historical_high') out.push({ tone: 'warn', text: '历史高剂量制剂触发：终端横向肢体缺陷 aOR 1.9（1.1–3.4）；现代低剂量制剂风险显著更低。' });
    else out.push({ tone: 'muted', text: '当前现代低剂量方案：历史高剂量制剂的肢体缺陷信号未触发。' });
    if (s.startWeek >= 3 && s.durationDays >= 28) out.push({ tone: 'warn', text: '受孕后持续使用 >4 周触发：先天性泌尿道畸形 OR 8.0。' });
    else if (s.startWeek >= 3) out.push({ tone: 'warn', text: '受孕后继续使用触发：先天性泌尿道畸形 OR 4.8（1.6–14.1）。' });
    else out.push({ tone: 'muted', text: '孕前/围受孕开始：受孕后持续使用（泌尿/腹壁畸形）信号未触发。' });
  } else if (id === 'ritodrine') {
    if (['iv_continuous', 'oral_history'].includes(reg.profile) || s.durationDays >= 14) out.push({ tone: 'warn', text: '静脉持续输注或历史长疗程（≥14 天）触发：母体肺水肿剂量相关信号（双胎每单位 aOR 1.02；切点约 1872 mg）。' });
    else out.push({ tone: 'muted', text: '当前短程/非持续方案未触发母体肺水肿剂量信号。' });
    out.push({ tone: 'muted', text: '新生儿低血糖与母婴联用硫酸镁的高钾信号来自总体暴露记录，不随剂量分级改变。' });
  } else if (id === 'bpg') {
    if (s.startWeek >= 28) out.push({ tone: 'warn', text: '孕晚期启动（≥28 周）：触发晚期治疗相关死胎/先天性梅毒/早产风险信号（孕晚期 vs 孕早期死胎 aOR 4.48）。' });
    else out.push({ tone: 'teal', text: '孕 28 周前启动：处于保护性治疗窗口（早期 BPG 显著降低先天性梅毒、死胎、早产、低出生体重）。' });
    out.push({ tone: 'muted', text: '单剂 vs 三剂 BPG 的 RCT 显示血清学与新生儿结局无差异；关键变量是治疗时机与充分性。' });
  } else if (id === 'magnesium') {
    if (s.startWeek < 34) out.push({ tone: 'teal', text: '早产前（<34 周）神经保护窗口：触发产前神经保护证据（脑瘫 RR 0.71、死亡/脑瘫 RR 0.87；属于出生后随访结局，不定位到早期胚胎脑结构）。' });
    else out.push({ tone: 'muted', text: '≥34 周启动：不触发 <34 周神经保护证据（脑瘫保护证据主要来自 <34 周）。' });
    out.push({ tone: 'muted', text: '剂量/频率无可靠胚胎剂量—反应；母体停药级副作用与给药强度相关，需监测。' });
  } else if (id === 'progesterone') {
    out.push({ tone: 'muted', text: `当前方案「${reg.label}」：疗效主要取决于适应人群（短宫颈/高危单胎可能获益；双胎与早产临产多无效）；本库无可靠剂量—反应数据。` });
  } else if (id === 'insulin') {
    out.push({ tone: 'muted', text: `当前方案「${reg.label}」：胰岛素剂量不是畸形风险的可靠代理；围受孕血糖控制才是主要驱动（HbA1c >7% 畸形率 12.6% vs 2.7%）。` });
    out.push({ tone: 'muted', text: '不同胰岛素方案/类型与巨大儿、新生儿低血糖、NICU 风险相关；具体剂量需按体重和血糖滴定，不存在固定“高/中/低”风险分级。' });
  } else {
    noDose();
  }
  return out;
}
function scenarioSummary() {
  const s = state.exposure;
  const regimen = currentRegimen();
  return {
    startWeek: s.startWeek, endWeek: exposureEndWeek(), durationDays: s.durationDays,
    regimen, regimenId: regimen.id, intensity: exposureIntensity(),
    active: exposureActiveAt(state.week), triggers: scenarioTriggers(),
  };
}

// ---------- Evidence aggregation ----------
function recordsAtWeek(drugId, week) {
  return DATA.records.filter((r) => r.drug_id === drugId && week >= r.weeks[0] - 0.02 && week <= r.weeks[1] + 0.02 && conditionMet(r));
}
function aggregateOrgan(records) {
  const map = new Map();
  for (const r of records) {
    if (!map.has(r.organ)) map.set(r.organ, { organ: r.organ, records: [], inc: 0, dec: 0, nul: 0, mix: 0, desc: 0, maxLevel: 'C' });
    const g = map.get(r.organ);
    g.records.push(r);
    const w = WEIGHTS[r.evidence_level] || 1;
    if (r.direction === 'increased') g.inc += w;
    else if (r.direction === 'decreased') g.dec += w;
    else if (r.direction === 'no_significant_association') g.nul += w;
    else if (r.direction === 'mixed') g.mix += w;
    else g.desc += w;
    if (w > (WEIGHTS[g.maxLevel] || 1)) g.maxLevel = r.evidence_level;
  }
  for (const g of map.values()) {
    if (g.mix > 0 || (g.inc > 0 && g.dec > 0)) g.direction = 'mixed';
    else if (g.inc > 0 && g.inc >= g.dec && g.inc >= g.nul) g.direction = 'increased';
    else if (g.dec > 0 && g.dec >= g.inc && g.dec >= g.nul) g.direction = 'decreased';
    else if (g.nul > 0) g.direction = 'no_significant_association';
    else g.direction = 'insufficient';
    g.weight = g.inc + g.dec + g.nul + g.mix + g.desc;
  }
  return map;
}
function aggregateWholeOutcomes(records) {
  const byOutcome = new Map();
  for (const r of records) {
    if (r.organ !== 'whole') continue;
    if (!byOutcome.has(r.outcome_key)) byOutcome.set(r.outcome_key, []);
    byOutcome.get(r.outcome_key).push(r);
  }
  return [...byOutcome.entries()].map(([outcomeKey, recs]) => {
    const summary = aggregateRecordDirections(recs);
    const outcome = DATA.outcomes[outcomeKey] || {};
    const meta = WHOLE_OUTCOME_META[outcomeKey] || {
      title: outcome.zh || outcomeKey,
      detail: '按原记录显示整体/胎儿影响',
      short: outcome.short || outcome.zh || outcomeKey,
    };
    return {
      organ: 'whole', outcomeKey, outcome, meta,
      records: recs, summary,
      direction: summary.direction, weight: summary.weight, maxLevel: summary.maxLevel,
    };
  }).sort((a, b) => b.weight - a.weight || b.records.length - a.records.length);
}
function computeEvidence() {
  const exp = scenarioSummary();
  if (!state.drugId) return { records: [], groups: new Map(), wholeOutcomes: [], other: [], followup: [], exposure: exp };
  const all = recordsAtWeek(state.drugId, state.week).sort((a, b) => (WEIGHTS[b.evidence_level] || 1) - (WEIGHTS[a.evidence_level] || 1));
  const followup = exp.active ? all.filter((r) => r.organ === 'postnatal') : [];
  const records = all.filter((r) => r.organ !== 'postnatal');
  const groups = exp.active ? aggregateOrgan(records) : new Map();
  const wholeOutcomes = exp.active ? aggregateWholeOutcomes(records) : [];
  const other = DATA.records.filter((r) => r.drug_id === state.drugId && r.organ !== 'postnatal' && conditionMet(r) && !(state.week >= r.weeks[0] - 0.02 && state.week <= r.weeks[1] + 0.02))
    .sort((a, b) => (WEIGHTS[b.evidence_level] || 1) - (WEIGHTS[a.evidence_level] || 1));
  return { records, groups, wholeOutcomes, other, followup, exposure: exp };
}

// ---------- Drug list / organ chips ----------
function renderDrugList() {
  const cats = [...new Set(DATA.drugs.map((d) => d.category))];
  let html = '';
  for (const cat of cats) {
    const items = DATA.drugs.filter((d) => d.category === cat);
    html += `<div class="drug-group"><div class="drug-group-title">${esc(cat)}</div>`;
    for (const d of items) {
      html += `<button class="drug-btn ${state.drugId === d.id ? 'active' : ''}" data-drug="${esc(d.id)}" title="${esc(d.verdict)}"><span class="dname">${esc(d.zh)}</span><span class="dcount">${d.records}</span></button>`;
    }
    html += '</div>';
  }
  $('#drugList').innerHTML = html;
  const clearBtn = $('[data-action="clear-drug"]');
  if (clearBtn) clearBtn.classList.toggle('active', !state.drugId);
  if (window.innerWidth <= 1020) {
    const list = $('#drugList'), active = $('.drug-btn.active', list);
    if (list && active) list.scrollLeft = Math.max(0, active.offsetLeft - list.offsetLeft - 24);
  }
  refreshIcons();
}
function renderOrganChips() {
  $('#organChips').innerHTML = ORGAN_LIST.map(([key, label]) => `<button class="organ-chip ${state.organFilter === key ? 'active' : ''}" data-organ="${esc(key)}">${esc(label)}</button>`).join('');
}

// ---------- Stage + scene sync ----------
function updateStageLabels() {
  const info = getStageInfo(state.week);
  $('#weekBig').innerHTML = `${state.week.toFixed(1)}<span>周</span>`;
  $('#stagePhase').textContent = info.phase;
  $('#stageCarnegie').textContent = info.carnegie;
  $('#stageEvent').textContent = info.event;
  const slider = $('#weekSlider');
  slider.value = String(state.week);
  slider.style.setProperty('--pct', `${(state.week / 40) * 100}%`);
}

function syncScene(forceEvidence = false) {
  updateStageLabels();
  updateExposureUI();
  const availableOrgans = ORGAN_LIST.filter(([key]) => state.week >= (ORGAN_MIN_WEEK[key] ?? 0)).map(([key]) => key);
  if (state.organFilter !== 'all' && !availableOrgans.includes(state.organFilter)) state.organFilter = 'all';
  const ev = computeEvidence();
  const highlights = {};
  if (ev.exposure.active) for (const [organ, g] of ev.groups) highlights[organ] = { direction: g.direction, count: g.records.length, strength: g.weight };
  if (state.drugId === 'bpg' && ev.exposure.active && state.exposure.startWeek >= 28) {
    for (const organ of ['placenta', 'whole']) {
      const prev = highlights[organ] || { count: 0, strength: 0 };
      highlights[organ] = { ...prev, direction: 'mixed' };
    }
  }
  if (ev.exposure.active && (ev.wholeOutcomes || []).length) {
    const topWhole = ev.wholeOutcomes[0];
    const prev = highlights.whole || { direction: topWhole.direction, count: topWhole.records.length, strength: topWhole.weight };
    highlights.whole = { ...prev, label: `整体影响：${topWhole.meta.short}等 · 见文字提示` };
  }
  if (state.organFilter !== 'all' && !highlights[state.organFilter]) highlights[state.organFilter] = { direction: 'none', count: 0, neutral: true };
  const dirPriority = { mixed: 4, increased: 3, decreased: 2, no_significant_association: 1, insufficient: 0, none: 0 };
  const dominant = Object.entries(highlights)
    .filter(([, h]) => h && !h.neutral)
    .sort((a, b) => (dirPriority[b[1].direction] || 0) - (dirPriority[a[1].direction] || 0))[0];
  const signalDirection = dominant ? dominant[1].direction : 'none';
  if (state.scene) {
    state.scene.setWeek(state.week);
    state.scene.setExposure(ev.exposure.active, ev.exposure.intensity, signalDirection);
    state.scene.setHighlights(highlights, state.organFilter !== 'all' ? state.organFilter : null);
  }
  updateExposureStage(ev.exposure, signalDirection);
  updateWholeImpactOverlay(ev);
  if (forceEvidence || Math.abs(state.week - state.lastEvidenceWeek) >= 0.15) {
    state.lastEvidenceWeek = state.week;
    renderEvidencePanel(ev);
    renderOrganChipsWithSignals(ev);
  }
}

function updateExposureUI(force = false) {
  const active = exposureActiveAt(state.week);
  const key = `${state.exposure.startWeek}|${state.exposure.durationDays}|${state.exposure.regimenId}|${state.drugId}|${active}`;
  if (!force && key === state.lastExposureKey) return;
  state.lastExposureKey = key;
  const exp = scenarioSummary();
  const reg = exp.regimen;
  const start = $('#doseStart'), days = $('#doseDays');
  if (start) start.value = String(state.exposure.startWeek);
  if (days) days.value = String(state.exposure.durationDays);
  $('#doseStartVal').textContent = `${state.exposure.startWeek.toFixed(1)} 周`;
  $('#doseDaysVal').textContent = `${state.exposure.durationDays} 天`;
  const select = $('#regimenSelect');
  if (select) {
    const list = regimenListFor(state.drugId);
    select.disabled = !state.drugId || !list.length;
    select.innerHTML = state.drugId
      ? list.map((r) => `<option value="${esc(r.id)}" ${r.id === reg.id ? 'selected' : ''}>${esc(r.label)}</option>`).join('')
      : '<option value="none">仅观察自然发育</option>';
    select.value = state.drugId ? reg.id : 'none';
  }
  const adminBtn = $('#btnAdminister');
  if (adminBtn) {
    adminBtn.disabled = !state.drugId;
    adminBtn.title = state.drugId
      ? `跳到孕 ${exp.startWeek.toFixed(1)} 周并播放「${reg.short}」给药演示`
      : '请先选择药物';
  }
  const detail = $('#regimenDetail');
  if (detail) {
    detail.innerHTML = state.drugId
      ? `<div class="regimen-dose">${esc(reg.doseText)}</div>
         <div class="regimen-meta">${esc(reg.route)} · ${esc(reg.frequency)} · 默认孕 ${Number(reg.defaultStartWeek).toFixed(1)} 周起 / ${esc(reg.defaultDurationDays)} 天</div>
         <div class="regimen-note">${esc(reg.note)}${reg.source ? ` <span>依据：${esc(reg.source)}</span>` : ''}</div>`
      : '<div class="regimen-note">选择左侧药物后，这里显示该药的临床用药方案与依据。</div>';
  }
  $('#intensityFill').style.width = `${exp.intensity}%`;
  $('#intensityVal').textContent = String(exp.intensity);
  const band = $('#timelineBand');
  if (band) {
    const left = (exp.startWeek / 40) * 100;
    const width = Math.max(1.2, ((exp.endWeek - exp.startWeek) / 40) * 100);
    band.style.left = `${left}%`;
    band.style.width = `${width}%`;
  }
  const rail = $('#stageDoseRail');
  const handleStart = $('#doseHandleStart'), handleEnd = $('#doseHandleEnd');
  const startPct = Math.max(0, Math.min(100, (exp.startWeek / 40) * 100));
  const endPct = Math.max(0, Math.min(100, (exp.endWeek / 40) * 100));
  if (handleStart) handleStart.style.left = `${startPct}%`;
  if (handleEnd) handleEnd.style.left = `${endPct}%`;
  if (rail) rail.classList.toggle('disabled', !state.drugId);
  $$('.dose-period-btn').forEach((b) => {
    b.disabled = !state.drugId;
    const target = Number(b.dataset.dosePeriod) || 0;
    b.classList.toggle('active', !!state.drugId && Math.abs(state.exposure.startWeek - target) < 0.26);
  });
  const stageDoseLabel = $('#stageDoseLabel');
  if (stageDoseLabel) {
    stageDoseLabel.textContent = state.drugId
      ? `孕 ${exp.startWeek.toFixed(1)}–${exp.endWeek.toFixed(1)} 周 · ${reg.short}`
      : '选择药物后可拖动给药窗口';
  }
  const triggers = exp.triggers.map((t) => `<div class="trigger ${t.tone === 'warn' ? 'warn' : t.tone === 'muted' ? 'muted-trigger' : ''}">${esc(t.text)}</div>`).join('');
  $('#doseSummary').innerHTML = `<div><span class="dose-window">给药窗口：孕 ${exp.startWeek.toFixed(1)} → ${exp.endWeek.toFixed(1)} 周</span> · 持续 ${exp.durationDays} 天 · ${esc(reg.short)} · ${exp.active ? '当前孕周在窗口内' : '当前孕周不在窗口内'}</div>${triggers}`;
}

function updateExposureStage(exp, direction) {
  const wrap = $('#stageWrap'), badge = $('#stageExposureBadge');
  if (!wrap || !badge) return;
  wrap.classList.toggle('is-exposed', !!exp.active);
  wrap.dataset.signal = direction || 'none';
  if (!exp.active) {
    badge.classList.remove('show');
    badge.innerHTML = '';
    return;
  }
  const dirLabel = { increased: '风险升高', decreased: '风险降低', mixed: '研究结果不一致', no_significant_association: '没有明显关联', none: '仅显示给药' }[direction] || '仅显示给药';
  badge.innerHTML = `<span class="exposure-badge-dot"></span><strong>给药生效</strong><span>${esc(exp.regimen.short)} · 动画强度 ${exp.intensity}/100 · ${esc(dirLabel)}</span>`;
  badge.classList.add('show');
}

function updateWholeImpactOverlay(ev) {
  const el = $('#stageWholeImpact');
  if (!el) return;
  const list = ev.exposure.active ? (ev.wholeOutcomes || []) : [];
  if (!list.length) {
    el.classList.remove('show');
    el.innerHTML = '';
    return;
  }
  const rows = list.slice(0, 3).map((o) => `<div class="whole-impact-row">
      <span class="whole-impact-name">${esc(o.meta.title)}</span>
      ${dirPill(o.direction)}
      <span class="whole-impact-count">${o.records.length} 条</span>
    </div>`).join('');
  const detail = list.slice(0, 2).map((o) => `${o.meta.short}：${o.meta.detail}`).join('；');
  el.innerHTML = `<div class="whole-impact-head"><strong>整体 / 胎儿整体影响</strong><span>文字提示</span></div>
    <div class="whole-impact-list">${rows}</div>
    <p class="whole-impact-note">${esc(detail)}。动画不模拟胎儿缩小或消失，避免把文献关联误读为个体结局。</p>`;
  el.classList.add('show');
}

function renderCallouts(callouts) {
  const layer = $('#organCallouts');
  if (!layer) return;
  const sym = { increased: '▲', decreased: '▼', mixed: '⚠', none: '◎', no_significant_association: '＝' };
  layer.innerHTML = (callouts || []).map((c) => `<div class="organ-callout" data-dir="${esc(c.direction)}" style="left:${Math.round(c.x)}px;top:${Math.round(c.y)}px"><span class="csym">${sym[c.direction] || '•'}</span><span>${esc(c.label)}</span></div>`).join('');
}

function renderOrganChipsWithSignals(ev) {
  const organGroups = ev.groups;
  const visible = ORGAN_LIST.filter(([key]) => state.week >= (ORGAN_MIN_WEEK[key] ?? 0));
  $('#organChips').innerHTML = visible.map(([key]) => {
    const label = organLabel(key, state.week);
    let cls = 'organ-chip' + (state.organFilter === key ? ' active' : '');
    let mark = '';
    if (key !== 'all' && organGroups.has(key)) {
      const g = organGroups.get(key);
      const clsMap = { increased: 'inc', decreased: 'dec', mixed: 'mix', no_significant_association: 'null' };
      const sym = DIR_SYM[g.direction] || '';
      if (sym && clsMap[g.direction]) mark = `<span class="chip-sym ${clsMap[g.direction]}">${sym}</span>`;
    }
    return `<button class="${cls}" data-organ="${esc(key)}">${mark}${esc(label)}</button>`;
  }).join('');
}

function renderEvidencePanel(ev) {
  const panel = $('#evidencePanel');
  const info = getStageInfo(state.week);
  if (!state.drugId) {
    panel.innerHTML = `<div class="ev-head"><div><h2>仅观察胚胎发育</h2><p class="ev-sub">从左侧选择药物，叠加该孕周的研究提示</p></div><div class="ev-week">孕 ${state.week.toFixed(1)} 周</div></div>
      <div class="ev-quick-actions"><button class="mini-btn" data-action="reverse-from-context">${icon('undo-2')}按后果找药</button></div>
      <div class="ev-verdict"><strong>${esc(info.phase)}</strong><br/>${esc(info.event)}</div>
      <div class="ev-section"><h3>发育时间轴</h3><div class="mech-block">
        <span><strong>0–3 周</strong> 受精、卵裂、囊胚着床</span>
        <span><strong>3–5 周</strong> 神经管闭合，心管搏动</span>
        <span><strong>4–8 周</strong> 器官发生：心脏、四肢、口面、生殖泌尿、腹壁</span>
        <span><strong>9–40 周</strong> 胎儿生长、神经发育、分娩准备</span>
      </div></div>
      <div class="ev-section"><h3>早期胚胎真实结构</h3><p class="note-mini">第 0–2 周只有受精卵、卵裂球、囊胚与着床结构；第 3–8 周是神经管/神经褶、心管、体节、原始肠管、肝/肺/肾原基、鳃弓/面突与肢芽，<strong>没有成熟大脑或内脏</strong>。默认显示胚胎外观；点击舞台右上角“透视”才查看内部原基。ASD/ADHD/脑瘫属于出生后随访结局，不定位到早期胚胎结构。</p></div>
      <div class="ev-section"><h3>怎么看</h3><div class="mech-block">
        <span><strong>① 选药</strong> 在左侧点一种药。</span>
        <span><strong>② 看时间</strong> 拖动孕周，胚胎会变化；底部给药窗决定药在哪个阶段生效。</span>
        <span><strong>③ 看符号</strong> ▲风险升高、▼风险降低、＝没有明显关联、⚠结果不一致。</span>
      </div></div>
      <div class="ev-section"><h3>药物画像</h3><p class="note-mini">按“影响哪些方面、主要涉及哪段孕期、研究可靠程度”三种简单角度查看 14 种药。</p><button class="btn btn-full" data-action="goto-ml">${icon('layout-grid')}查看药物画像</button></div>`;
    refreshIcons();
    return;
  }
  const d = drugById[state.drugId];
  const exp = ev.exposure;
  const timingAlert = state.drugId === 'bpg' && exp.active && state.exposure.startWeek >= 28;
  const wholeSignals = (ev.wholeOutcomes || []).map((o) => ({
    organ: 'whole', isWholeOutcome: true, outcomeKey: o.outcomeKey,
    label: o.meta.title, detail: o.meta.detail,
    direction: timingAlert ? 'mixed' : o.direction,
    records: o.records, maxLevel: o.maxLevel, weight: o.weight,
  }));
  const organGroups = [...ev.groups.values()]
    .filter((g) => g.organ !== 'whole')
    .map((g) => (timingAlert && g.organ === 'placenta' ? { ...g, direction: 'mixed' } : g))
    .sort((a, b) => b.weight - a.weight);
  const groups = [...wholeSignals, ...organGroups].sort((a, b) => b.weight - a.weight || b.records.length - a.records.length);
  const signalHtml = !exp.active
    ? `<div class="ev-empty">这个孕周不在给药窗口（${exp.startWeek.toFixed(1)}–${exp.endWeek.toFixed(1)} 周）内：3D 只显示自然发育。</div>`
    : (groups.length
      ? groups.slice(0, 7).map((g) => `<div class="signal-row"><span><strong>${g.isWholeOutcome ? `整体 · ${esc(g.label)}` : esc(organLabel(g.organ, state.week))}</strong> · ${g.records.length} 条研究记录 · 可信度${esc(LEVEL_SHORT[g.maxLevel] || g.maxLevel)}</span>${dirPill(g.direction)}</div>`).join('')
      : `<div class="ev-empty">这个孕周在给药窗口内，但暂时没有直接对应的研究结论；下方显示该药其他时段的研究。</div>`);
  const wholeNote = exp.active && wholeSignals.length
    ? `<p class="note-mini">“整体”信号按具体结局拆开：${wholeSignals.slice(0, 3).map((g) => `${esc(g.label)}（${esc(g.detail)}）`).join('；')}。3D 不模拟胎儿缩小或消失，改用舞台下方独立文字条。</p>`
    : '';
  const recHtml = ev.records.length ? ev.records.slice(0, 5).map((r) => recordSummaryHtml(r)).join('') : '';
  const otherHtml = exp.active && ev.records.length < 3 && ev.other.length
    ? `<div class="ev-section"><h3>其他孕期时段的相关研究</h3>${ev.other.slice(0, 3).map((r) => recordSummaryHtml(r, { showWindow: true })).join('')}</div>`
    : '';
  const followup = ev.followup || [];
  const followupHtml = exp.active && followup.length
    ? `<div class="ev-section"><h3>孩子出生后的神经发育研究（${followup.length}）</h3><p class="note-mini">这些结果来自儿童期随访，不会在早期胚胎上标出位置。</p>${followup.slice(0, 5).map((r) => recordSummaryHtml(r)).join('')}</div>`
    : '';
  const mechList = (d.mechanisms || []).slice(0, 2).map((m) => `<span><strong>${esc(m.targetName)}</strong> — ${esc(m.mechanismOfAction)}（${esc(m.actionType)}）</span>`).join('');
  const genes = (d.target_genes || []).slice(0, 8).join(', ');
  const enrich = (d.enrichment || []).slice(0, 2).map((t) => `<span>• ${esc(t.description)} <span class="muted">(FDR ${esc(t.fdr)})</span></span>`).join('');
  const exposureBanner = exp.active
    ? `<div class="exposure-banner active">${icon('syringe')}<span><strong>正在模拟给药：</strong>孕 ${exp.startWeek.toFixed(1)}–${exp.endWeek.toFixed(1)} 周 · ${esc(exp.regimen.short)} · 动画强度 ${exp.intensity}/100</span></div>`
    : `<div class="exposure-banner inactive">${icon('clock')}<span><strong>这个孕周没有模拟给药：</strong>给药窗为孕 ${exp.startWeek.toFixed(1)}–${exp.endWeek.toFixed(1)} 周，3D 暂不激活药物提示。</span><button class="mini-btn" data-action="dose-now">在当前孕周开始</button></div>`;
  const timingAlertHtml = timingAlert
    ? `<div class="exposure-banner timing-alert">${icon('triangle-alert')}<span><strong>需要注意给药时机：</strong>孕晚期才用苄星青霉素，相比未治疗仍有获益，但比孕早期治疗更容易出现死胎或先天性梅毒；所以 3D 把胎盘/整体标成“结果不一致”。</span></div>`
    : '';
  panel.innerHTML = `<div class="ev-head"><div><h2>${esc(d.zh)}</h2><p class="ev-sub">${esc(d.en)} · ${esc(d.category)}</p></div><div class="ev-week">孕 ${state.week.toFixed(1)} 周<br/>${ev.records.length} 条研究记录</div></div>
    <div class="ev-quick-actions"><button class="mini-btn" data-action="reverse-from-context">${icon('undo-2')}按后果找药</button></div>
    <div class="ev-verdict"><span class="verdict-label">一句话结论</span>${esc(d.verdict)}</div>
    ${exposureBanner}
    ${timingAlertHtml}
    <div class="ev-section"><h3>这个孕周的研究提示${exp.active ? '' : '（尚未开始模拟给药）'}</h3><div class="signal-list">${signalHtml}</div>${wholeNote}</div>
    <div class="ev-section"><h3>${exp.active ? '与当前给药时段相关的研究' : '当前没有激活研究提示'}（${exp.active ? ev.records.length : 0}）</h3>${exp.active ? (recHtml || '<div class="ev-empty">暂无直接对应的研究；可以把时间轴移到其他孕周。</div>') : '<div class="ev-empty">这个孕周不在给药窗内，所以暂不显示这一时段的研究。点击上方“在当前孕周开始”，或把时间轴移到给药窗内。</div>'}</div>
    ${followupHtml}
    ${otherHtml}
    <details class="ev-details"><summary>专业信息：作用机制、基因与计算假设（供研究者展开）</summary>
      <div class="mech-block">
        ${mechList || '<span>该药主要作用于病原体/离子生理机制，无直接人类靶点映射。</span>'}
        ${genes ? `<span><strong>映射基因：</strong>${esc(genes)}</span>` : ''}
        ${enrich ? `<span><strong>STRING 发育相关富集：</strong>${enrich}</span>` : ''}
      </div><p class="note-mini">这些只是机制线索，不能直接当作胚胎发育毒性或个人风险。</p>
    </details>
    <div class="ev-section ev-public-actions"><button class="btn btn-full" data-action="goto-ml">${icon('layout-grid')}查看该药的药物画像</button>
      <button class="btn btn-primary btn-full" data-action="library-for-drug" data-drug="${esc(d.id)}">${icon('database')}查看该药全部 ${d.records} 条研究记录</button></div>`;
  refreshIcons();
}

// ---------- Record modal ----------
function openRecordModal(r) {
  if (!r) return;
  const drug = drugById[r.drug_id];
  $('#modalBody').innerHTML = `<h2>${esc(r.record_id)} · ${esc(r.drug_zh)} × ${esc(r.outcome_zh)}</h2>
    <div class="flex">${dirPill(r.direction)}<span class="dir-pill none">证据等级 ${esc(r.evidence_level)}</span><span class="dir-pill none">${esc(r.year)} · ${esc(r.journal)}</span></div>
    <div class="ev-verdict"><span class="verdict-label">白话结论</span>${esc(DIR_PLAIN_SENTENCE[r.direction] || '研究结果见下方原文')}。证据可信度：${esc(LEVEL_LONG[r.evidence_level] || r.evidence_level)}。</div>
    <h3 class="modal-section-title">原始研究结果</h3>
    <div class="ev-verdict original-effect">${esc(r.effect)}</div>
    <dl class="kv"><dt>研究时段</dt><dd>${esc(r.exposure_window)}</dd><dt>人群/地区</dt><dd>${esc(r.population)}</dd><dt>样本量/研究数</dt><dd>${esc(r.sample_size)}</dd><dt>研究类型</dt><dd>${esc(r.study_design)}</dd><dt>第一作者</dt><dd>${esc(r.first_author || 'NR')}</dd><dt>备注/判读</dt><dd>${esc(r.note || '无额外备注；请结合证据等级与设计判读。')}</dd></dl>
    ${r.evidence_quote ? `<div class="quote">摘要原句：“${esc(r.evidence_quote)}”</div>` : ''}
    <p class="meta" style="margin-top:10px">来源：PMID <a href="https://pubmed.ncbi.nlm.nih.gov/${esc(r.pmid)}/" target="_blank" rel="noopener">${esc(r.pmid)}</a> · ${esc(r.title || '')}</p>
    ${drug ? `<p class="note-mini">${esc(drug.verdict)}</p>` : ''}`;
  $('#modal').classList.remove('hidden');
  refreshIcons();
}

function openGuideModal() {
  openTextModal(`<h2>怎么看这个页面</h2>
    <div class="guide-grid">
      <section class="guide-card"><h3>先看三个符号</h3>
        <p><strong>▲ 风险升高</strong>：研究里出现该结局的风险更高。</p>
        <p><strong>▼ 风险降低</strong>：研究里出现该结局的风险更低。</p>
        <p><strong>＝ 没有明显关联</strong>：研究没有发现明显差异。</p>
        <p><strong>⚠ 结果不一致</strong>：不同研究或不同人群的结论不一样。</p>
      </section>
      <section class="guide-card guide-highlight"><h3>“风险降低”不是两个意思</h3>
        <p>以前写的“保护/降低”容易让人误解；它其实只是数据里的一个方向：<strong>decreased</strong>，意思是与对照组相比，研究里出现这个结局的人更少。</p>
        <p>对治疗药，它也可能代表“治疗获益”，不等于药物对每个胎儿都有保护作用，更不能当作自行用药或预防处方。</p>
      </section>
      <section class="guide-card"><h3>时间轴和给药窗</h3>
        <p>上方是胚胎发育孕周；下方“给药窗口”的左拖柄是开始孕周，右拖柄是结束孕周。拖动窗口或选择药物会自动跳到给药开始孕周。</p>
        <p>“早孕 / 中孕 / 晚孕”只移动模拟窗口；它不代表真实处方时间。</p>
      </section>
      <section class="guide-card"><h3>研究可靠程度</h3>
        <p><strong>A级</strong>：系统综述、Meta分析、随机试验等；<strong>B级</strong>：大样本观察研究；<strong>B-级</strong>：样本较小或未报告；<strong>C级</strong>：病例报告、叙述性综述等。</p>
        <p>等级高不代表一定有害或有益，还要看符号方向和具体研究。</p>
      </section>
      <section class="guide-card guide-warning"><h3>最重要的一句</h3>
        <p>这里的符号表示“文献里有没有观察到关联”，不是某个人的风险预测，也不是诊断或用药建议。</p>
      </section>
    </div>`);
}
function closeModal() { $('#modal').classList.add('hidden'); }

// ---------- Tabs ----------
function switchTab(tab) {
  if (tab !== 'embryo' && state.playing) setPlaying(false);
  state.tab = tab;
  $$('.tab-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
  $('#view-embryo').classList.toggle('hidden', tab !== 'embryo');
  $('#view-ml').classList.toggle('hidden', tab !== 'ml');
  $('#view-library').classList.toggle('hidden', tab !== 'library');
  $('#view-reverse').classList.toggle('hidden', tab !== 'reverse');
  if (tab !== 'embryo') { const layer = $('#organCallouts'); if (layer) layer.innerHTML = ''; }
  if (tab === 'ml') renderMLView();
  if (tab === 'library') renderLibraryView();
  if (tab === 'reverse') {
    if (!state.reverse.initialized) {
      state.reverse.week = state.week;
      state.reverse.outcome = pickDefaultReverseOutcome(state.reverse.week);
      state.reverse.initialized = true;
    }
    renderReverseView();
  }
  if (tab === 'embryo' && state.scene) { requestAnimationFrame(() => { state.scene.resize(); syncScene(true); }); }
}

// ---------- Evidence profile view ----------
function renderMLView() {
  const profiles = DATA.profiles;
  const view = $('#view-ml');
  if (!profiles) {
    view.innerHTML = '<div class="ev-empty">证据画像数据尚未生成，请运行 evidence_profiles.mjs 与 build_3d_data.mjs。</div>';
    return;
  }
  const lensOrder = profiles.lens_order;
  const lensKey = lensOrder.includes(state.profileLens) ? state.profileLens : lensOrder[0];
  const lens = profiles.lenses[lensKey];
  const selId = profiles.drugs[state.mlSelected] ? state.mlSelected
    : (profiles.drugs[state.drugId] ? state.drugId : (profiles.drugs.apap ? 'apap' : Object.keys(profiles.drugs)[0]));
  const sel = profiles.drugs[selId];
  const selDrug = drugById[selId];
  const directionColors = {
    increased: '#d97706', decreased: '#0f766e', no_significant_association: '#8b9aa6',
    mixed: '#c53a52', insufficient: '#d3dbd7', none: '#a8b3ad',
  };
  const lensIcons = { system: 'layers', trimester: 'clock', quality: 'shield-check' };
  const lensTabs = lensOrder.map((key) => `<button class="profile-lens-btn ${key === lensKey ? 'active' : ''}" data-profile-lens="${esc(key)}">
      ${icon(lensIcons[key] || 'layout-grid')}<span>${esc(profiles.lenses[key].label)}</span>
    </button>`).join('');

  const groupsHtml = lens.groups.map((g) => `<div class="profile-group-card ${g.drugs.includes(selId) ? 'active' : ''}">
      <div class="profile-group-head"><h4>${esc(g.label)}</h4><span>${g.drugs.length} 种药</span></div>
      <p>${esc(g.description)}</p>
      <div class="cluster-members">${g.drugs.map((id) => `<button class="member-btn ${selId === id ? 'active' : ''}" data-ml-drug="${esc(id)}">${esc(profiles.drugs[id]?.zh || drugById[id]?.zh || id)}</button>`).join('')}</div>
    </div>`).join('');

  let barsHtml = '';
  if (lensKey === 'system') {
    const systemRows = profiles.meta.system_order
      .filter((k) => sel.system_counts[k] > 0)
      .sort((a, b) => sel.system_counts[b] - sel.system_counts[a]);
    barsHtml = systemRows.map((k) => {
      const sig = sel.system_signals[k];
      const pct = Math.round(sig.share * 100);
      return `<div class="profile-bar-row">
        <div class="profile-bar-label"><strong>${esc(profiles.meta.system_labels[k])}</strong><span>${sig.count} 条 · ${pct}%</span></div>
        <div class="profile-bar-track"><div class="profile-bar-fill" style="width:${Math.max(4, pct)}%;background:${directionColors[sig.direction] || '#8b9aa6'}"></div></div>
        ${dirPill(sig.direction)}
      </div>`;
    }).join('');
  } else if (lensKey === 'trimester') {
    barsHtml = profiles.meta.trimester_order.filter((k) => k !== 'cross').map((k) => {
      const count = sel.trimester_counts[k] || 0;
      const pct = Math.round((sel.trimester_shares[k] || 0) * 100);
      return `<div class="profile-bar-row">
        <div class="profile-bar-label"><strong>${esc(profiles.meta.trimester_labels[k])}</strong><span>${count} 条 · ${pct}%</span></div>
        <div class="profile-bar-track"><div class="profile-bar-fill" style="width:${Math.max(3, pct)}%;background:#2d8f83"></div></div>
        <span class="profile-pct-badge">${pct}%</span>
      </div>`;
    }).join('');
  } else {
    const qColors = { A: '#0f766e', B: '#3f7f9a', 'B-': '#b96d12', C: '#b23a48' };
    barsHtml = ['A', 'B', 'B-', 'C'].map((level) => {
      const count = sel.quality_counts[level] || 0;
      const pct = Math.round((count / Math.max(1, sel.evidence_count)) * 100);
      return `<div class="profile-bar-row">
        <div class="profile-bar-label"><strong>${level === 'B-' ? 'B-' : level + ' 级'}证据</strong><span>${count} 条 · ${pct}%</span></div>
        <div class="profile-bar-track"><div class="profile-bar-fill" style="width:${Math.max(2, pct)}%;background:${qColors[level]}"></div></div>
        <span class="profile-pct-badge">${pct}%</span>
      </div>`;
    }).join('');
    barsHtml += `<div class="profile-quality-callout"><strong>高质量证据（A+B）：${sel.high_quality_count} / ${sel.evidence_count} 条（${Math.round(sel.high_quality_ratio * 100)}%）</strong><span>A级 ${sel.a_count} 条；B- 与 C 级代表样本量有限、病例系列或药物警戒等限定性记录。</span></div>`;
  }

  const groupLabels = lensOrder.map((key) => {
    const gid = sel.group_by_lens[key];
    const group = profiles.lenses[key].groups.find((g) => g.id === gid);
    return `<span><b>${esc(profiles.lenses[key].label)}：</b>${esc(group?.label || gid)}</span>`;
  }).join('');
  const topOutcomes = (sel.top_outcomes || []).slice(0, 6).map((o) => `<div class="profile-outcome-row">
      <span>${esc(o.outcome_zh)}</span><strong>${o.count} 条</strong>${dirPill(o.sign)}
    </div>`).join('');
  const currentGroup = lens.groups.find((g) => g.drugs.includes(selId));
  const notes = (lens.notes || []).map((n) => `<li>${esc(n)}</li>`).join('');

  view.innerHTML = `<div class="view-title">
      <div><h2>药物画像 · 三种简单看法</h2><p>同一批 400 条研究，可以按“影响哪些方面 / 主要涉及哪段孕期 / 研究可靠程度”三种角度查看。点击药名可带入 3D。</p></div>
    </div>
    <div class="profile-lens-bar" role="tablist" aria-label="证据画像视角">${lensTabs}</div>
    <div class="ml-grid">
      <section class="panel">
        <h3>${esc(lens.label)}</h3>
        <p class="panel-sub">${esc(lens.description)}</p>
        <div class="profile-group-grid">${groupsHtml}</div>
        <p class="loading-note">当前选中药物所在组：<strong>${esc(currentGroup?.label || '')}</strong>。</p>
      </section>
      <section class="panel">
        <div class="profile-detail-head">
          <div><h3>${esc(sel.zh || selDrug?.zh || '')} · 药物画像</h3><p class="panel-sub">${esc(sel.en || selDrug?.en || '')} · ${esc(sel.category || selDrug?.category || '')}</p></div>
          <button class="btn btn-primary btn-sm" data-action="ml-to-3d" data-drug="${esc(selId)}">${icon('scan-face')}带入 3D</button>
        </div>
        <div class="profile-kpis">
          <span><b>${sel.evidence_count}</b>条研究记录</span>
          <span><b>${sel.a_count}</b>条A级研究</span>
          <span><b>${Math.round(sel.high_quality_ratio * 100)}%</b>高质量研究 A+B</span>
          <span><b>${esc(currentGroup?.label || '')}</b>当前分组</span>
        </div>
        <div class="profile-bar-list">${barsHtml}</div>
        <div class="ev-section"><h3>三套视角下的归属</h3><div class="profile-group-tags">${groupLabels}</div></div>
        <div class="ev-section"><h3>常见结局分布</h3><div class="profile-outcome-list">${topOutcomes || '<p class="muted">暂无结局记录</p>'}</div></div>
      </section>
    </div>
    <section class="panel profile-method-panel">
      <h3>当前视角口径</h3>
      <ul class="method-list">${notes}</ul>
      <p class="note-mini">药物画像只是帮助整理当前 400 条研究，不是因果分类、个人风险预测或临床诊断。</p>
    </section>`;
  refreshIcons();
}

// ---------- Library view ----------
function filteredLibrary() {
  const f = state.library;
  const q = f.query.trim().toLowerCase();
  return DATA.records.filter((r) => {
    if (f.drug !== 'all' && r.drug_id !== f.drug) return false;
    if (f.outcome !== 'all' && r.outcome_key !== f.outcome) return false;
    if (f.direction !== 'all' && r.direction !== f.direction) return false;
    if (q && !(`${r.drug_id} ${r.drug_zh} ${r.outcome_key} ${r.outcome_zh} ${r.effect} ${r.note} ${r.pmid} ${r.year}`.toLowerCase().includes(q))) return false;
    return true;
  });
}
function renderLibraryDetail(r) {
  if (!r) return '<div class="loading-note">选择左侧记录查看详情。</div>';
  return `<div class="flex">${dirPill(r.direction)}<span class="dir-pill none">${esc(r.drug_zh)}</span><span class="dir-pill none">等级 ${esc(r.evidence_level)}</span></div>
    <h3>${esc(r.record_id)} · ${esc(r.drug_zh)} × ${esc(r.outcome_zh)}</h3>
    <div class="ev-verdict"><span class="verdict-label">白话结论</span>${esc(DIR_PLAIN_SENTENCE[r.direction] || '研究结果见下方原文')}。证据可信度：${esc(LEVEL_SHORT[r.evidence_level] || r.evidence_level)}。</div>
    <h4 class="modal-section-title">原始研究结果</h4>
    <p class="lib-original">${esc(r.effect)}</p>
    <p class="meta">${esc(r.outcome_zh)} · ${esc(r.study_design)} · ${esc(r.year)} · ${esc(r.journal)} · PMID <a href="https://pubmed.ncbi.nlm.nih.gov/${esc(r.pmid)}/" target="_blank" rel="noopener">${esc(r.pmid)}</a></p>
    <dl class="kv"><dt>暴露窗口</dt><dd>${esc(r.exposure_window)}</dd><dt>人群/地区</dt><dd>${esc(r.population)}</dd><dt>样本量</dt><dd>${esc(r.sample_size)}</dd><dt>研究设计</dt><dd>${esc(r.study_design)}</dd><dt>证据等级</dt><dd>${esc(r.evidence_level)}</dd><dt>第一作者</dt><dd>${esc(r.first_author || 'NR')}</dd></dl>
    <div class="ev-verdict"><strong>判读备注：</strong>${esc(r.note || '无额外备注；请结合证据等级与研究类型判断。')}</div>
    ${r.evidence_quote ? `<div class="quote">摘要原句：“${esc(r.evidence_quote)}”</div>` : ''}
    <button class="btn btn-full mt-8" data-record="${esc(r.record_id)}">${icon('maximize-2')}在弹窗中查看</button>`;
}
function renderLibraryView() {
  const f = state.library;
  const list = filteredLibrary();
  if (!list.some((r) => r.record_id === f.selectedId)) f.selectedId = list[0]?.record_id || null;
  const outcomes = Object.entries(DATA.outcomes).filter(([k]) => DATA.records.some((r) => r.outcome_key === k));
  const rows = list.map((r) => `<button class="lib-row ${r.record_id === f.selectedId ? 'active' : ''}" data-lib-record="${esc(r.record_id)}">
    <h4>${esc(r.drug_zh)} × ${esc(r.outcome_zh)}</h4><p>${esc(DIR_PLAIN_SENTENCE[r.direction] || '研究结果见详情')} · 可信度${esc(LEVEL_SHORT[r.evidence_level] || r.evidence_level)}</p>
    <div class="lib-tags">${dirPill(r.direction)}<span class="dir-pill none">${esc(r.evidence_level)}</span><span class="dir-pill none">${esc(r.year)}</span></div></button>`).join('') || '<div class="loading-note" style="padding:14px">没有符合筛选条件的记录。</div>';
  $('#view-library').innerHTML = `<div class="view-title"><div><h2>研究库 · 400 条研究记录</h2><p>先看白话说结论，点开后可查看英文原始结果、样本量、研究时段和 PubMed 来源。</p></div></div>
    <div class="lib-filters">
      <input id="libSearch" type="search" placeholder="搜索药物、结局、效应量、PMID…" value="${esc(f.query)}" aria-label="搜索证据"/>
      <select id="libDrug" aria-label="筛选药物"><option value="all">全部药物</option>${DATA.drugs.map((d) => `<option value="${esc(d.id)}" ${f.drug === d.id ? 'selected' : ''}>${esc(d.zh)}</option>`).join('')}</select>
      <select id="libOutcome" aria-label="筛选结局"><option value="all">全部结局</option>${outcomes.map(([k, v]) => `<option value="${esc(k)}" ${f.outcome === k ? 'selected' : ''}>${esc(v.zh)}</option>`).join('')}</select>
      <select id="libDir" aria-label="筛选方向"><option value="all">全部方向</option>${Object.entries(DIR_LABEL).map(([k, v]) => `<option value="${k}" ${f.direction === k ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select>
      <span class="muted">显示 ${list.length} / ${DATA.records.length}</span>
    </div>
    <div class="lib-layout">
      <div class="lib-list" id="libList">${rows}</div>
      <div class="lib-detail" id="libDetail">${renderLibraryDetail(list.find((r) => r.record_id === f.selectedId))}</div>
    </div>`;
  bindLibraryControls();
  refreshIcons();
}
function bindLibraryControls() {
  const search = $('#libSearch');
  if (search) search.addEventListener('change', (e) => { state.library.query = e.target.value; state.library.selectedId = null; renderLibraryView(); });
  const drug = $('#libDrug'); if (drug) drug.addEventListener('change', (e) => { state.library.drug = e.target.value; state.library.selectedId = null; renderLibraryView(); });
  const oc = $('#libOutcome'); if (oc) oc.addEventListener('change', (e) => { state.library.outcome = e.target.value; state.library.selectedId = null; renderLibraryView(); });
  const dir = $('#libDir'); if (dir) dir.addEventListener('change', (e) => { state.library.direction = e.target.value; state.library.selectedId = null; renderLibraryView(); });
}

// ---------- Reverse view: outcome -> candidate exposure drugs ----------
function inWeekRange(r, week) {
  return week >= r.weeks[0] - 0.02 && week <= r.weeks[1] + 0.02;
}

function aggregateRecordDirections(records) {
  let inc = 0, dec = 0, nul = 0, mix = 0, desc = 0, maxLevel = 'C', maxWeight = -1;
  for (const r of records) {
    const w = WEIGHTS[r.evidence_level] || 1;
    if (w > maxWeight) { maxWeight = w; maxLevel = r.evidence_level; }
    if (r.direction === 'increased') inc += w;
    else if (r.direction === 'decreased') dec += w;
    else if (r.direction === 'no_significant_association') nul += w;
    else if (r.direction === 'mixed') mix += w;
    else desc += w;
  }
  let direction;
  if (mix > 0 || (inc > 0 && dec > 0)) direction = 'mixed';
  else if (inc > 0 && inc >= dec && inc >= nul) direction = 'increased';
  else if (dec > 0 && dec >= inc && dec >= nul) direction = 'decreased';
  else if (nul > 0) direction = 'no_significant_association';
  else direction = 'insufficient';
  return {
    direction, maxLevel,
    weight: inc + dec + nul + mix + desc,
    counts: { inc, dec, nul, mix, desc },
  };
}

function reverseOutcomesForWeek(week) {
  const layerOrder = { structural: 0, growth: 1, loss: 2, infection: 3, neonatal: 4, neuro_followup: 5, other: 6 };
  return Object.entries(DATA.outcomes)
    .filter(([, o]) => o.layer !== 'maternal')
    .map(([key, o]) => ({
      key, ...o,
      count: DATA.records.filter((r) => r.outcome_key === key && inWeekRange(r, week)).length,
    }))
    .filter((o) => o.count > 0)
    .sort((a, b) => (layerOrder[a.layer] ?? 9) - (layerOrder[b.layer] ?? 9) || b.count - a.count);
}

function pickDefaultReverseOutcome(week, organ = 'all') {
  const list = reverseOutcomesForWeek(week);
  if (organ && organ !== 'all') {
    const match = list.find((o) => o.organ === organ);
    if (match) return match.key;
  }
  return list[0]?.key || 'miscarriage_stillbirth';
}

function reverseCandidates(outcomeKey, week, directionFilter = 'all') {
  const matching = DATA.records.filter((r) => r.outcome_key === outcomeKey && inWeekRange(r, week)
    && (directionFilter === 'all' || r.direction === directionFilter));
  return DATA.drugs.map((drug) => {
    const records = matching
      .filter((r) => r.drug_id === drug.id)
      .sort((a, b) => (WEIGHTS[b.evidence_level] || 1) - (WEIGHTS[a.evidence_level] || 1));
    if (!records.length) return null;
    return { drug, records, summary: aggregateRecordDirections(records), strongest: records[0] };
  }).filter(Boolean).sort((a, b) => b.summary.weight - a.summary.weight
    || (WEIGHTS[b.summary.maxLevel] || 1) - (WEIGHTS[a.summary.maxLevel] || 1)
    || b.records.length - a.records.length);
}

function renderReverseView() {
  const view = $('#view-reverse');
  if (!view) return;
  state.reverse.week = Math.max(0, Math.min(40, Number(state.reverse.week) || 0));
  const outcomes = reverseOutcomesForWeek(state.reverse.week);
  if (!outcomes.some((o) => o.key === state.reverse.outcome)) {
    state.reverse.outcome = pickDefaultReverseOutcome(state.reverse.week);
  }
  const selectedOutcome = DATA.outcomes[state.reverse.outcome] || outcomes[0];
  const selectedKey = selectedOutcome ? (OUTCOME_KEY_BY_REF.get(selectedOutcome) || state.reverse.outcome) : state.reverse.outcome;
  const candidates = selectedOutcome ? reverseCandidates(selectedKey, state.reverse.week, state.reverse.direction) : [];
  const stage = getStageInfo(state.reverse.week);
  const outcomeCards = outcomes.map((o) => `<button class="reverse-outcome-card ${o.key === selectedKey ? 'active' : ''}" data-reverse-outcome="${esc(o.key)}">
      <span class="reverse-outcome-system">${esc(o.organZh || o.organ)}</span>
      <strong>${esc(o.zh)}</strong>
      <span class="reverse-outcome-meta">孕 ${o.weeks[0]}–${o.weeks[1]} 周 · ${o.count} 条记录</span>
      <span class="reverse-outcome-short">${esc(o.short || '')}</span>
    </button>`).join('');
  const dirOptions = ['all', 'increased', 'decreased', 'no_significant_association', 'mixed']
    .map((d) => `<option value="${d}" ${state.reverse.direction === d ? 'selected' : ''}>${d === 'all' ? '全部方向' : esc(DIR_LABEL[d])}</option>`).join('');
  const candidateHtml = candidates.length ? candidates.map(({ drug, records, summary, strongest }) => {
    const reg = getRegimen(drug.id, REGIMENS[drug.id]?.defaultId);
    return `<article class="reverse-drug-card" data-reverse-drug="${esc(drug.id)}">
      <div class="reverse-drug-head">
        <div><h3>${esc(drug.zh)}</h3><span class="reverse-drug-sub">${esc(drug.en)} · ${esc(drug.category)}</span></div>
        ${dirPill(summary.direction)}
      </div>
      <div class="reverse-metrics">
        <span>匹配 <b>${records.length}</b> 条</span>
        <span>最高等级 <b>${esc(summary.maxLevel)}</b></span>
        <span>加权强度 <b>${summary.weight.toFixed(1)}</b></span>
      </div>
      <p class="reverse-effect">${esc(strongest.effect)}</p>
      <div class="reverse-regimen"><strong>常见用药方案示例：</strong>${esc(reg.label)}<br/><span>${esc(reg.doseText)} · ${esc(reg.frequency)}</span></div>
      <div class="reverse-card-actions">
        <button class="btn btn-primary btn-sm" data-action="reverse-to-3d" data-drug="${esc(drug.id)}">${icon('scan-face')}带入 3D 回放</button>
        <button class="btn btn-sm" data-record="${esc(strongest.record_id)}">${icon('file-text')}最强记录</button>
      </div>
    </article>`;
  }).join('') : '<div class="ev-empty reverse-empty">当前孕周、结局与方向筛选下没有匹配记录。可调整孕周、取消方向筛选，或查看其他发育后果。</div>';

  view.innerHTML = `<div class="view-title">
      <div><h2>按后果找药 · 从发育结果回看可能相关的药物</h2><p>先选孕周和发育结果，再看哪些药物在同期研究中被提到。这里只是找线索，不能说明是谁导致了这个结果。</p></div>
      <button class="btn" data-action="reverse-sync-week">${icon('scan-face')}使用 3D 当前孕周 ${state.week.toFixed(1)} 周</button>
    </div>
    <div class="reverse-controls">
      <label class="reverse-week-control"><span>反查孕周 <b id="reverseWeekVal">${state.reverse.week.toFixed(1)} 周</b> · ${esc(stage.phase)}</span><input id="reverseWeek" type="range" min="0" max="40" step="0.1" value="${state.reverse.week}" aria-label="反查孕周" /></label>
      <label class="reverse-dir-control"><span>证据方向</span><select id="reverseDirection" aria-label="证据方向筛选">${dirOptions}</select></label>
    </div>
    <div class="reverse-pathway" aria-label="反查路径">
      <span><b>1</b> 孕 ${state.reverse.week.toFixed(1)} 周 · ${esc(stage.phase)}</span><i>→</i>
      <span><b>2</b> ${esc(selectedOutcome?.zh || '选择发育后果')} · ${esc(selectedOutcome?.organZh || '')}</span><i>→</i>
      <span><b>3</b> ${candidates.length} 种可能相关的药物</span>
    </div>
    <section class="reverse-outcomes-section" aria-label="发育后果选择">
      <div class="reverse-section-head"><h3>先选发育后果</h3><p>按当前孕周显示有文献记录的结局；出生后神经发育随访单列，不当作早期胚胎肉眼结构。</p></div>
      <div class="reverse-outcome-grid">${outcomeCards || '<div class="ev-empty">当前孕周没有可反查的结局记录。</div>'}</div>
    </section>
    <section class="panel reverse-results" aria-label="可能相关的药物">
      <div class="reverse-results-head">
        <div><h3>${esc(selectedOutcome?.zh || '可能相关的药物')}</h3><p>${esc(selectedOutcome?.organZh || '')} · 关键窗口孕 ${selectedOutcome?.weeks?.[0] ?? '-'}–${selectedOutcome?.weeks?.[1] ?? '-'} 周 · ${candidates.length} 种药物有相关研究</p></div>
        <span class="reverse-count-badge">${candidates.reduce((n, x) => n + x.records.length, 0)} 条研究记录</span>
      </div>
      <p class="reverse-caveat">注意：同一个发育结果可能与多种药物、母体疾病、感染或联合用药有关。排序只表示当前资料里研究记录有多少，不代表因果，也不能用来判断是谁造成了结果。</p>
      <div class="reverse-candidate-grid">${candidateHtml}</div>
    </section>`;
  bindReverseControls();
  refreshIcons();
}

// Keep stable references for outcome lookup after object rest/spread.
const OUTCOME_KEY_BY_REF = new WeakMap(Object.entries(DATA.outcomes).map(([key, value]) => [value, key]));

function bindReverseControls() {
  const week = $('#reverseWeek');
  if (week) {
    week.addEventListener('input', (e) => {
      const v = Number(e.target.value);
      const val = $('#reverseWeekVal');
      if (val) val.textContent = `${v.toFixed(1)} 周 · ${getStageInfo(v).phase}`;
    });
    week.addEventListener('change', (e) => {
      state.reverse.week = Number(e.target.value);
      state.reverse.outcome = pickDefaultReverseOutcome(state.reverse.week);
      renderReverseView();
    });
  }
  const dir = $('#reverseDirection');
  if (dir) dir.addEventListener('change', (e) => { state.reverse.direction = e.target.value; renderReverseView(); });
}

function openReverseFor({ week = state.week, organ = 'all', outcome = null } = {}) {
  state.reverse.week = Math.max(0, Math.min(40, Number(week) || 0));
  state.reverse.outcome = outcome || pickDefaultReverseOutcome(state.reverse.week, organ);
  state.reverse.direction = 'all';
  state.reverse.initialized = true;
  switchTab('reverse');
  window.scrollTo({ top: 0 });
}

// ---------- Playback ----------
function setPlaying(on) {
  state.playing = !!on;
  const btn = $('#btnPlay');
  if (btn) { btn.innerHTML = state.playing ? icon('pause') : icon('play'); btn.setAttribute('aria-label', state.playing ? '暂停发育动画' : '播放发育动画'); }
  refreshIcons();
}
function setWeek(week, force = false) {
  state.week = Math.max(0, Math.min(40, Number(week) || 0));
  if (force) { state.lastEvidenceWeek = -999; }
  syncScene(force);
}
function tick(ts) {
  if (!state.lastFrame) state.lastFrame = ts;
  const dt = Math.min(0.05, (ts - state.lastFrame) / 1000);
  state.lastFrame = ts;
  if (state.playing) {
    state.week += dt * (40 / 26) * state.speed;
    if (state.week >= 40) { state.week = 40; setPlaying(false); }
    syncScene(false);
  }
  requestAnimationFrame(tick);
}

function openTextModal(html) { $('#modalBody').innerHTML = html; $('#modal').classList.remove('hidden'); refreshIcons(); }

function init() {
  const params = new URLSearchParams(location.search);
  if (params.get('drug') && drugById[params.get('drug')]) state.drugId = params.get('drug');
  if (params.get('drug') === 'none') state.drugId = null;
  if (params.get('week') !== null && !Number.isNaN(Number(params.get('week')))) state.week = Math.max(0, Math.min(40, Number(params.get('week'))));
  if (params.get('organ') && ORGAN_ZH[params.get('organ')]) state.organFilter = params.get('organ');
  state.mlSelected = state.drugId || 'apap';
  if (state.drugId) {
    const reg = getRegimen(state.drugId, params.get('regimen') || REGIMENS[state.drugId]?.defaultId);
    state.exposure = { regimenId: reg.id, startWeek: reg.defaultStartWeek, durationDays: reg.defaultDurationDays };
  } else {
    state.exposure = { regimenId: 'none', startWeek: 5.5, durationDays: 3 };
  }
  renderDrugList();
  renderOrganChips();
  window.addEventListener('embryo3d:loading', (e) => {
    const el = $('#stageLoading');
    if (!el) return;
    if (e.detail?.loading) {
      $('#stageLoadingText').textContent = `加载 ${e.detail.info?.phase || '3D 模型'}…`;
      el.classList.remove('hidden');
    } else {
      el.classList.add('hidden');
    }
  });
  state.scene = new EmbryoScene($('#embryoCanvas'), (organ) => {
    if (!organ) return;
    state.organFilter = state.organFilter === organ ? 'all' : organ;
    syncScene(true);
  });
  window.__embryoScene = state.scene;
  window.__embryoState = state;
  state.scene.onCallouts = renderCallouts;
  state.scene.setXray(state.xray);
  syncScene(true);
  const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  setPlaying(params.get('autoplay') !== '0' && !reduceMotion);

  // tabs
  $$('.tab-btn').forEach((b) => b.addEventListener('click', () => switchTab(b.dataset.tab)));
  // drug list
  $('#drugList').addEventListener('click', (e) => {
    const b = e.target.closest('[data-drug]');
    if (!b) return;
    selectDrug(b.dataset.drug, { jumpToStart: true });
  });
  $('[data-action="clear-drug"]').addEventListener('click', () => {
    selectDrug(null);
  });
  // organ chips
  $('#organChips').addEventListener('click', (e) => {
    const b = e.target.closest('[data-organ]');
    if (!b) return;
    state.organFilter = b.dataset.organ;
    syncScene(true);
  });
  // timeline
  const slider = $('#weekSlider');
  slider.addEventListener('input', (e) => { setPlaying(false); setWeek(Number(e.target.value), true); });
  $('#jumpRow').addEventListener('click', (e) => {
    const b = e.target.closest('[data-week]'); if (!b) return;
    setPlaying(false); setWeek(Number(b.dataset.week), true);
  });
  $('#btnPlay').addEventListener('click', () => {
    if (!state.playing && state.week >= 39.9) setWeek(0, true);
    setPlaying(!state.playing);
  });
  $$('.speed-btn').forEach((b) => b.addEventListener('click', () => {
    state.speed = Number(b.dataset.speed) || 1;
    $$('.speed-btn').forEach((x) => x.classList.toggle('active', x === b));
  }));
  $('#btnRotate').addEventListener('click', () => {
    const on = !state.scene.autoRotate;
    state.scene.setAutoRotate(on);
    $('#btnRotate').classList.toggle('active', on);
  });
  $('#btnReset').addEventListener('click', () => state.scene.resetView());
  $('#btnXray').addEventListener('click', () => {
    state.xray = !state.xray;
    state.scene.setXray(state.xray);
    $('#btnXray').classList.toggle('active', state.xray);
  });
  // dosing interactions
  const regimenSelect = $('#regimenSelect');
  if (regimenSelect) regimenSelect.addEventListener('change', (e) => {
    if (!state.drugId) return;
    const reg = getRegimen(state.drugId, e.target.value);
    state.exposure.regimenId = reg.id;
    setExposureWindow(reg.defaultStartWeek, reg.defaultDurationDays, { jump: true, burst: true, force: true });
    if (state.scene?.playAdministration) state.scene.playAdministration();
  });
  $('#doseStart').addEventListener('input', (e) => {
    setExposureWindow(Number(e.target.value), state.exposure.durationDays, { jump: true, burst: true, force: true });
  });
  $('#doseStart').addEventListener('change', () => {
    if (state.drugId && state.scene?.playAdministration) state.scene.playAdministration();
  });
  $('#doseDays').addEventListener('input', (e) => {
    setExposureWindow(state.exposure.startWeek, Number(e.target.value), { jump: false, force: true });
  });
  const stageDoseRail = $('#stageDoseRail');
  let doseDrag = null;
  const weekAtPointer = (event) => {
    const rect = stageDoseRail.getBoundingClientRect();
    return Math.max(0, Math.min(40, ((event.clientX - rect.left) / Math.max(1, rect.width)) * 40));
  };
  if (stageDoseRail) {
    stageDoseRail.addEventListener('pointerdown', (e) => {
      if (!state.drugId || (e.pointerType === 'mouse' && e.button !== 0)) return;
      const handle = e.target.closest('.dose-handle');
      if (!handle) {
        const week = Math.round(weekAtPointer(e) * 2) / 2;
        setExposureWindow(week, state.exposure.durationDays, { jump: true, burst: true, force: true });
        if (state.scene?.playAdministration) state.scene.playAdministration();
        return;
      }
      doseDrag = { kind: handle.classList.contains('start') ? 'start' : 'end', pointerId: e.pointerId };
      try { stageDoseRail.setPointerCapture(e.pointerId); } catch {}
      e.preventDefault();
    });
    stageDoseRail.addEventListener('pointermove', (e) => {
      if (!doseDrag || e.pointerId !== doseDrag.pointerId) return;
      const pointerWeek = weekAtPointer(e);
      if (doseDrag.kind === 'start') {
        const nextStart = Math.round(Math.max(0, Math.min(39.5, pointerWeek)) * 2) / 2;
        setExposureWindow(nextStart, state.exposure.durationDays, { jump: false });
      } else {
        const start = state.exposure.startWeek;
        const end = Math.max(start + 1 / 7, Math.min(40, pointerWeek));
        setExposureWindow(start, Math.max(1, Math.round((end - start) * 7)), { jump: false });
      }
    });
    const finishDoseDrag = (e) => {
      if (!doseDrag || e.pointerId !== doseDrag.pointerId) return;
      doseDrag = null;
      setExposureWindow(state.exposure.startWeek, state.exposure.durationDays, { jump: true, burst: true, force: true });
      if (state.scene?.playAdministration) state.scene.playAdministration();
    };
    stageDoseRail.addEventListener('pointerup', finishDoseDrag);
    stageDoseRail.addEventListener('pointercancel', finishDoseDrag);
    for (const handle of [$('#doseHandleStart'), $('#doseHandleEnd')]) {
      if (!handle) continue;
      handle.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' || !state.drugId) return;
        e.preventDefault();
        const dir = e.key === 'ArrowRight' ? 1 : -1;
        if (handle.id === 'doseHandleStart') {
          setExposureWindow(state.exposure.startWeek + dir * 0.5, state.exposure.durationDays, { jump: true, burst: true, force: true });
        } else {
          const start = state.exposure.startWeek;
          const end = Math.max(start + 1 / 7, Math.min(40, exposureEndWeek() + dir * 0.5));
          setExposureWindow(start, Math.max(1, Math.round((end - start) * 7)), { jump: false, force: true });
        }
      });
    }
  }
  $$('.dose-period-btn').forEach((b) => b.addEventListener('click', () => {
    if (!state.drugId) return;
    setExposureWindow(Number(b.dataset.dosePeriod), state.exposure.durationDays, { jump: true, burst: true, force: true });
    if (state.scene?.playAdministration) state.scene.playAdministration();
  }));
  // global click delegation
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-close-modal]')) { closeModal(); return; }
    const recEl = e.target.closest('[data-record]');
    if (recEl) { openRecordModal(recordById[recEl.dataset.record]); return; }
    const mlEl = e.target.closest('[data-ml-drug]');
    if (mlEl) { state.mlSelected = mlEl.dataset.mlDrug; renderMLView(); return; }
    const libEl = e.target.closest('[data-lib-record]');
    if (libEl) {
      state.library.selectedId = libEl.dataset.libRecord;
      $$('.lib-row').forEach((r) => r.classList.toggle('active', r.dataset.libRecord === state.library.selectedId));
      $('#libDetail').innerHTML = renderLibraryDetail(recordById[state.library.selectedId]);
      refreshIcons(); return;
    }
    const reverseOutcomeEl = e.target.closest('[data-reverse-outcome]');
    if (reverseOutcomeEl) {
      state.reverse.outcome = reverseOutcomeEl.dataset.reverseOutcome;
      renderReverseView(); return;
    }
    const profileLensEl = e.target.closest('[data-profile-lens]');
    if (profileLensEl) {
      state.profileLens = profileLensEl.dataset.profileLens;
      renderMLView(); return;
    }
    const actEl = e.target.closest('[data-action]');
    if (!actEl) return;
    const act = actEl.dataset.action;
    if (act === 'goto-ml') {
      if (state.drugId) state.mlSelected = state.drugId;
      switchTab('ml'); window.scrollTo({ top: 0 });
    }
    else if (act === 'open-guide') { openGuideModal(); }
    else if (act === 'dose-now') {
      const wk = Math.max(0, Math.min(40, Math.round(state.week * 2) / 2));
      setExposureWindow(wk, state.exposure.durationDays, { jump: true, burst: true, force: true });
      if (state.scene?.playAdministration) state.scene.playAdministration();
    }
    else if (act === 'jump-dose-start') {
      playAdministrationDemo({ jump: true });
    }
    else if (act === 'administer-animation') { playAdministrationDemo({ jump: true }); }
    else if (act === 'ml-to-3d') {
      const id = actEl.dataset.drug || state.mlSelected;
      selectDrug(id, { jumpToStart: true });
      switchTab('embryo'); window.scrollTo({ top: 0 });
    } else if (act === 'library-for-drug') {
      state.library = { ...state.library, drug: actEl.dataset.drug, outcome: 'all', direction: 'all', query: '', selectedId: null };
      switchTab('library'); window.scrollTo({ top: 0 });
    } else if (act === 'reverse-from-context') {
      const ev = computeEvidence();
      const dominantGroup = [...ev.groups.values()].sort((a, b) => b.weight - a.weight)[0];
      const organ = state.organFilter !== 'all' ? state.organFilter : (dominantGroup?.organ || 'whole');
      openReverseFor({ week: state.week, organ });
    } else if (act === 'reverse-sync-week') {
      state.reverse.week = state.week;
      state.reverse.outcome = pickDefaultReverseOutcome(state.reverse.week);
      renderReverseView();
    } else if (act === 'reverse-to-3d') {
      const id = actEl.dataset.drug;
      const targetWeek = state.reverse.week;
      selectDrug(id, { jumpToStart: true, overrideStart: targetWeek, minDuration: 3 });
      switchTab('embryo');
      window.scrollTo({ top: 0 });
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeModal();
    if (e.code === 'Space' && state.tab === 'embryo' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName) && !e.target.closest('button')) {
      e.preventDefault(); $('#btnPlay').click();
    }
  });
  // Footer
  $('#disclaimer').textContent = DATA.meta.disclaimer;
  $('#footerMeta').textContent = `v${DATA.meta.version} · ${DATA.meta.generated_at} · ${DATA.meta.drug_count} 种药物 / ${DATA.meta.record_count} 条记录 / ${DATA.meta.paper_count} 篇文献`;
  $('#btnRotate').classList.add('active');
  const tabParam = params.get('tab');
  if (tabParam && ['embryo', 'reverse', 'ml', 'library'].includes(tabParam)) switchTab(tabParam);
  requestAnimationFrame(tick);
}

init();
