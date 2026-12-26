const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

const EXPOSURES = {
  dehp: {
    label: 'DEHP',
    hint: 'DEHP 是 2019 年小鼠 Leydig 细胞研究的直接暴露物。必须作为独立化合物编码，不能与 MEHP 合并。',
    anchorTone: 'direct',
    anchorBadge: '直接实验',
    anchorTitle: 'DEHP 干扰小鼠 Leydig 细胞睾酮合成',
    anchorText: '2019 年研究直接观察了 DEHP 对小鼠 Leydig 细胞睾酮合成的不利影响；淫羊藿苷在同一研究语境中显示保护作用。',
    knownShort: 'DEHP 暴露与小鼠 Leydig 细胞睾酮合成受损相关。',
    pathKnown: 'DEHP 干扰睾酮合成',
    taskPrefix: 'DEHP 暴露',
    hypothesis: {
      steroid: 'DEHP 暴露可能使 Leydig 细胞类固醇合成相关基因发生一组协调变化，并与睾酮合成下降同向；具体基因和方向由模型输出与独立实验决定。',
      oxidative: 'DEHP 暴露可能改变 Leydig 细胞氧化应激或脂质相关基因，但这条路径不能替代对睾酮合成表型的直接测量。',
      regulation: 'DEHP 暴露可能影响类固醇生成相关受体或转录调控节点；相关变化不等于结合或因果调控。',
    },
    limit: '不能从当前任务单推出人体风险、胚胎毒性或具体睾酮数值。',
  },
  mehp: {
    label: 'MEHP',
    hint: 'MEHP 是 DEHP 的单酯代谢物。工作台把它列为单独扰动，因为代谢物与原化合物的细胞响应不能默认等同。',
    anchorTone: 'extension',
    anchorBadge: '机制延伸',
    anchorTitle: 'MEHP 需要作为独立扰动重新计算',
    anchorText: '2019 年直接锚点论文以 DEHP 与淫羊藿苷的 Leydig 细胞处理为核心；MEHP 是重要代谢物，但不能把 DEHP 的结果自动复制给它。',
    knownShort: 'MEHP 是 DEHP 的主要单酯代谢物；本工作台不把二者视为同一扰动。',
    pathKnown: 'MEHP 是独立代谢物扰动',
    taskPrefix: 'MEHP 暴露',
    hypothesis: {
      steroid: 'MEHP 扰动可能产生与 DEHP 部分重叠的类固醇合成基因变化，但不能把 DEHP 的结果自动复制给它；是否同向、同强度必须由独立计算和实验判断。',
      oxidative: 'MEHP 可能改变氧化应激或脂质相关基因；需要与 DEHP 对照运行，不能预先写成相同机制。',
      regulation: 'MEHP 可能影响受体或转录调控节点；没有匹配数据前，不把它写成已验证的因果路径。',
    },
    limit: '不能把 MEHP 直接等同于 DEHP，也不能把计算相似性写成毒理学等效。',
  },
  icariin: {
    label: '淫羊藿苷',
    hint: '淫羊藿苷在 2019 年研究中作为 DEHP 联合处理的保护线索；单独暴露与联合暴露是不同研究问题。',
    anchorTone: 'direct',
    anchorBadge: '联合处理证据',
    anchorTitle: '淫羊藿苷在 DEHP 联合处理中保护睾酮合成',
    anchorText: '2019 年小鼠 Leydig 细胞研究显示，淫羊藿苷可减轻 DEHP 对睾酮合成的不利影响。单独暴露的基因响应仍需单独定义。',
    knownShort: '淫羊藿苷在 DEHP 联合处理语境中显示保护作用。',
    pathKnown: '联合处理中显示保护',
    taskPrefix: '淫羊藿苷单独暴露',
    hypothesis: {
      steroid: '淫羊藿苷单独暴露可能改变类固醇合成相关基因，但其方向不能从联合保护结果直接外推。',
      oxidative: '淫羊藿苷可能调节氧化应激或脂质相关基因；需要与 DEHP/MEHP 联合处理分别运行。',
      regulation: '淫羊藿苷可能影响受体或转录调控节点；单独处理与救援处理的响应需要拆开比较。',
    },
    limit: '不能把细胞中的保护线索写成人体治疗建议或胚胎保护结论。',
  },
  co: {
    label: 'DEHP + 淫羊藿苷',
    hint: '这是与 2019 年论文最接近的联合处理任务：同时记录两种化合物的顺序、浓度和处理时长。',
    anchorTone: 'direct',
    anchorBadge: '直接联合处理',
    anchorTitle: 'DEHP + 淫羊藿苷是论文的直接处理语境',
    anchorText: '2019 年研究直接观察了小鼠 Leydig 细胞中 DEHP 与淫羊藿苷联合处理对睾酮合成的影响，并报告淫羊藿苷的保护作用。',
    knownShort: '论文直接显示淫羊藿苷对 DEHP 暴露下 Leydig 细胞睾酮合成具有保护作用。',
    pathKnown: '联合处理显示保护作用',
    taskPrefix: 'DEHP + 淫羊藿苷联合暴露',
    hypothesis: {
      steroid: '联合处理可能使 DEHP 相关的类固醇合成基因偏离向对照回归；哪些基因发生逆转必须由 CellGemma 输出和独立实验决定。',
      oxidative: '联合处理可能改变氧化应激或脂质相关基因，但这条分支需要与类固醇合成表型分别验证。',
      regulation: '联合处理可能影响受体或转录调控节点；救援相关变化不等于直接结合或因果调控。',
    },
    limit: '不能从细胞联合处理直接推到孕期用药、胚胎保护或人体剂量。',
  },
  control: {
    label: '无暴露对照',
    hint: '对照任务用于建立基线分布、检查批次和 ExpressionDecoder 输出，不产生暴露效应。',
    anchorTone: 'control',
    anchorBadge: '基线对照',
    anchorTitle: '无暴露对照用于校准，不用于估计保护效应',
    anchorText: '对照样本应与暴露样本来自同一细胞语境、同一批处理流程；对照之间的批次差异会直接影响后续假设排序。',
    knownShort: '无暴露对照用于建立基线表达分布和负对照。',
    pathKnown: '建立同批次基线',
    taskPrefix: 'Leydig 细胞无暴露对照',
    hypothesis: {
      steroid: '对照任务的用途是确认类固醇合成相关基因的基线稳定性和技术重复，而不是生成暴露效应假设。',
      oxidative: '对照任务的用途是确认氧化应激与脂质相关基因的基线波动，并识别批次效应。',
      regulation: '对照任务的用途是检查受体与调控节点的基线表达，并判断哪些基因在模型中可稳定解码。',
    },
    limit: '对照本身不能说明 DEHP、MEHP 或淫羊藿苷的效应。',
  },
};

const CONTEXTS = {
  mouse: {
    hint: '与 2019 年论文的细胞语境最接近；但它不属于 CellGemma 官方主要验证的 K562 / Tahoe 数据分布。',
    scopeTone: 'outside',
    scopeBadge: '域外探索',
    scopeTitle: '与论文最接近，但不在 CellGemma 官方验证范围内',
    scopeText: '可以尝试用匹配基因词表的小鼠 Leydig 细胞表达谱运行外部推理，但必须把它标成域外探索，并准备独立扰动数据验证。',
    species: 'mouse',
  },
  cellline: {
    hint: '细胞系更容易获得表达谱，但永生化或肿瘤细胞系不等同于论文中的小鼠 Leydig 细胞状态。',
    scopeTone: 'outside',
    scopeBadge: '域外探索',
    scopeTitle: '细胞系便于起步，但生理代表性更弱',
    scopeText: 'TM3、MLTC-1 等细胞系与小鼠标本或原代细胞可能存在明显差异。必须明确细胞系身份，不把结果写成原代 Leydig 细胞结论。',
    species: 'mouse',
  },
  human: {
    hint: '人类细胞更接近 CellGemma 的人类词表，但 2019 年 DEHP + 淫羊藿苷的直接锚点来自小鼠。',
    scopeTone: 'extension',
    scopeBadge: '跨物种延伸',
    scopeTitle: '人类词表较接近，但没有同处理直接锚点',
    scopeText: '可以设计人类 Leydig 细胞外部验证任务，但必须重新建立 DEHP/MEHP/淫羊藿苷的细胞类型特异证据，不能直接移植小鼠结论。',
    species: 'human',
  },
};

const MODULES = {
  steroid: {
    title: '类固醇合成模块',
    mouse: ['Star', 'Cyp11a1', 'Hsd3b1', 'Cyp17a1', 'Hsd17b3', 'Lhcgr'],
    human: ['STAR', 'CYP11A1', 'HSD3B2', 'CYP17A1', 'HSD17B3', 'LHCGR'],
    note: '这是候选关注面板，不是 2019 年论文已经逐项验证的差异基因。CellGemma 输出前不预设上调或下调方向。',
    verify: '睾酮分泌与关键酶蛋白水平',
  },
  oxidative: {
    title: '氧化应激与脂质模块',
    mouse: ['Acsl4', 'Gpx4', 'Prdx2', 'Hmox1', 'Nfe2l2'],
    human: ['ACSL4', 'GPX4', 'PRDX2', 'HMOX1', 'NFE2L2'],
    note: '这些基因用于组织候选假设；2019 年 Leydig 论文的直接表型锚点是睾酮合成，不应把本模块当成论文原始结果。',
    verify: 'ROS、脂质过氧化与细胞活力',
  },
  regulation: {
    title: '受体与转录调控模块',
    mouse: ['Nr5a1', 'Esr1', 'Lhcgr'],
    human: ['NR5A1', 'ESR1', 'LHCGR'],
    note: '表达相关不等于受体激活，也不等于直接结合。需要报告基因、敲低/过表达或蛋白实验验证。',
    verify: '报告基因、扰动实验与蛋白定位',
  },
};

const CHECK_LABELS = {
  profile: '人源、同细胞类型基线表达谱',
  chemistry: '同扰动方案（化合物 / 剂量 / 时长 / 溶剂）',
  controls: '可配准表达谱（基因词表 / 表达单位 / 批次 / 对照 / 解码器）',
  validation: '独立同扰动验证数据',
  wetlab: '同读出的湿实验结果',
};

const state = {
  exposure: 'dehp',
  context: 'human',
  focus: 'steroid',
  checks: {
    profile: false,
    chemistry: false,
    controls: false,
    validation: false,
    wetlab: false,
  },
};

function setExposure(exposure) {
  state.exposure = exposure;
  render();
}

function setContext(context) {
  state.context = context;
  render();
}

function setFocus(focus) {
  state.focus = focus;
  render();
}

function toggleCheck(key) {
  state.checks[key] = !state.checks[key];
  render();
}

function currentReadyCount() {
  return Object.values(state.checks).filter(Boolean).length;
}

function currentGaps() {
  const gaps = Object.entries(state.checks)
    .filter(([, ready]) => !ready)
    .map(([key]) => CHECK_LABELS[key]);
  return gaps.length ? gaps.join('；') : '清单中的材料均已标记为可用，但仍需完成独立验证。';
}

function buildBrief() {
  const exposure = EXPOSURES[state.exposure];
  const context = CONTEXTS[state.context];
  const module = MODULES[state.focus];
  const genes = module[context.species].join(' / ');

  return {
    project: 'EmbryoOxidativeLab · Leydig 细胞扰动假设工作台',
    version: '1.3.0',
    generated_at: new Date().toISOString(),
    mode: 'static_hypothesis_planning_only',
    model_not_run: true,
    scenario: {
      exposure: state.exposure,
      exposure_label: exposure.label,
      context: state.context,
      context_label: context.hint,
      focus_module: state.focus,
      focus_label: module.title,
      species: context.species,
      candidate_genes: module[context.species],
    },
    human_leydig_data_gate: {
      target: 'human Leydig cells',
      required: [
        'human and same cell type',
        'same perturbation compound, dose, duration, vehicle and combination order',
        'registrable expression profile, gene vocabulary, units, batch, control and decoder',
        'quality metadata plus independent same-perturbation validation or wet-lab readout',
      ],
      note: '缺一项只能视为线索，不能当作人源 Leydig 计算证据。',
    },
    readiness: {
      ready_items: currentReadyCount(),
      total_items: Object.keys(state.checks).length,
      percent: Math.round(currentReadyCount() / Object.keys(state.checks).length * 100),
      checks: { ...state.checks },
      note: '仅表示材料准备程度，不代表模型准确率或证据强度。',
    },
    evidence_anchor: {
      doi: '10.1016/j.taap.2019.114612',
      title: 'Icariin protects mouse Leydig cell testosterone synthesis from the adverse effects of di(2-ethylhexyl) phthalate',
      known: exposure.knownShort,
      boundary: '2019 年小鼠 Leydig 细胞实验，不等于人胚胎实验。',
    },
    planned_hypothesis: exposure.hypothesis[state.focus],
    required_next_steps: [
      '核对物种、细胞类型与基线表达谱',
      '准备 DEHP、MEHP、淫羊藿苷的 canonical SMILES、CID、浓度和时长',
      '对齐 CellGemma 基因词表，并保存 ExpressionDecoder 与对照配置',
      '运行 CellGemma 与 ExpressionDecoder，冻结版本和随机种子',
      '用独立数据、qPCR、Western blot、睾酮或 ROS 检测验证',
    ],
    cannot_conclude: exposure.limit,
    boundary: '本页面不运行 CellGemma，不生成基因表达数值，不构成人体剂量、临床或治疗建议。',
  };
}

function render() {
  const exposure = EXPOSURES[state.exposure];
  const context = CONTEXTS[state.context];
  const module = MODULES[state.focus];
  const genes = module[context.species];

  $$('#exposureButtons button').forEach((button) => button.classList.toggle('active', button.dataset.exposure === state.exposure));
  $$('#contextButtons button').forEach((button) => button.classList.toggle('active', button.dataset.context === state.context));
  $$('#focusButtons button').forEach((button) => button.classList.toggle('active', button.dataset.focus === state.focus));
  $$('#readinessChecklist .ly-check').forEach((button) => button.classList.toggle('active', state.checks[button.dataset.check]));

  $('#exposureHint').textContent = exposure.hint;
  $('#contextHint').textContent = context.hint;

  $('#anchorCard').className = `ly-anchor-card ${exposure.anchorTone}`;
  $('#anchorBadge').textContent = exposure.anchorBadge;
  $('#anchorBadge').className = `evidence-pill ${exposure.anchorTone === 'direct' ? '' : exposure.anchorTone}`.trim();
  $('#anchorTitle').textContent = exposure.anchorTitle;
  $('#anchorText').textContent = exposure.anchorText;

  $('#pathKnown').textContent = exposure.pathKnown;
  $('#pathCompute').textContent = `${module.title}候选变化`;
  $('#pathVerify').textContent = module.verify;

  $('#scopeCard').className = `ly-scope ${context.scopeTone}`;
  $('#scopeBadge').textContent = context.scopeBadge;
  $('#scopeBadge').className = `scope-tag ${context.scopeTone}`;
  $('#scopeTitle').textContent = context.scopeTitle;
  $('#scopeText').textContent = context.scopeText;

  $('#moduleTitle').textContent = module.title;
  $('#geneChips').innerHTML = genes.map((gene) => `<code>${gene}</code>`).join('');
  $('#moduleNote').textContent = module.note;

  const ready = currentReadyCount();
  const total = Object.keys(state.checks).length;
  const percent = Math.round(ready / total * 100);
  $('#readinessValue').textContent = `${percent}%`;
  $('#readinessBar').style.width = `${percent}%`;

  $('#briefQuestion').textContent = `${exposure.taskPrefix}如何影响${context.species === 'human' ? '人类' : '小鼠'} Leydig 细胞的${module.title}？`;
  $('#briefHypothesis').textContent = exposure.hypothesis[state.focus];
  $('#briefKnown').textContent = exposure.knownShort;
  $('#briefGaps').textContent = currentGaps();
  $('#briefLimit').textContent = exposure.limit;
}

function exportBrief() {
  const record = buildBrief();
  const blob = new Blob([JSON.stringify(record, null, 2)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `leydig-hypothesis-${state.exposure}-${state.context}-${state.focus}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

$('#exposureButtons').addEventListener('click', (event) => {
  const button = event.target.closest('[data-exposure]');
  if (button) setExposure(button.dataset.exposure);
});

$('#contextButtons').addEventListener('click', (event) => {
  const button = event.target.closest('[data-context]');
  if (button) setContext(button.dataset.context);
});

$('#focusButtons').addEventListener('click', (event) => {
  const button = event.target.closest('[data-focus]');
  if (button) setFocus(button.dataset.focus);
});

$('#readinessChecklist').addEventListener('click', (event) => {
  const button = event.target.closest('[data-check]');
  if (button) toggleCheck(button.dataset.check);
});

$('#btnExportBrief').addEventListener('click', exportBrief);

render();

window.__leydigWorkbench = {
  state,
  buildBrief,
  exposures: EXPOSURES,
  contexts: CONTEXTS,
  modules: MODULES,
};
