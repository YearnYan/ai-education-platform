// ===== API =====
var API_URL = 'https://api.linapi.net/v1/chat/completions';
var API_KEY = 'sk-mTmMGee98f7ANa2LdRHsrKKRlCiw0P6AOFJfw9AfSvysO3VX';
var MODEL = 'gemini-3-flash-preview';

function callAI(messages) {
  return fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + API_KEY },
    body: JSON.stringify({ model: MODEL, messages: messages, temperature: 0.6, max_tokens: 4096 })
  }).then(function(res) {
    if (!res.ok) {
      return res.text().then(function(t) { throw new Error('API ' + res.status); });
    }
    return res.json();
  }).then(function(data) {
    if (!data.choices || !data.choices[0] || !data.choices[0].message) throw new Error('API返回异常');
    return data.choices[0].message.content;
  });
}

function parseJSONArray(text) {
  var match = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  var raw = match ? match[1].trim() : text.trim();
  var arrMatch = raw.match(/\[[\s\S]*\]/);
  if (arrMatch) { try { return JSON.parse(arrMatch[0]); } catch(e) { console.error('Parse array fail', e.message); } }
  var objMatch = raw.match(/\{[\s\S]*\}/);
  if (objMatch) { try { return [JSON.parse(objMatch[0])]; } catch(e) { console.error('Parse obj fail', e.message); } }
  throw new Error('JSON解析失败');
}

function shuffleArray(arr) {
  var a = arr.slice();
  for (var i = a.length - 1; i > 0; i--) {
    var j = Math.floor(Math.random() * (i + 1));
    var t = a[i]; a[i] = a[j]; a[j] = t;
  }
  return a;
}

function shuffleChoices(choices, answerIdx) {
  if (!choices || choices.length < 4) return { items: choices || [], correct: answerIdx || 0 };
  var correctText = choices[answerIdx] || choices[0];
  var shuffled = shuffleArray(choices);
  var newIdx = 0;
  for (var i = 0; i < shuffled.length; i++) {
    if (shuffled[i] === correctText) { newIdx = i; break; }
  }
  return { items: shuffled, correct: newIdx };
}

var GRADE_BAND_RULES = {
  p: { label: '小学', difficultyRange: [1, 3], style: '以基础识别与一步到两步推理为主，题干短句、信息量适中。' },
  j: { label: '初中', difficultyRange: [2, 4], style: '以单元综合和中考中档题为主，强调多条件审题与陷阱识别。' },
  s: { label: '高中', difficultyRange: [2, 5], style: '以高考风格题为主，强调多条件、跨知识点综合和推理链条。' }
};

var GRADE_PROFILE_RULES = {
  p3: '小学三年级：以基础概念和单一情境为主，避免过长材料和复杂综合。',
  p4: '小学四年级：可加入两步推理，适度加入表格或图文信息。',
  p5: '小学五年级：可加入多条件筛选与信息整合，强调关键条件提取。',
  p6: '小学六年级：可加入比例、分数、百分数和综合应用情境。',
  j1: '初一：聚焦新课基础和概念辨析，不做中考压轴强度。',
  j2: '初二：允许中等综合推理，强调条件转换与隐含条件识别。',
  j3: '初三：贴近中考综合难度，突出常见误判点。',
  s1: '高一：围绕必修基础和综合应用，不做高考压轴难度。',
  s2: '高二：贴近学考和高考中档综合题，强调跨章节审题。',
  s3: '高三：贴近高考中高难题，允许压轴式思维但必须可解析。'
};

var SUBJECT_SCOPE_RULES = {
  语文: {
    p: {
      focus: ['字词句基础', '病句与标点', '记叙文/说明文基础阅读', '作文审题立意基础'],
      avoid: ['高中文言文深度鉴赏', '复杂论文论证术语'],
      hardReject: ['导数', '电磁感应', '化学平衡', 'DNA复制']
    },
    j: {
      focus: ['现代文阅读', '文言文基础', '古诗文理解', '作文审题与立意'],
      avoid: ['高考论述类长文本深度套路', '大学写作理论'],
      hardReject: ['导数', '电磁感应', '化学平衡', 'DNA复制']
    },
    s: {
      focus: ['论述类/实用类文本阅读', '古诗文深度理解', '作文任务驱动审题'],
      avoid: ['大学中文系理论术语', '偏学术研究型题目'],
      hardReject: ['电磁感应', '化学平衡', 'DNA复制']
    }
  },
  数学: {
    p: {
      focus: ['四则运算', '分数小数百分数', '简单几何周长面积', '应用题条件提取'],
      avoid: ['函数导数', '三角函数', '解析几何圆锥曲线'],
      hardReject: ['导数', '三角函数', '圆锥曲线', '复数']
    },
    j: {
      focus: ['代数方程不等式', '函数初步', '平面几何', '概率统计基础'],
      avoid: ['导数积分', '高考压轴式函数综合'],
      hardReject: ['导数', '积分', '复数', '参数方程']
    },
    s: {
      focus: ['函数与导数', '三角向量数列', '立体几何与解析几何', '概率统计综合'],
      avoid: ['大学高等数学证明题', '超出高中课标的竞赛题'],
      hardReject: ['偏微分', '拉格朗日乘子', '傅里叶变换']
    }
  },
  英语: {
    p: {
      focus: ['基础词汇句型', '时态语态基础', '情景对话', '短文阅读'],
      avoid: ['高阶学术词汇', '大学英语语法术语'],
      hardReject: ['导数', '电磁感应', '化学平衡']
    },
    j: {
      focus: ['时态语态', '从句与非谓语基础', '完形与阅读理解', '写作审题'],
      avoid: ['GRE/雅思学术词汇体系', '大学语言学术语'],
      hardReject: ['导数', '电磁感应', '化学平衡']
    },
    s: {
      focus: ['高考阅读与完形', '语法填空', '应用文/读后续写审题'],
      avoid: ['大学翻译理论术语', '语言学研究型题干'],
      hardReject: ['电磁感应', '化学平衡']
    }
  },
  物理: {
    j: {
      focus: ['力学基础', '简单电路', '光学热学基础', '实验现象判断'],
      avoid: ['电磁感应定量综合', '动量与能量高阶综合'],
      hardReject: ['电磁感应', '动量守恒', '楞次定律', '麦克斯韦']
    },
    s: {
      focus: ['力学综合', '电磁学', '热学与光学', '实验与图像分析'],
      avoid: ['大学物理推导证明', '竞赛超纲模型'],
      hardReject: ['量子场论', '薛定谔方程']
    }
  },
  化学: {
    j: {
      focus: ['物质变化与化学方程式', '酸碱盐基础', '实验现象与推断'],
      avoid: ['化学平衡常数计算', '有机反应机理深度推导'],
      hardReject: ['化学平衡常数', '电极电势', '焓变计算']
    },
    s: {
      focus: ['反应原理与平衡', '有机化学基础', '化学实验探究', '离子反应'],
      avoid: ['大学有机机理深度证明', '竞赛超纲推导'],
      hardReject: ['量子化学', '配位场理论']
    }
  },
  生物: {
    j: {
      focus: ['细胞结构功能', '遗传基础', '生态系统基础', '实验分析'],
      avoid: ['分子生物学高阶机制', '大学实验技术细节'],
      hardReject: ['PCR引物设计', '蛋白质组学', '转录组测序']
    },
    s: {
      focus: ['细胞代谢', '遗传与进化', '稳态与调节', '实验与数据解读'],
      avoid: ['大学生化实验细节', '科研方法学术语堆砌'],
      hardReject: ['单细胞测序', 'CRISPR原理推导']
    }
  },
  历史: {
    j: {
      focus: ['中国史与世界史基础线索', '时序判断', '史实与结论对应'],
      avoid: ['史学理论学术争鸣', '大学论文式设问'],
      hardReject: ['导数', '电磁感应', '化学平衡']
    },
    s: {
      focus: ['中外历史综合比较', '史料实证', '原因影响类高考设问'],
      avoid: ['大学史学方法论深度讨论', '偏研究论文化题干'],
      hardReject: ['电磁感应', '化学平衡']
    }
  },
  地理: {
    j: {
      focus: ['地图经纬与地形', '气候与河流', '区域地理基础'],
      avoid: ['复杂模型化定量推导', '大学地理信息系统术语'],
      hardReject: ['导数', '电磁感应', '化学平衡']
    },
    s: {
      focus: ['自然地理规律', '人文地理区位', '区域综合与图表判读'],
      avoid: ['大学GIS算法细节', '科研论文式方法论'],
      hardReject: ['电磁感应', '化学平衡']
    }
  },
  政治: {
    j: {
      focus: ['道德法治基础', '国家制度常识', '时政情境判断'],
      avoid: ['大学政治学理论术语', '学术论文式设问'],
      hardReject: ['导数', '电磁感应', '化学平衡']
    },
    s: {
      focus: ['经济政治文化哲学', '时政材料分析', '观点论证与辨析'],
      avoid: ['大学政治学研究方法', '抽象哲学原典深度考据'],
      hardReject: ['电磁感应', '化学平衡']
    }
  }
};

function getGradeBandKey(gradeId) {
  if (!gradeId) return '';
  return String(gradeId).charAt(0);
}

function getGradeMetaById(gradeId) {
  for (var i = 0; i < GRADES.length; i++) {
    if (GRADES[i].id === gradeId) return GRADES[i];
  }
  return null;
}

function getSubjectScopeRule(gradeId, subject) {
  var bandKey = getGradeBandKey(gradeId);
  var subjectRule = SUBJECT_SCOPE_RULES[subject];
  if (subjectRule && subjectRule[bandKey]) return subjectRule[bandKey];
  return {
    focus: ['严格贴合课程标准与教材常规考点'],
    avoid: ['跨学段超纲内容'],
    hardReject: []
  };
}

function buildGenerationPrompt(gradeId, gradeLabel, subject, count) {
  var bandKey = getGradeBandKey(gradeId);
  var bandRule = GRADE_BAND_RULES[bandKey] || GRADE_BAND_RULES.j;
  var gradeRule = GRADE_PROFILE_RULES[gradeId] || '';
  var subjectRule = getSubjectScopeRule(gradeId, subject);

  return [
    '你是中国K12命题教研专家，请严格按用户选择出题。',
    '【用户选择】',
    '- 年级ID：' + gradeId,
    '- 年级：' + gradeLabel,
    '- 科目：' + subject,
    '- 数量：' + count + '题',
    '',
    '【年级约束】',
    '- 学段：' + bandRule.label,
    '- 难度范围：' + bandRule.difficultyRange[0] + '-' + bandRule.difficultyRange[1] + '（整数）',
    '- 出题风格：' + bandRule.style,
    '- 年级特征：' + gradeRule,
    '',
    '【科目约束】',
    '- 仅允许知识范围：' + subjectRule.focus.join('、'),
    '- 禁止出现：' + subjectRule.avoid.join('、'),
    '',
    '【任务要求】',
    '1. 一次生成' + count + '道题，题目知识点尽量不重复。',
    '2. 每题都要有审题训练价值：表面考点和真实考点可有偏差，或设置常见误判陷阱。',
    '3. 每题必须提供三组四选一选项（知识点/方法/陷阱），每组1个正确+3个高迷惑干扰项。',
    '4. 题目必须是纯文本，不允许Markdown、代码块、LaTeX。',
    '5. 严格匹配用户选择，不得混入其他年级或其他科目内容。',
    '',
    '【输出格式】',
    '只输出JSON数组，不要输出其他文字。每个对象字段必须完整：',
    '[{"grade_id":"'+gradeId+'","grade_label":"'+gradeLabel+'","subject":"'+subject+'","topic":"知识点名称","question":"题目内容","difficulty":3,"kp_choices":["正确知识点","干扰1","干扰2","干扰3"],"kp_answer":0,"method_choices":["正确方法","干扰1","干扰2","干扰3"],"method_answer":0,"trap_choices":["正确陷阱","干扰1","干扰2","干扰3"],"trap_answer":0,"explanation":"解析"}]',
    '',
    '【强约束】',
    '- grade_id 必须始终为 "' + gradeId + '"',
    '- grade_label 必须始终为 "' + gradeLabel + '"',
    '- subject 必须始终为 "' + subject + '"',
    '- difficulty 必须是 ' + bandRule.difficultyRange[0] + '-' + bandRule.difficultyRange[1] + ' 的整数',
    '- 只能输出' + count + '个对象'
  ].join('\n');
}

function sanitizePlainText(text) {
  if (text === null || text === undefined) return '';
  var t = String(text);
  t = t.replace(/```(?:json)?/gi, '').replace(/```/g, '');
  t = t.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');
  t = t.replace(/�/g, '');
  t = t.replace(/[ \t]+/g, ' ');
  t = t.replace(/\s*\n\s*/g, '\n').trim();
  return t;
}

function sanitizeMathText(text) {
  var t = sanitizePlainText(text);

  t = t.replace(/\$\$/g, '').replace(/\$/g, '');
  t = t.replace(/\\\(|\\\)|\\\[|\\\]/g, '');
  t = t.replace(/\\left|\\right|\\,/g, '');
  t = t.replace(/\\frac\s*\{([^{}]+)\}\s*\{([^{}]+)\}/g, '$1/$2');
  t = t.replace(/\\sqrt\s*\{([^{}]+)\}/g, '根号$1');
  t = t.replace(/(^|[^a-zA-Z])sqrt\s*\(\s*([^)]+?)\s*\)/gi, function(_, p1, p2) {
    return p1 + '根号' + p2;
  });
  t = t.replace(/√\s*([A-Za-z0-9一二三四五六七八九十]+)/g, '根号$1');

  t = t.replace(/≥|\\geq|\\ge/gi, '大于等于');
  t = t.replace(/≤|\\leq|\\le/gi, '小于等于');
  t = t.replace(/≠|\\neq/gi, '不等于');
  t = t.replace(/≈|\\approx/gi, '约等于');
  t = t.replace(/±|\\pm/gi, '正负');
  t = t.replace(/∞|\\infty/gi, '无穷大');
  t = t.replace(/×|\\times|\\cdot/gi, '*');
  t = t.replace(/÷|\\div/gi, '/');
  t = t.replace(/²/g, '^2').replace(/³/g, '^3').replace(/ⁿ/g, '^n');

  return t;
}

function sanitizeBySubject(text, subject) {
  if (subject === '数学' || subject === '物理' || subject === '化学') return sanitizeMathText(text);
  return sanitizePlainText(text);
}

function sanitizeChoiceArray(list, subject) {
  if (!Array.isArray(list)) return [];
  var out = [];
  for (var i = 0; i < list.length; i++) {
    out.push(sanitizeBySubject(list[i], subject));
  }
  return out;
}

function sanitizeQuestionItem(q, subject) {
  q.grade_id = sanitizePlainText(q.grade_id || '');
  q.grade_label = sanitizePlainText(q.grade_label || '');
  q.subject = sanitizePlainText(q.subject || '');
  q.topic = sanitizeBySubject(q.topic || '', subject);
  q.question = sanitizeBySubject(q.question, subject);
  q.explanation = sanitizeBySubject(q.explanation || '', subject);
  q.kp_choices = sanitizeChoiceArray(q.kp_choices, subject);
  q.method_choices = sanitizeChoiceArray(q.method_choices, subject);
  q.trap_choices = sanitizeChoiceArray(q.trap_choices, subject);
  return q;
}

function normalizeTag(text) {
  return sanitizePlainText(text).replace(/\s+/g, '').toLowerCase();
}

function containsAnyKeyword(text, keywords) {
  if (!keywords || keywords.length === 0) return false;
  var hay = sanitizePlainText(text);
  for (var i = 0; i < keywords.length; i++) {
    if (keywords[i] && hay.indexOf(keywords[i]) !== -1) return true;
  }
  return false;
}

function clampAnswerIndex(value) {
  if (typeof value !== 'number' || isNaN(value)) return 0;
  if (value < 0) return 0;
  if (value > 3) return 3;
  return Math.round(value);
}

function isQuestionMatchedSelection(q, gradeId, gradeLabel, subject, subjectRule) {
  if (normalizeTag(q.grade_id) !== normalizeTag(gradeId)) return false;

  var normalizedSubject = normalizeTag(subject);
  var normalizedQuestionSubject = normalizeTag(q.subject);
  if (!normalizedQuestionSubject) return false;
  if (normalizedQuestionSubject !== normalizedSubject && normalizedQuestionSubject.indexOf(normalizedSubject) === -1) return false;

  if (q.grade_label) {
    var gradeMeta = getGradeMetaById(gradeId);
    var normalizedQuestionGradeLabel = normalizeTag(q.grade_label);
    var gradeAlias = [gradeLabel];
    if (gradeMeta && gradeMeta.desc) gradeAlias.push(gradeMeta.desc);
    var labelMatched = false;
    for (var i = 0; i < gradeAlias.length; i++) {
      if (normalizedQuestionGradeLabel === normalizeTag(gradeAlias[i])) {
        labelMatched = true;
        break;
      }
    }
    if (!labelMatched) return false;
  }

  var corpus = [q.topic, q.question, q.explanation].join('\n');
  if (containsAnyKeyword(corpus, subjectRule.hardReject || [])) return false;
  return true;
}

function generateBatch(gradeId, gradeLabel, subject, count) {
  var bandRule = GRADE_BAND_RULES[getGradeBandKey(gradeId)] || GRADE_BAND_RULES.j;
  var subjectRule = getSubjectScopeRule(gradeId, subject);
  var prompt = buildGenerationPrompt(gradeId, gradeLabel, subject, count);

  return callAI([
    { role: 'system', content: '你是严格执行用户配置的K12命题助手，任何与配置不一致的题目都必须重写。' },
    { role: 'user', content: prompt }
  ]).then(function(raw) {
    var questions = parseJSONArray(raw);
    var valid = [];
    var minDiff = bandRule.difficultyRange[0];
    var maxDiff = bandRule.difficultyRange[1];
    var defaultDiff = Math.round((minDiff + maxDiff) / 2);

    for (var i = 0; i < questions.length; i++) {
      if (!questions[i] || typeof questions[i] !== 'object') continue;
      var q = sanitizeQuestionItem(questions[i], subject);
      if (!q.question || !q.kp_choices || !q.method_choices || !q.trap_choices) continue;
      if (q.kp_choices.length < 4 || q.method_choices.length < 4 || q.trap_choices.length < 4) continue;
      if (!isQuestionMatchedSelection(q, gradeId, gradeLabel, subject, subjectRule)) continue;

      q.kp_choices = q.kp_choices.slice(0, 4);
      q.method_choices = q.method_choices.slice(0, 4);
      q.trap_choices = q.trap_choices.slice(0, 4);
      q.kp_answer = clampAnswerIndex(q.kp_answer);
      q.method_answer = clampAnswerIndex(q.method_answer);
      q.trap_answer = clampAnswerIndex(q.trap_answer);

      q.difficulty = typeof q.difficulty === 'number' ? Math.round(q.difficulty) : defaultDiff;
      if (q.difficulty < minDiff) q.difficulty = minDiff;
      if (q.difficulty > maxDiff) q.difficulty = maxDiff;

      q.kp_shuffled = shuffleChoices(q.kp_choices, q.kp_answer);
      q.method_shuffled = shuffleChoices(q.method_choices, q.method_answer);
      q.trap_shuffled = shuffleChoices(q.trap_choices, q.trap_answer);
      valid.push(q);
    }

    if (valid.length === 0) throw new Error('生成结果与所选年级/科目不匹配，请重试');
    return valid;
  });
}

// ===== PREFETCH PIPELINE =====
// Core idea: maintain a PIPELINE of generation promises.
// We can have MULTIPLE generations in flight simultaneously.
// This is the key difference — not one-at-a-time, but parallel prefetch.
//
// Timeline:
//   t=0: fire batch A (3q) + batch B (3q) in PARALLEL
//   t=5s: batch A arrives → user starts doing questions, batch B still in flight
//   t=8s: batch B arrives → buffer has 3+ questions, fire batch C
//   t=18s: user finishes question 3 → buffer still has questions from B, no wait
//
// Rule: always keep at least 1 generation in flight. Fire new one whenever one completes.

var questionBuffer = [];
var activeGenerations = 0; // how many API calls currently in flight
var MAX_PARALLEL = 2;      // max simultaneous generations
var BATCH_SIZE = 3;
var bufferWaiters = [];     // callbacks waiting for questions

function getGradeLabel() {
  for (var i = 0; i < GRADES.length; i++) {
    if (GRADES[i].id === state.grade) return GRADES[i].label;
  }
  return '';
}

function pumpPipeline() {
  if (!state.grade || !state.subject) return;
  // Don't over-generate: stop if buffer already large
  if (questionBuffer.length >= 9) return;
  // Fill up to MAX_PARALLEL simultaneous requests
  while (activeGenerations < MAX_PARALLEL) {
    activeGenerations++;
    updateBufferUI();
    generateBatch(state.grade, getGradeLabel(), state.subject, BATCH_SIZE)
      .then(function(questions) {
        for (var i = 0; i < questions.length; i++) questionBuffer.push(questions[i]);
        activeGenerations--;
        updateBufferUI();
        // Wake waiters
        while (bufferWaiters.length > 0 && questionBuffer.length > 0) {
          var fn = bufferWaiters.shift();
          fn();
        }
        // Keep pipeline flowing
        pumpPipeline();
      })
      .catch(function(e) {
        console.error('Generation error:', e);
        activeGenerations--;
        // Retry after delay
        setTimeout(pumpPipeline, 2000);
      });
  }
}

function getNextQuestion() {
  if (questionBuffer.length === 0) return null;
  var q = questionBuffer.shift();
  // Keep pipeline pumping
  pumpPipeline();
  updateBufferUI();
  return q;
}

function updateBufferUI() {
  var el = document.getElementById('bufferIndicator');
  if (!el) return;
  if (activeGenerations > 0) {
    el.textContent = '预加载中... (' + questionBuffer.length + '题就绪)';
    el.classList.add('visible');
  } else if (questionBuffer.length > 0) {
    el.textContent = questionBuffer.length + '题就绪';
    el.classList.add('visible');
    setTimeout(function() { el.classList.remove('visible'); }, 1500);
  } else {
    el.classList.remove('visible');
  }
}

// ===== APP STATE =====
var GRADES = [
  { id: 'p3', label: '小学三年级', desc: '三年级' },
  { id: 'p4', label: '小学四年级', desc: '四年级' },
  { id: 'p5', label: '小学五年级', desc: '五年级' },
  { id: 'p6', label: '小学六年级', desc: '六年级' },
  { id: 'j1', label: '初一', desc: '七年级' },
  { id: 'j2', label: '初二', desc: '八年级' },
  { id: 'j3', label: '初三', desc: '九年级' },
  { id: 's1', label: '高一', desc: '十年级' },
  { id: 's2', label: '高二', desc: '十一年级' },
  { id: 's3', label: '高三', desc: '十二年级' }
];
var SUBJECTS_BY_GRADE = {
  p3: ['语文', '数学', '英语'],
  p4: ['语文', '数学', '英语'],
  p5: ['语文', '数学', '英语'],
  p6: ['语文', '数学', '英语'],
  j1: ['语文', '数学', '英语', '物理', '化学', '生物', '历史', '地理', '政治'],
  j2: ['语文', '数学', '英语', '物理', '化学', '生物', '历史', '地理', '政治'],
  j3: ['语文', '数学', '英语', '物理', '化学', '生物', '历史', '地理', '政治'],
  s1: ['语文', '数学', '英语', '物理', '化学', '生物', '历史', '地理', '政治'],
  s2: ['语文', '数学', '英语', '物理', '化学', '生物', '历史', '地理', '政治'],
  s3: ['语文', '数学', '英语', '物理', '化学', '生物', '历史', '地理', '政治']
};
var state = {
  grade: null, subject: null, mode: 'quick',
  currentQuestion: null, questionNum: 0,
  selected: { kp: -1, method: -1, trap: -1 },
  challengeResults: [], challengeQuestions: [], challengeIndex: 0,
  totalCount: 0, correctCount: 0, streak: 0
};

// --- Stats ---
function loadStats() {
  try {
    var s = JSON.parse(localStorage.getItem('tigan_stats_v2'));
    if (s) { state.totalCount = s.totalCount||0; state.correctCount = s.correctCount||0; state.streak = s.streak||0; }
  } catch(e) {}
  updateStatsUI();
}
function saveStats() {
  localStorage.setItem('tigan_stats_v2', JSON.stringify({
    totalCount: state.totalCount, correctCount: state.correctCount, streak: state.streak
  }));
}
function updateStatsUI() {
  document.getElementById('totalCount').textContent = state.totalCount;
  document.getElementById('avgScore').textContent = state.totalCount > 0
    ? Math.round(state.correctCount / state.totalCount * 100) + '%' : '-';
  document.getElementById('streak').textContent = state.streak;
}

// --- Screen ---
function showScreen(id) {
  var screens = document.querySelectorAll('.screen');
  for (var i = 0; i < screens.length; i++) screens[i].classList.remove('active');
  document.getElementById(id).classList.add('active');
  document.body.setAttribute('data-screen', id);
  window.scrollTo(0, 0);
}

// --- Setup ---
function renderSetup() {
  var g = document.getElementById('gradeGrid'), h = '';
  for (var i = 0; i < GRADES.length; i++) {
    var gr = GRADES[i];
    h += '<div class="chip" data-grade="'+gr.id+'" onclick="selectGrade(\''+gr.id+'\')">'+gr.label+'<br><small style="font-size:12px;opacity:0.5">'+gr.desc+'</small></div>';
  }
  g.innerHTML = h;
  renderSubjects();
}
function selectGrade(id) {
  state.grade = id; state.subject = null;
  var c = document.querySelectorAll('#gradeGrid .chip');
  for (var i = 0; i < c.length; i++) c[i].classList.toggle('active', c[i].getAttribute('data-grade')===id);
  renderSubjects(); checkReady();
}
function renderSubjects() {
  var g = document.getElementById('subjectGrid');
  if (!state.grade) { g.innerHTML = '<div style="grid-column:1/-1;text-align:center;color:var(--text2);font-size:15px;padding:16px;">请先选择年级</div>'; return; }
  var s = SUBJECTS_BY_GRADE[state.grade], h = '';
  for (var i = 0; i < s.length; i++) h += '<div class="chip" data-subject="'+s[i]+'" onclick="selectSubject(\''+s[i]+'\')">'+s[i]+'</div>';
  g.innerHTML = h;
}
function selectSubject(name) {
  state.subject = name;
  var c = document.querySelectorAll('#subjectGrid .chip');
  for (var i = 0; i < c.length; i++) c[i].classList.toggle('active', c[i].getAttribute('data-subject')===name);
  checkReady();
}
function selectMode(mode) {
  state.mode = mode;
  var c = document.querySelectorAll('.mode-card');
  for (var i = 0; i < c.length; i++) c[i].classList.toggle('active', c[i].getAttribute('data-mode')===mode);
}
function checkReady() {
  document.getElementById('startBtn').disabled = !(state.grade && state.subject);
}

// --- Step-based choice flow ---
var STEPS = [
  { key: 'kp', label: '这道题考的是什么知识点？', dataKey: 'kp_shuffled' },
  { key: 'method', label: '用什么方法切入？', dataKey: 'method_shuffled' },
  { key: 'trap', label: '陷阱在哪？', dataKey: 'trap_shuffled' }
];
var currentStep = 0;
var choiceToken = 0;

function getFirstMissingStepIndex() {
  for (var i = 0; i < STEPS.length; i++) {
    if (state.selected[STEPS[i].key] === -1) return i;
  }
  return -1;
}

function selectChoice(idx) {
  var stepIndex = currentStep;
  var step = STEPS[stepIndex];
  if (!step) return;
  state.selected[step.key] = idx;
  var items = document.getElementById('choiceOptions').querySelectorAll('.choice-item');
  for (var i = 0; i < items.length; i++) items[i].classList.toggle('selected', i === idx);
  // 只处理最后一次点击，避免快速连点导致步骤跳过
  choiceToken++;
  choiceToken++;
  var token = choiceToken;
  setTimeout(function() {
    if (token !== choiceToken) return;
    if (stepIndex < 2) {
      if (currentStep !== stepIndex) return;
      currentStep = stepIndex + 1;
      transitionToStep();
    }
    else { submitAnswer(); }
  }, 300);
}
function transitionToStep() {
  var card = document.getElementById('choiceCard');
  card.classList.add('swapping');
  setTimeout(function() { renderCurrentStep(); card.classList.remove('swapping'); }, 150);
}
function renderCurrentStep() {
  var step = STEPS[currentStep], q = state.currentQuestion, data = q[step.dataKey];
  document.getElementById('choiceStepNum').textContent = (currentStep+1) + ' / 3';
  document.getElementById('choiceLabel').textContent = step.label;
  for (var i = 0; i < 3; i++) {
    var dot = document.getElementById('stepDot'+i);
    dot.className = 'step-dot';
    if (i < currentStep) dot.classList.add('done');
    else if (i === currentStep) dot.classList.add('active');
  }
  var c = document.getElementById('choiceOptions'), labels = ['A','B','C','D'], h = '';
  for (var i = 0; i < data.items.length; i++) {
    h += '<div class="choice-item" onclick="selectChoice('+i+')"><span class="choice-letter">'+labels[i]+'</span><span class="choice-text">'+data.items[i]+'</span></div>';
  }
  c.innerHTML = h;
}

// --- Training ---
function startTraining() {
  questionBuffer = [];
  activeGenerations = 0;
  bufferWaiters = [];
  state.questionNum = 0;
  if (state.mode === 'challenge') {
    state.challengeResults = []; state.challengeQuestions = []; state.challengeIndex = 0;
  }
  showScreen('loadingScreen');
  document.getElementById('loadingText').textContent = 'AI正在准备题目...';
  document.getElementById('loadingProgress').textContent = '';

  // Fire TWO parallel batches: one for immediate use, one for buffer
  var firstReady = false;
  var retries = 0;

  function fireFirst() {
    activeGenerations++;
    generateBatch(state.grade, getGradeLabel(), state.subject, BATCH_SIZE).then(function(questions) {
      activeGenerations--;
      for (var i = 0; i < questions.length; i++) questionBuffer.push(questions[i]);
      if (!firstReady) {
        firstReady = true;
        showNextQuestion();
      }
      pumpPipeline();
    }).catch(function(e) {
      activeGenerations--;
      console.error('First batch fail:', e);
      retries++;
      if (retries < 3) {
        document.getElementById('loadingText').textContent = '重试中(' + retries + '/3)...';
        setTimeout(fireFirst, 1000);
      } else {
        document.getElementById('loadingText').textContent = '出题失败: ' + e.message;
        setTimeout(function() { showScreen('setupScreen'); }, 2500);
      }
    });
  }

  // Fire second batch in parallel — don't wait for first
  function fireSecond() {
    activeGenerations++;
    generateBatch(state.grade, getGradeLabel(), state.subject, BATCH_SIZE).then(function(questions) {
      activeGenerations--;
      for (var i = 0; i < questions.length; i++) questionBuffer.push(questions[i]);
      if (!firstReady && questionBuffer.length > 0) {
        firstReady = true;
        showNextQuestion();
      }
      updateBufferUI();
      pumpPipeline();
    }).catch(function(e) {
      activeGenerations--;
      console.error('Second batch fail:', e);
      // Not critical, pipeline will recover
      pumpPipeline();
    });
  }

  fireFirst();
  fireSecond();
}

function showNextQuestion() {
  var q = getNextQuestion();
  if (!q) {
    showScreen('loadingScreen');
    document.getElementById('loadingText').textContent = '正在加载下一题...';
    pumpPipeline();
    bufferWaiters.push(function() { showNextQuestion(); });
    return;
  }
  state.questionNum++;
  state.currentQuestion = q;
  state.selected = { kp: -1, method: -1, trap: -1 };
  currentStep = 0;
  if (state.mode === 'challenge') state.challengeQuestions.push(q);
  renderQuestion(q);
  showScreen('questionScreen');
}

function renderQuestion(q) {
  var d = q.difficulty || 3;
  var diffLabels = ['','基础','较易','中等','较难','困难'];
  var badge = document.getElementById('diffBadge');
  badge.textContent = diffLabels[d] || '中等';
  badge.className = 'question-badge difficulty-' + d;
  document.getElementById('questionNum').textContent = '第 ' + state.questionNum + ' 题';
  document.getElementById('questionText').textContent = q.question;
  currentStep = 0;
  choiceToken = 0;
  renderCurrentStep();
  var bar = document.getElementById('progressBar');
  if (state.mode === 'challenge') {
    bar.style.display = 'flex';
    var dots = '';
    for (var i = 0; i < 5; i++) {
      var cls = 'progress-dot';
      if (i < state.challengeIndex) cls += ' done';
      else if (i === state.challengeIndex) cls += ' current';
      dots += '<div class="'+cls+'"></div>';
    }
    bar.innerHTML = dots;
  } else { bar.style.display = 'none'; }
}

// --- Submit & Score ---
function submitAnswer() {
  var missingStep = getFirstMissingStepIndex();
  if (missingStep !== -1) {
    if (currentStep !== missingStep) {
      currentStep = missingStep;
      transitionToStep();
    }
    return;
  }
  var q = state.currentQuestion;
  var kpOk = state.selected.kp === q.kp_shuffled.correct;
  var methodOk = state.selected.method === q.method_shuffled.correct;
  var trapOk = state.selected.trap === q.trap_shuffled.correct;
  var score = (kpOk?1:0)+(methodOk?1:0)+(trapOk?1:0);
  state.totalCount++; state.correctCount += score;
  if (score===3) state.streak++; else state.streak = 0;
  saveStats(); updateStatsUI();

  var result = {
    question: q.question, score: score,
    kpCorrect: kpOk, methodCorrect: methodOk, trapCorrect: trapOk,
    kpSelected: q.kp_shuffled.items[state.selected.kp],
    methodSelected: q.method_shuffled.items[state.selected.method],
    trapSelected: q.trap_shuffled.items[state.selected.trap],
    kpAnswer: q.kp_shuffled.items[q.kp_shuffled.correct],
    methodAnswer: q.method_shuffled.items[q.method_shuffled.correct],
    trapAnswer: q.trap_shuffled.items[q.trap_shuffled.correct],
    explanation: q.explanation || ''
  };

  if (state.mode === 'quick') {
    renderFeedback(result);
    showScreen('feedbackScreen');
  } else {
    state.challengeResults.push(result);
    state.challengeIndex++;
    if (state.challengeIndex >= 5) { renderChallengeSummary(); showScreen('summaryScreen'); }
    else showNextQuestion();
  }
}

// --- Feedback ---
function renderFeedback(result) {
  var el = document.getElementById('scoreNum');
  el.textContent = result.score;
  el.className = 'score-number ' + (result.score===3?'perfect':result.score>=2?'good':'bad');
  var items = [
    {label:'知识点',correct:result.kpCorrect,selected:result.kpSelected,answer:result.kpAnswer},
    {label:'方法',correct:result.methodCorrect,selected:result.methodSelected,answer:result.methodAnswer},
    {label:'陷阱',correct:result.trapCorrect,selected:result.trapSelected,answer:result.trapAnswer}
  ];
  var c = document.getElementById('evalContainer'), h = '';
  for (var i = 0; i < items.length; i++) {
    var it = items[i], st = it.correct?'correct':'wrong', icon = it.correct?'\u2705':'\u274c';
    h += '<div class="eval-item '+st+'"><div class="eval-label">'+icon+' '+it.label+'判断：'+(it.correct?'正确':'错误')+'</div><div class="eval-comment">';
    if (!it.correct) h += '你选了：'+it.selected+'<br>正确答案：'+it.answer;
    else h += it.answer;
    h += '</div></div>';
  }
  c.innerHTML = h;
  document.getElementById('correctAnalysis').innerHTML = '<h4>解析</h4><p>'+(result.explanation||'暂无解析')+'</p>';
}

function renderChallengeSummary() {
  var total = 0;
  for (var i = 0; i < state.challengeResults.length; i++) total += state.challengeResults[i].score;
  var el = document.getElementById('summaryScore');
  el.textContent = total;
  el.className = 'score-number '+(total>=12?'perfect':total>=8?'good':'bad');
  var list = document.getElementById('summaryList'), h = '';
  for (var i = 0; i < state.challengeResults.length; i++) {
    var r = state.challengeResults[i];
    var lv = r.score===3?'high':r.score>=2?'mid':'low';
    var p = r.question.length>35?r.question.substring(0,35)+'...':r.question;
    h += '<div class="challenge-summary-item"><div class="challenge-q-num '+lv+'">'+(i+1)+'</div><div class="challenge-q-text">'+p+'</div><div class="challenge-q-score">'+r.score+'/3</div></div>';
  }
  list.innerHTML = h;
  var avg = total/5, tip = '';
  if (avg>=2.5) tip='审题能力很强！你能快速抓住题目的核心考点。';
  else if (avg>=1.5) tip='审题感觉不错，陷阱识别还可以再加强。';
  else tip='多练几轮，重点关注题目中的关键条件和隐含信息。';
  document.getElementById('summaryTip').textContent = tip;
}

function nextQuestion() { showNextQuestion(); }
function backToSetup() {
  questionBuffer=[]; activeGenerations=0; bufferWaiters=[];
  state.streak=0; saveStats(); updateStatsUI(); showScreen('setupScreen');
}

// --- Init ---
loadStats();
renderSetup();
document.body.setAttribute('data-screen', 'setupScreen');
