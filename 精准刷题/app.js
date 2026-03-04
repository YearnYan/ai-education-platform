// API配置
const API_CONFIG = {
    url: 'https://api.linapi.net/v1/chat/completions',
    apiKey: 'sk-mTmMGee98f7ANa2LdRHsrKKRlCiw0P6AOFJfw9AfSvysO3VX',
    model: 'gemini-3-pro-preview'
};

// 应用状态
const appState = {
    currentStep: 1,
    selectedSubject: null,
    selectedGrade: null,
    questions: [],
    currentQuestionIndex: 0,
    answers: {},
    results: null,
    practiceQuestions: [],
    practiceAnswers: {},
    currentPracticeIndex: 0,
    knowledgeMap: {},
    timer: 0,
    timerInterval: null,
    textbookFiles: [],
    textbookContext: '',
    textbookKeyPoints: [],
    isParsingTextbook: false
};

// 学科配置
const subjects = [
    { id: 'chinese', name: '语文', icon: '📚', desc: '阅读、写作、文言文等' },
    { id: 'math', name: '数学', icon: '📐', desc: '数与代数、图形几何、函数等' },
    { id: 'english', name: '英语', icon: '🌍', desc: '语法、阅读、写作等' },
    { id: 'science', name: '科学', icon: '🔬', desc: '观察实验、物质与生命、探究实践' },
    { id: 'moral', name: '道德与法治', icon: '⚖️', desc: '规则意识、公民素养、法治观念' },
    { id: 'physics', name: '物理', icon: '⚡', desc: '力学、电学、光学等' },
    { id: 'chemistry', name: '化学', icon: '🧪', desc: '元素、反应、有机与实验等' },
    { id: 'biology', name: '生物', icon: '🧬', desc: '细胞、遗传、生态与进化等' },
    { id: 'history', name: '历史', icon: '🏺', desc: '古今中外史、时空观念与史料分析' },
    { id: 'geography', name: '地理', icon: '🌏', desc: '地球与地图、区域地理、人地关系' },
    { id: 'politics', name: '思想政治', icon: '🧠', desc: '经济政治、哲学思维、社会责任' }
];

const grades = ['小学三年级', '小学四年级', '小学五年级', '小学六年级', '初一', '初二', '初三', '高一', '高二', '高三'];

const SUPPORTED_TEXTBOOK_EXTENSIONS = ['pdf', 'doc', 'docx', 'jpg', 'jpeg', 'png', 'webp', 'bmp'];
const MAX_TEXTBOOK_CONTEXT_LENGTH = 12000;
const FORMULA_SYMBOL_MAP = {
    alpha: 'α',
    beta: 'β',
    gamma: 'γ',
    delta: 'δ',
    theta: 'θ',
    lambda: 'λ',
    mu: 'μ',
    pi: 'π',
    sigma: 'σ',
    omega: 'ω'
};

if (typeof window !== 'undefined' && window.pdfjsLib) {
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
}

// 获取学科名称
function getSubjectName() {
    const subject = subjects.find(s => s.id === appState.selectedSubject);
    return subject ? subject.name : '';
}

function isTextbookReady() {
    return appState.textbookFiles.some(file => file.status === 'ready' && file.text.length > 0);
}

function canStartDiagnosis() {
    return Boolean(appState.selectedSubject && appState.selectedGrade && isTextbookReady() && !appState.isParsingTextbook);
}

function getDiagnosisStartIssues() {
    const issues = [];
    if (!appState.selectedSubject) issues.push('学科');
    if (!appState.selectedGrade) issues.push('年级');
    if (appState.isParsingTextbook) {
        issues.push('教材解析完成');
    } else if (!isTextbookReady()) {
        issues.push('教材文件上传并解析成功（至少1个）');
    }
    return issues;
}

function formatFileSize(size) {
    if (size < 1024) return `${size}B`;
    if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)}KB`;
    return `${(size / (1024 * 1024)).toFixed(1)}MB`;
}

function getFileExtension(fileName) {
    const segments = String(fileName || '').toLowerCase().split('.');
    return segments.length > 1 ? segments.pop() : '';
}

function escapeHTML(text) {
    return String(text || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function getTextbookStatusMeta(file) {
    if (file.status === 'ready') return { text: '已解析', className: 'ready' };
    if (file.status === 'parsing') return { text: '解析中', className: 'parsing' };
    if (file.status === 'error') return { text: '解析失败', className: 'error' };
    return { text: '等待解析', className: 'pending' };
}

function renderTextbookUploadSection() {
    const readyCount = appState.textbookFiles.filter(file => file.status === 'ready').length;
    const errorCount = appState.textbookFiles.filter(file => file.status === 'error').length;
    const summaryText = appState.isParsingTextbook
        ? '正在解析教材内容，请稍候…'
        : `已上传 ${appState.textbookFiles.length} 个文件，成功解析 ${readyCount} 个${errorCount > 0 ? `，失败 ${errorCount} 个` : ''}`;

    return `
        <div class="textbook-upload-panel">
            <h3 class="textbook-upload-title">上传教材课本（必填）</h3>
            <p class="textbook-upload-subtitle">支持图片 / PDF / WORD（DOC、DOCX），可多次上传且数量不限</p>
            <div class="textbook-upload-actions">
                <button class="btn btn-secondary" id="chooseTextbookBtn" type="button">选择课本文件</button>
                <span class="textbook-upload-summary">${summaryText}</span>
            </div>
            <input id="textbookFileInput" class="textbook-file-input" type="file" multiple accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.webp,.bmp,application/pdf,image/*">
            <div class="textbook-file-list ${appState.textbookFiles.length === 0 ? 'empty' : ''}">
                ${appState.textbookFiles.length === 0
                    ? '<div class="textbook-file-empty">请先上传课本文件，再开始诊断测试</div>'
                    : appState.textbookFiles.map(file => {
                        const statusMeta = getTextbookStatusMeta(file);
                        const fileError = file.error ? `<div class="textbook-file-error">${escapeHTML(file.error)}</div>` : '';
                        return `
                            <div class="textbook-file-item">
                                <div class="textbook-file-main">
                                    <span class="textbook-file-name">${escapeHTML(file.name)}</span>
                                    <span class="textbook-file-size">${formatFileSize(file.size)}</span>
                                </div>
                                <div class="textbook-file-status ${statusMeta.className}">${statusMeta.text}</div>
                                ${fileError}
                            </div>
                        `;
                    }).join('')}
            </div>
        </div>
    `;
}

function readFileAsText(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('文件读取失败'));
        reader.readAsText(file);
    });
}

function readFileAsDataURL(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('文件读取失败'));
        reader.readAsDataURL(file);
    });
}

function readFileAsArrayBuffer(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error('文件读取失败'));
        reader.readAsArrayBuffer(file);
    });
}

function updateTextbookContextFromFiles() {
    const mergedText = appState.textbookFiles
        .filter(file => file.status === 'ready' && file.text)
        .map(file => `【${file.name}】\n${file.text.trim()}`)
        .join('\n\n');
    appState.textbookContext = mergedText.slice(0, MAX_TEXTBOOK_CONTEXT_LENGTH);
}

function normalizeFormulaText(rawText) {
    if (!rawText) return '';
    let text = String(rawText);
    text = text.replace(/\$+/g, '');
    text = text.replace(/\\left|\\right/g, '');
    text = text.replace(/\\cdot/g, '·');
    text = text.replace(/\\times/g, '×');
    text = text.replace(/\\div/g, '÷');
    text = text.replace(/\\pm/g, '±');
    text = text.replace(/\\neq/g, '≠');
    text = text.replace(/\\approx/g, '≈');
    text = text.replace(/\\leq|\\le/g, '≤');
    text = text.replace(/\\geq|\\ge/g, '≥');
    text = text.replace(/\\degree|\\circ/g, '°');
    text = text.replace(/\\sqrt\{([^{}]+)\}/g, '√($1)');
    text = text.replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, '($1)/($2)');
    text = text.replace(/\\vec\{([^{}]+)\}/g, '矢量$1');
    text = text.replace(/\\overrightarrow\{([^{}]+)\}/g, '矢量$1');
    text = text.replace(/\\mathrm\{([^{}]+)\}/g, '$1');
    text = text.replace(/\\text\{([^{}]+)\}/g, '$1');
    text = text.replace(/\\([a-zA-Z]+)/g, (match, symbolName) => FORMULA_SYMBOL_MAP[symbolName] || symbolName);
    text = text.replace(/\^\{([^{}]+)\}/g, '^$1');
    text = text.replace(/_\{([^{}]+)\}/g, '_$1');
    text = text.replace(/[{}]/g, '');
    text = text.replace(/\s{2,}/g, ' ');
    text = text.replace(/undefined|null/gi, '');
    return text.trim();
}

function normalizeQuestionObject(rawQuestion, index) {
    const rawOptions = Array.isArray(rawQuestion?.options)
        ? rawQuestion.options
        : String(rawQuestion?.options || '').split(/\n|\|/).filter(Boolean);

    const options = rawOptions
        .map(opt => normalizeFormulaText(opt))
        .filter(Boolean)
        .slice(0, 4);

    while (options.length < 4) {
        options.push(`选项${String.fromCharCode(65 + options.length)}`);
    }

    const answer = String(rawQuestion?.answer || 'A').trim().toUpperCase();
    const legalAnswer = ['A', 'B', 'C', 'D'].includes(answer) ? answer : 'A';

    return {
        question: normalizeFormulaText(rawQuestion?.question || `第${index + 1}题`),
        options,
        answer: legalAnswer,
        topic: normalizeFormulaText(rawQuestion?.topic || '综合知识点'),
        difficulty: normalizeFormulaText(rawQuestion?.difficulty || ''),
        explanation: normalizeFormulaText(rawQuestion?.explanation || '')
    };
}

function normalizeKnowledgePointList(points) {
    if (!Array.isArray(points)) return [];
    return points.map(item => ({
        ...item,
        name: normalizeFormulaText(item?.name || ''),
        score: Number.isFinite(Number(item?.score)) ? Number(item.score) : 0,
        correct: Number.isFinite(Number(item?.correct)) ? Number(item.correct) : 0,
        total: Number.isFinite(Number(item?.total)) ? Number(item.total) : 0
    }));
}

function normalizeQuestionList(rawQuestions) {
    if (Array.isArray(rawQuestions)) {
        return rawQuestions.map((item, index) => normalizeQuestionObject(item, index));
    }
    if (Array.isArray(rawQuestions?.questions)) {
        return rawQuestions.questions.map((item, index) => normalizeQuestionObject(item, index));
    }
    if (Array.isArray(rawQuestions?.data)) {
        return rawQuestions.data.map((item, index) => normalizeQuestionObject(item, index));
    }
    return [];
}

function toDisplayText(text) {
    return escapeHTML(normalizeFormulaText(text)).replace(/\n/g, '<br>');
}

function toggleOptionSelectionUI(optionItems, selectedValue) {
    optionItems.forEach(item => {
        const value = item.dataset.option || item.dataset.practiceOption;
        item.classList.toggle('selected', value === selectedValue);
    });
}

function selectDiagnosisOption(optionValue) {
    appState.answers[appState.currentQuestionIndex] = optionValue;
    const optionItems = document.querySelectorAll('.option-item[data-option]');
    toggleOptionSelectionUI(optionItems, optionValue);
    const submitBtn = document.getElementById('submitQuiz');
    if (submitBtn) {
        submitBtn.textContent = `提交试卷 (${Object.keys(appState.answers).length}/${appState.questions.length})`;
    }
}

function selectPracticeOption(optionValue) {
    appState.practiceAnswers[appState.currentPracticeIndex] = optionValue;
    const optionItems = document.querySelectorAll('.option-item[data-practice-option]');
    toggleOptionSelectionUI(optionItems, optionValue);
    const submitBtn = document.getElementById('submitPractice');
    if (submitBtn) {
        submitBtn.textContent = `完成练习 (${Object.keys(appState.practiceAnswers).length}/${appState.practiceQuestions.length})`;
    }
}

function sanitizeAndFixQuestionCount(rawQuestions, expectedCount) {
    const list = normalizeQuestionList(rawQuestions);
    if (list.length === 0) return list;

    if (list.length > expectedCount) {
        return list.slice(0, expectedCount);
    }

    if (list.length < expectedCount) {
        const paddedList = [...list];
        while (paddedList.length < expectedCount) {
            const baseQuestion = list[paddedList.length % list.length];
            paddedList.push({
                ...baseQuestion,
                question: `${baseQuestion.question}（变式${paddedList.length + 1}）`
            });
        }
        return paddedList;
    }

    return list;
}

function toSafeRadarLabel(text) {
    return normalizeFormulaText(String(text || '')).replace(/<br\s*\/?>/gi, ' ');
}

async function extractTextFromPdf(file) {
    if (!window.pdfjsLib) {
        throw new Error('PDF 解析库未加载完成，请稍后重试');
    }
    const arrayBuffer = await readFileAsArrayBuffer(file);
    const loadingTask = window.pdfjsLib.getDocument({ data: arrayBuffer });
    const pdfDoc = await loadingTask.promise;
    let text = '';
    for (let pageIndex = 1; pageIndex <= pdfDoc.numPages; pageIndex++) {
        const page = await pdfDoc.getPage(pageIndex);
        const content = await page.getTextContent();
        text += content.items.map(item => item.str).join(' ') + '\n';
    }
    return text;
}

async function extractTextFromDocx(file) {
    if (!window.mammoth) {
        throw new Error('WORD 解析库未加载完成，请稍后重试');
    }
    const arrayBuffer = await readFileAsArrayBuffer(file);
    const result = await window.mammoth.extractRawText({ arrayBuffer });
    return result.value || '';
}

async function extractTextFromImageByAI(file) {
    const imageDataURL = await readFileAsDataURL(file);
    const response = await callAI('', {
        temperature: 0.2,
        maxTokens: 1800,
        messages: [
            {
                role: 'system',
                content: '你是教材OCR助手。请准确提取图片中的文字与公式，公式请转换为前端可读符号，不要使用LaTeX命令。'
            },
            {
                role: 'user',
                content: [
                    {
                        type: 'text',
                        text: '请提取这张教材图片中的核心内容，输出纯文本。'
                    },
                    {
                        type: 'image_url',
                        image_url: {
                            url: imageDataURL
                        }
                    }
                ]
            }
        ]
    });
    return response;
}

async function extractTextFromDocByAI(file) {
    const dataURL = await readFileAsDataURL(file);
    const truncatedData = dataURL.slice(0, 120000);
    const response = await callAI(`以下是教材DOC文件的Base64数据片段，请尽力提取可识别文本并总结为原文内容：\n${truncatedData}`, {
        temperature: 0.2,
        maxTokens: 1800
    });
    return response;
}

async function extractTextbookText(file, extension) {
    if (extension === 'pdf') return extractTextFromPdf(file);
    if (extension === 'docx') return extractTextFromDocx(file);
    if (['jpg', 'jpeg', 'png', 'webp', 'bmp'].includes(extension)) return extractTextFromImageByAI(file);
    if (extension === 'doc') return extractTextFromDocByAI(file);
    return readFileAsText(file);
}

async function parseSingleTextbookFile(fileRecord) {
    fileRecord.status = 'parsing';
    fileRecord.error = '';
    if (appState.currentStep === 1) render();

    try {
        const extractedText = await extractTextbookText(fileRecord.file, fileRecord.extension);
        const normalizedText = normalizeFormulaText(extractedText).slice(0, 20000).trim();
        if (!normalizedText) {
            throw new Error('未识别到可用内容，请更换更清晰的课本文件');
        }
        fileRecord.text = normalizedText;
        fileRecord.status = 'ready';
    } catch (error) {
        fileRecord.text = '';
        fileRecord.status = 'error';
        fileRecord.error = error.message || '解析失败';
    }

    updateTextbookContextFromFiles();
    appState.isParsingTextbook = appState.textbookFiles.some(file => file.status === 'parsing');
    if (appState.currentStep === 1) render();
}

async function handleTextbookUpload(files) {
    const fileList = Array.from(files || []);
    if (fileList.length === 0) return;

    const validFiles = [];
    const invalidNames = [];
    fileList.forEach(file => {
        const extension = getFileExtension(file.name);
        if (!SUPPORTED_TEXTBOOK_EXTENSIONS.includes(extension)) {
            invalidNames.push(file.name);
            return;
        }
        validFiles.push({
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            name: file.name,
            size: file.size,
            type: file.type,
            extension,
            status: 'pending',
            text: '',
            error: '',
            file
        });
    });

    if (invalidNames.length > 0) {
        alert(`以下文件格式暂不支持：\n${invalidNames.join('\n')}`);
    }

    if (validFiles.length === 0) {
        return;
    }

    appState.textbookFiles = appState.textbookFiles.concat(validFiles);
    appState.isParsingTextbook = true;
    render();

    for (const fileRecord of validFiles) {
        await parseSingleTextbookFile(fileRecord);
    }

    appState.isParsingTextbook = false;
    appState.textbookKeyPoints = [];
    updateTextbookContextFromFiles();
    if (appState.currentStep === 1) render();
}

async function buildTextbookKeyPoints() {
    if (!appState.textbookContext) return [];
    if (appState.textbookKeyPoints.length > 0) return appState.textbookKeyPoints;

    const prompt = `请从以下教材内容中提取最重要的10-15个知识点/考点，返回JSON数组字符串。\n教材内容：\n${appState.textbookContext}\n\n输出格式示例：["知识点1", "知识点2"]`;

    try {
        const response = await callAI(prompt, { temperature: 0.2, maxTokens: 1200 });
        const parsed = parseJSONResponse(response);
        if (Array.isArray(parsed)) {
            appState.textbookKeyPoints = parsed.map(point => normalizeFormulaText(point)).filter(Boolean).slice(0, 15);
            return appState.textbookKeyPoints;
        }
    } catch (error) {
        console.error('提取课本知识点失败:', error);
    }

    const fallbackPoints = appState.textbookContext
        .split(/[。；\n]/)
        .map(text => text.trim())
        .filter(text => text.length >= 6)
        .slice(0, 12)
        .map(text => normalizeFormulaText(text));
    appState.textbookKeyPoints = fallbackPoints;
    return fallbackPoints;
}

// 渲染应用
function render() {
    const app = document.getElementById('app');
    app.innerHTML = `${renderHeader()}${renderContent()}`;
    bindEvents();
}

// 渲染头部
function renderHeader() {
    const steps = [
        { num: 1, label: '选择学科' },
        { num: 2, label: '诊断测试' },
        { num: 3, label: '知识图谱' },
        { num: 4, label: '精准补漏' }
    ];
    return `
        <header class="header">
            <div class="logo">
                <div class="logo-icon">🎯</div>
                <div>
                    <div class="logo-text">精准刷题</div>
                    <div class="logo-subtitle">AI知识漏洞诊断系统</div>
                </div>
            </div>
            <div class="steps-indicator">
                ${steps.map((step, i) => `
                    <div class="step-dot ${appState.currentStep >= step.num ? 'active' : ''} ${appState.currentStep > step.num ? 'completed' : ''}" data-label="${step.label}"></div>
                    ${i < steps.length - 1 ? `<div class="step-line ${appState.currentStep > step.num ? 'completed' : ''}"></div>` : ''}
                `).join('')}
            </div>
        </header>
    `;
}

// 渲染内容
function renderContent() {
    switch (appState.currentStep) {
        case 1: return renderSubjectSelection();
        case 2: return renderQuiz();
        case 3: return renderResults();
        case 4: return renderPractice();
        default: return renderSubjectSelection();
    }
}

// 渲染学科选择
function renderSubjectSelection() {
    return `
        <div class="card slide-up">
            <h1 class="section-title">选择诊断学科</h1>
            <p class="section-subtitle">选择你想要进行知识漏洞诊断的学科和年级</p>
            <div class="subject-grid">
                ${subjects.map(s => `
                    <div class="subject-card ${appState.selectedSubject === s.id ? 'selected' : ''}" data-subject="${s.id}">
                        <div class="subject-icon">${s.icon}</div>
                        <div class="subject-name">${s.name}</div>
                        <div class="subject-desc">${s.desc}</div>
                    </div>
                `).join('')}
            </div>
            <h3 style="margin-top: 30px; margin-bottom: 15px; font-size: 16px;">选择年级</h3>
            <div class="grade-selector">
                ${grades.map(g => `
                    <button class="grade-btn ${appState.selectedGrade === g ? 'selected' : ''}" data-grade="${g}">${g}</button>
                `).join('')}
            </div>
            ${renderTextbookUploadSection()}
            <div style="margin-top: 30px; text-align: center;">
                <button class="btn btn-primary" id="startDiagnosis">
                    开始诊断测试
                </button>
            </div>
        </div>
    `;
}

// 渲染答题页面
function renderQuiz() {
    if (appState.questions.length === 0) {
        return `
            <div class="card">
                <div class="loading-container">
                    <div class="loading-spinner"></div>
                    <div class="loading-text">AI正在生成诊断试卷...</div>
                    <div class="loading-subtext">根据${appState.selectedGrade}${getSubjectName()}知识点智能出题</div>
                </div>
            </div>
        `;
    }
    const q = appState.questions[appState.currentQuestionIndex];
    const progress = ((appState.currentQuestionIndex + 1) / appState.questions.length) * 100;
    const minutes = Math.floor(appState.timer / 60);
    const seconds = appState.timer % 60;
    return `
        <div class="card slide-up">
            <div class="quiz-header">
                <div class="quiz-progress">
                    <div class="progress-bar"><div class="progress-fill" style="width: ${progress}%"></div></div>
                    <span class="progress-text">${appState.currentQuestionIndex + 1} / ${appState.questions.length}</span>
                </div>
                <div class="quiz-timer">
                    <span>⏱️</span>
                    <span>${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}</span>
                </div>
            </div>
            <div class="question-card">
                <span class="question-tag">${toDisplayText(q.topic)}</span>
                <div class="question-text">${appState.currentQuestionIndex + 1}. ${toDisplayText(q.question)}</div>
                <div class="options-list">
                    ${q.options.map((opt, i) => {
                        const letter = String.fromCharCode(65 + i);
                        const isSelected = appState.answers[appState.currentQuestionIndex] === letter;
                        return `<div class="option-item ${isSelected ? 'selected' : ''}" data-option="${letter}">
                            <span class="option-letter">${letter}</span>
                            <span class="option-text">${toDisplayText(opt)}</span>
                        </div>`;
                    }).join('')}
                </div>
            </div>
            <div class="quiz-nav">
                <button class="btn btn-secondary" id="prevQuestion" ${appState.currentQuestionIndex === 0 ? 'disabled' : ''}>上一题</button>
                ${appState.currentQuestionIndex === appState.questions.length - 1 ?
                    `<button class="btn btn-primary" id="submitQuiz">提交试卷 (${Object.keys(appState.answers).length}/${appState.questions.length})</button>` :
                    `<button class="btn btn-primary" id="nextQuestion">下一题</button>`}
            </div>
        </div>
    `;
}

// 渲染结果页面
function renderResults() {
    if (!appState.results) {
        return `
            <div class="card">
                <div class="loading-container">
                    <div class="loading-spinner"></div>
                    <div class="loading-text">AI正在分析你的知识图谱...</div>
                    <div class="loading-subtext">深度诊断知识漏洞，生成个性化学习建议</div>
                </div>
            </div>
        `;
    }
    const { score, totalQuestions, knowledgePoints } = appState.results;
    const percentage = Math.round((score / totalQuestions) * 100);
    return `
        <div class="card slide-up">
            <div class="result-header">
                <div class="result-score">${percentage}%</div>
                <div class="result-label">诊断得分 (${score}/${totalQuestions}题)</div>
            </div>
            <div class="knowledge-map">
                <div class="radar-container"><canvas id="radarChart"></canvas></div>
                <div class="weakness-list">
                    <div class="weakness-title"><span>📊</span> 知识点掌握情况</div>
                    ${knowledgePoints.map(kp => {
                        let level = 'good';
                        if (kp.score < 60) level = '';
                        else if (kp.score < 80) level = 'medium';
                        return `<div class="weakness-item ${level}">
                            <span class="weakness-name">${toDisplayText(kp.name)}</span>
                            <span class="weakness-score">${kp.score}%</span>
                        </div>`;
                    }).join('')}
                </div>
            </div>
            <div style="margin-top: 30px; text-align: center;">
                <button class="btn btn-primary" id="startPractice">开始精准补漏练习</button>
                <button class="btn btn-secondary" id="restartTest" style="margin-left: 15px;">重新测试</button>
            </div>
        </div>
    `;
}

// 渲染补漏练习页面
function renderPractice() {
    const weakPoints = appState.results?.knowledgePoints.filter(kp => kp.score < 80) || [];
    if (appState.practiceQuestions.length === 0) {
        return `
            <div class="card">
                <div class="practice-intro">
                    <div class="practice-icon">🎯</div>
                    <div class="practice-title">精准补漏练习</div>
                    <div class="practice-desc">根据你的诊断结果，AI将针对以下薄弱知识点生成专属练习题</div>
                    <div class="focus-topics">
                        ${weakPoints.map(wp => `<span class="focus-tag">${wp.name} (${wp.score}%)</span>`).join('')}
                    </div>
                    <button class="btn btn-primary" id="generatePractice">生成补漏试卷</button>
                </div>
            </div>
        `;
    }
    if (appState.practiceQuestions === 'loading') {
        return `
            <div class="card">
                <div class="loading-container">
                    <div class="loading-spinner"></div>
                    <div class="loading-text">AI正在生成补漏专属卷...</div>
                    <div class="loading-subtext">针对薄弱知识点精准出题</div>
                </div>
            </div>
        `;
    }
    const q = appState.practiceQuestions[appState.currentPracticeIndex];
    const progress = ((appState.currentPracticeIndex + 1) / appState.practiceQuestions.length) * 100;
    return `
        <div class="card slide-up">
            <div class="quiz-header">
                <div style="display: flex; align-items: center; gap: 10px;">
                    <span class="focus-tag" style="margin: 0;">补漏练习</span>
                    <span class="question-tag" style="margin: 0;">${toDisplayText(q.topic)}</span>
                </div>
                <div class="quiz-progress">
                    <div class="progress-bar"><div class="progress-fill" style="width: ${progress}%"></div></div>
                    <span class="progress-text">${appState.currentPracticeIndex + 1} / ${appState.practiceQuestions.length}</span>
                </div>
            </div>
            <div class="question-card">
                <div class="question-text">${appState.currentPracticeIndex + 1}. ${toDisplayText(q.question)}</div>
                <div class="options-list">
                    ${q.options.map((opt, i) => {
                        const letter = String.fromCharCode(65 + i);
                        const isSelected = appState.practiceAnswers[appState.currentPracticeIndex] === letter;
                        return `<div class="option-item ${isSelected ? 'selected' : ''}" data-practice-option="${letter}">
                            <span class="option-letter">${letter}</span>
                            <span class="option-text">${toDisplayText(opt)}</span>
                        </div>`;
                    }).join('')}
                </div>
            </div>
            <div class="quiz-nav">
                <button class="btn btn-secondary" id="prevPractice" ${appState.currentPracticeIndex === 0 ? 'disabled' : ''}>上一题</button>
                ${appState.currentPracticeIndex === appState.practiceQuestions.length - 1 ?
                    `<button class="btn btn-primary" id="submitPractice">完成练习 (${Object.keys(appState.practiceAnswers).length}/${appState.practiceQuestions.length})</button>` :
                    `<button class="btn btn-primary" id="nextPractice">下一题</button>`}
            </div>
        </div>
    `;
}

// 绑定事件
function bindEvents() {
    // 学科选择
    document.querySelectorAll('.subject-card').forEach(card => {
        card.addEventListener('click', () => {
            appState.selectedSubject = card.dataset.subject;
            render();
        });
    });
    // 年级选择
    document.querySelectorAll('.grade-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            appState.selectedGrade = btn.dataset.grade;
            render();
        });
    });
    // 开始诊断
    const startBtn = document.getElementById('startDiagnosis');
    if (startBtn) startBtn.addEventListener('click', startDiagnosis);
    // 上传课本文件
    const chooseTextbookBtn = document.getElementById('chooseTextbookBtn');
    const textbookFileInput = document.getElementById('textbookFileInput');
    if (chooseTextbookBtn && textbookFileInput) {
        chooseTextbookBtn.addEventListener('click', () => textbookFileInput.click());
    }
    if (textbookFileInput) {
        textbookFileInput.addEventListener('change', async event => {
            const files = event.target.files;
            await handleTextbookUpload(files);
            event.target.value = '';
        });
    }
    // 选项点击
    document.querySelectorAll('.option-item[data-option]').forEach(opt => {
        opt.addEventListener('click', () => {
            selectDiagnosisOption(opt.dataset.option);
        });
    });
    // 上一题/下一题
    const prevBtn = document.getElementById('prevQuestion');
    const nextBtn = document.getElementById('nextQuestion');
    if (prevBtn) prevBtn.addEventListener('click', () => { appState.currentQuestionIndex--; render(); });
    if (nextBtn) nextBtn.addEventListener('click', () => { appState.currentQuestionIndex++; render(); });
    // 提交试卷
    const submitBtn = document.getElementById('submitQuiz');
    if (submitBtn) submitBtn.addEventListener('click', submitQuiz);
    // 开始补漏练习
    const practiceBtn = document.getElementById('startPractice');
    if (practiceBtn) practiceBtn.addEventListener('click', () => { appState.currentStep = 4; render(); });
    // 生成补漏试卷
    const generateBtn = document.getElementById('generatePractice');
    if (generateBtn) generateBtn.addEventListener('click', generatePracticeQuestions);
    // 补漏练习选项
    document.querySelectorAll('.option-item[data-practice-option]').forEach(opt => {
        opt.addEventListener('click', () => {
            selectPracticeOption(opt.dataset.practiceOption);
        });
    });
    // 补漏练习导航
    const prevPractice = document.getElementById('prevPractice');
    const nextPractice = document.getElementById('nextPractice');
    if (prevPractice) prevPractice.addEventListener('click', () => { appState.currentPracticeIndex--; render(); });
    if (nextPractice) nextPractice.addEventListener('click', () => { appState.currentPracticeIndex++; render(); });
    // 完成练习
    const submitPractice = document.getElementById('submitPractice');
    if (submitPractice) submitPractice.addEventListener('click', finishPractice);
    // 重新测试
    const restartBtn = document.getElementById('restartTest');
    if (restartBtn) restartBtn.addEventListener('click', () => { resetState(); render(); });
    // 渲染雷达图
    if (appState.currentStep === 3 && appState.results) setTimeout(renderRadarChart, 100);
}

// 重置状态
function resetState() {
    appState.currentStep = 1;
    appState.questions = [];
    appState.currentQuestionIndex = 0;
    appState.answers = {};
    appState.results = null;
    appState.practiceQuestions = [];
    appState.practiceAnswers = {};
    appState.currentPracticeIndex = 0;
    appState.textbookFiles = [];
    appState.textbookContext = '';
    appState.textbookKeyPoints = [];
    appState.isParsingTextbook = false;
    appState.timer = 0;
    if (appState.timerInterval) {
        clearInterval(appState.timerInterval);
        appState.timerInterval = null;
    }
}

// API调用函数
async function callAI(prompt, options = {}) {
    const messages = options.messages || [
        { role: 'system', content: '你是一个专业的教育AI助手，专门帮助学生进行知识诊断和精准学习。请始终返回有效的JSON格式。' },
        { role: 'user', content: prompt }
    ];
    const response = await fetch(API_CONFIG.url, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${API_CONFIG.apiKey}`
        },
        body: JSON.stringify({
            model: API_CONFIG.model,
            messages,
            temperature: options.temperature ?? 0.7,
            max_tokens: options.maxTokens ?? 4000
        })
    });
    if (!response.ok) throw new Error(`API请求失败: ${response.status}`);
    const data = await response.json();
    return data.choices?.[0]?.message?.content || '';
}

// 解析JSON响应
function parseJSONResponse(text) {
    const jsonMatch = text.match(/```json\s*([\s\S]*?)\s*```/) || text.match(/```\s*([\s\S]*?)\s*```/) || text.match(/\[[\s\S]*\]/) || text.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
        const jsonStr = jsonMatch[1] || jsonMatch[0];
        return JSON.parse(jsonStr);
    }
    return JSON.parse(text);
}

// 开始诊断测试
async function startDiagnosis() {
    if (!canStartDiagnosis()) {
        const issues = getDiagnosisStartIssues();
        alert(`暂时无法开始，请先完成：${issues.join('、')}`);
        return;
    }

    appState.currentStep = 2;
    appState.questions = [];
    appState.answers = {};
    appState.currentQuestionIndex = 0;
    render();

    const textbookKeyPoints = appState.textbookKeyPoints.length > 0
        ? appState.textbookKeyPoints
        : await buildTextbookKeyPoints();

    // 启动计时器
    appState.timer = 0;
    if (appState.timerInterval) {
        clearInterval(appState.timerInterval);
        appState.timerInterval = null;
    }
    appState.timerInterval = setInterval(() => {
        appState.timer++;
        const timerEl = document.querySelector('.quiz-timer span:last-child');
        if (timerEl) {
            const minutes = Math.floor(appState.timer / 60);
            const seconds = appState.timer % 60;
            timerEl.textContent = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
        }
    }, 1000);

    const subjectName = getSubjectName();
    const textbookSummary = appState.textbookContext.slice(0, MAX_TEXTBOOK_CONTEXT_LENGTH);
    const prompt = `请为${appState.selectedGrade}的学生生成一套${subjectName}学科的诊断测试卷。
本次出题必须严格围绕学生上传教材中的知识点与考点，不允许脱离教材范围。
教材提炼知识点：
${textbookKeyPoints.map((point, index) => `${index + 1}. ${point}`).join('\n')}

教材原文片段：
${textbookSummary}

要求：
1. 生成20道选择题，覆盖该年级${subjectName}的主要知识点
2. 每道题包含4个选项(A/B/C/D)
3. 题目难度分布：简单40%、中等40%、较难20%
4. 每道题标注所属知识点(topic)
5. 题干、选项、知识点必须使用前端可读的普通公式符号，禁止输出LaTeX命令，例如：\\vec、\\cdot、\\alpha
6. 公式展示示例：x²、√(a²+b²)、(1/2)mv²、矢量AB，不要出现反斜杠命令
请严格按照以下JSON格式返回：
[{"question": "题目内容", "options": ["选项A", "选项B", "选项C", "选项D"], "answer": "A", "topic": "知识点名称", "difficulty": "简单"}]
只返回JSON数组，不要其他内容。`;
    try {
        const response = await callAI(prompt);
        appState.questions = sanitizeAndFixQuestionCount(parseJSONResponse(response), 20);
        render();
    } catch (error) {
        console.error('生成题目失败:', error);
        alert('生成题目失败，请重试');
        appState.currentStep = 1;
        clearInterval(appState.timerInterval);
        appState.timerInterval = null;
        render();
    }
}

// 提交试卷
async function submitQuiz() {
    const answeredCount = Object.keys(appState.answers).length;
    const totalCount = appState.questions.length;
    if (answeredCount < totalCount) {
        const confirm = window.confirm(`你还有 ${totalCount - answeredCount} 道题未作答，确定要提交吗？\n未作答的题目将计为错误。`);
        if (!confirm) return;
    }
    clearInterval(appState.timerInterval);
    appState.currentStep = 3;
    appState.results = null;
    render();
    // 计算每个知识点的得分
    const topicStats = {};
    appState.questions.forEach((q, i) => {
        const topic = q.topic;
        if (!topicStats[topic]) topicStats[topic] = { correct: 0, total: 0 };
        topicStats[topic].total++;
        if (appState.answers[i] === q.answer) topicStats[topic].correct++;
    });
    // 计算总分
    let totalCorrect = 0;
    Object.values(topicStats).forEach(stat => { totalCorrect += stat.correct; });
    // 生成知识点掌握情况
    const knowledgePoints = Object.entries(topicStats).map(([name, stat]) => ({
        name,
        score: Math.round((stat.correct / stat.total) * 100),
        correct: stat.correct,
        total: stat.total
    })).sort((a, b) => a.score - b.score);
    appState.results = {
        score: totalCorrect,
        totalQuestions: appState.questions.length,
        knowledgePoints: normalizeKnowledgePointList(knowledgePoints),
        timeSpent: appState.timer
    };
    appState.knowledgeMap = appState.results.knowledgePoints;
    render();
}

// 渲染雷达图
function renderRadarChart() {
    const canvas = document.getElementById('radarChart');
    if (!canvas || !appState.results) return;
    const ctx = canvas.getContext('2d');
    const kps = appState.results.knowledgePoints;
    new Chart(ctx, {
        type: 'radar',
        data: {
            labels: kps.map(kp => {
                const label = toSafeRadarLabel(kp.name);
                return label.length > 6 ? `${label.slice(0, 6)}...` : label;
            }),
            datasets: [{
                label: '掌握程度',
                data: kps.map(kp => kp.score),
                backgroundColor: 'rgba(0, 212, 170, 0.2)',
                borderColor: 'rgba(0, 212, 170, 1)',
                borderWidth: 2,
                pointBackgroundColor: 'rgba(0, 212, 170, 1)',
                pointBorderColor: '#fff',
                pointHoverBackgroundColor: '#fff',
                pointHoverBorderColor: 'rgba(0, 212, 170, 1)'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                r: {
                    beginAtZero: true,
                    max: 100,
                    ticks: { stepSize: 20, color: '#94a3b8', backdropColor: 'transparent' },
                    grid: { color: 'rgba(148, 163, 184, 0.2)' },
                    angleLines: { color: 'rgba(148, 163, 184, 0.2)' },
                    pointLabels: { color: '#f1f5f9', font: { size: 11 } }
                }
            },
            plugins: { legend: { display: false } }
        }
    });
}

// 生成补漏练习题
async function generatePracticeQuestions() {
    appState.practiceQuestions = 'loading';
    appState.practiceAnswers = {};
    appState.currentPracticeIndex = 0;
    render();
    const weakPoints = appState.results.knowledgePoints.filter(kp => kp.score < 80);
    const textbookKeyPoints = appState.textbookKeyPoints.length > 0 ? appState.textbookKeyPoints : await buildTextbookKeyPoints();
const prompt = `请为${appState.selectedGrade}的学生生成针对性补漏练习题。
学生在以下知识点存在薄弱：
${weakPoints.map(wp => `- ${wp.name}：掌握度${wp.score}%`).join('\n')}
出题必须来自学生上传课本，不可超纲。课本关键考点如下：
${textbookKeyPoints.map((point, index) => `${index + 1}. ${point}`).join('\n')}
要求：
1. 总题量固定生成20道练习题
2. 题目难度适中，帮助学生巩固基础
3. 每道题包含4个选项(A/B/C/D)
4. 重点针对掌握度最低的知识点多出题
5. 全部题干和选项必须是前端可读公式符号，禁止LaTeX命令（如\\alpha、\\vec、\\cdot）
请严格按照以下JSON格式返回：
[{"question": "题目内容", "options": ["选项A", "选项B", "选项C", "选项D"], "answer": "A", "topic": "知识点名称", "explanation": "答案解析"}]
只返回JSON数组，不要其他内容。`;
    try {
        const response = await callAI(prompt);
        appState.practiceQuestions = sanitizeAndFixQuestionCount(parseJSONResponse(response), 20);
        render();
    } catch (error) {
        console.error('生成补漏题目失败:', error);
        alert('生成补漏题目失败，请重试');
        appState.practiceQuestions = [];
        render();
    }
}

// 完成补漏练习
function finishPractice() {
    const answeredCount = Object.keys(appState.practiceAnswers).length;
    const totalCount = appState.practiceQuestions.length;
    if (answeredCount < totalCount) {
        const confirm = window.confirm(`你还有 ${totalCount - answeredCount} 道题未作答，确定要完成练习吗？\n未作答的题目将计为错误。`);
        if (!confirm) return;
    }

    let correct = 0;
    appState.practiceQuestions.forEach((q, i) => {
        if (appState.practiceAnswers[i] === q.answer) correct++;
    });
    const percentage = Math.round((correct / appState.practiceQuestions.length) * 100);
    alert(`补漏练习完成！\n\n正确率：${percentage}% (${correct}/${appState.practiceQuestions.length}题)\n\n${percentage >= 80 ? '太棒了！你已经掌握了这些知识点！' : '继续加油，建议再做一次练习巩固！'}`);
    appState.practiceQuestions = [];
    appState.practiceAnswers = {};
    appState.currentPracticeIndex = 0;
    appState.currentStep = 3;
    render();
}

// 初始化应用
document.addEventListener('DOMContentLoaded', render);
