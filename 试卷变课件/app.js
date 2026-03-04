// 试卷变课件 - 试卷PPT生成器
// 核心功能：上传文件 -> 预览课件 -> 下载课件

// 全局状态
let currentSlideIndex = 0;
let generatedSlides = [];

// AI API 配置
const AI_CONFIG = {
    apiUrl: 'https://api.linapi.net/v1/chat/completions',
    apiKey: 'sk-mTmMGee98f7ANa2LdRHsrKKRlCiw0P6AOFJfw9AfSvysO3VX',
    model: 'gemini-3-pro-preview'
};

// DOM Elements
const uploadArea = document.getElementById('uploadArea');
const fileInput = document.getElementById('fileInput');
const processingStatus = document.getElementById('processingStatus');
const previewSection = document.getElementById('previewSection');
const slideNavList = document.getElementById('slideNavList');
const slidePreview = document.getElementById('slidePreview');
const downloadBtn = document.getElementById('downloadBtn');
const fullscreenBtn = document.getElementById('fullscreenBtn');
const slideCount = document.getElementById('slideCount');

// 初始化
document.addEventListener('DOMContentLoaded', () => {
    // 初始化Lucide图标
    lucide.createIcons();

    initUploadArea();
    initButtons();
});

// 初始化上传区域
function initUploadArea() {
    // 点击上传
    uploadArea.addEventListener('click', (e) => {
        if (e.target.closest('.upload-btn')) return;
        fileInput.click();
    });

    // 文件选择
    fileInput.addEventListener('change', handleFileSelect);

    // 拖拽上传
    uploadArea.addEventListener('dragover', (e) => {
        e.preventDefault();
        uploadArea.classList.add('dragover');
    });

    uploadArea.addEventListener('dragleave', () => {
        uploadArea.classList.remove('dragover');
    });

    uploadArea.addEventListener('drop', (e) => {
        e.preventDefault();
        uploadArea.classList.remove('dragover');
        const files = e.dataTransfer.files;
        if (files.length > 0) {
            processFile(files[0]);
        }
    });

    // 拍照上传按钮
    document.getElementById('cameraBtn').addEventListener('click', (e) => {
        e.stopPropagation();
        // 创建一个接受图片的input
        const cameraInput = document.createElement('input');
        cameraInput.type = 'file';
        cameraInput.accept = 'image/*';
        cameraInput.capture = 'environment';
        cameraInput.onchange = (e) => {
            if (e.target.files.length > 0) {
                processFile(e.target.files[0]);
            }
        };
        cameraInput.click();
    });
}

// 初始化按钮
function initButtons() {
    downloadBtn.addEventListener('click', downloadPPT);
    fullscreenBtn.addEventListener('click', toggleFullscreen);
}

// 处理文件选择
function handleFileSelect(e) {
    const file = e.target.files[0];
    if (file) {
        processFile(file);
    }
}

// 处理上传的文件
async function processFile(file) {
    // 验证文件类型 - 目前只支持图片
    const validImageTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

    if (!validImageTypes.includes(file.type) && !file.name.match(/\.(jpg|jpeg|png|webp|gif)$/i)) {
        alert('目前仅支持图片格式（JPG、PNG、WebP、GIF），PDF和Word支持即将上线');
        return;
    }

    // 验证文件大小 (20MB)
    if (file.size > 20 * 1024 * 1024) {
        alert('文件大小不能超过 20MB');
        return;
    }

    // 显示处理状态
    showProcessing();

    try {
        // 将图片转换为base64
        const base64Image = await fileToBase64(file);

        // 调用AI API识别试卷
        const aiResponse = await callAIAPI(base64Image, file.type);

        // 解析AI响应生成幻灯片数据
        generatedSlides = parseAIResponse(aiResponse);

        if (generatedSlides.length === 0) {
            throw new Error('未能识别出题目，请确保图片清晰且包含试卷内容');
        }

        // 隐藏处理状态，显示预览
        hideProcessing();
        showPreview();
    } catch (error) {
        console.error('处理失败:', error);
        hideProcessing();
        uploadArea.style.display = 'flex';
        alert('处理失败: ' + error.message);
    }
}

// 显示处理状态
function showProcessing() {
    uploadArea.style.display = 'none';
    processingStatus.style.display = 'flex';
}

// 隐藏处理状态
function hideProcessing() {
    processingStatus.style.display = 'none';
}

// 将文件转换为base64
function fileToBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
            // 获取base64数据（去掉前缀）
            const base64 = reader.result.split(',')[1];
            resolve(base64);
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
}

// 调用AI API
async function callAIAPI(base64Image, mimeType) {
    const prompt = `你是一个专业的试卷分析助手。请仔细分析这张试卷图片，识别出所有题目，并为每道题生成详细的讲解内容。

请按照以下JSON格式返回结果（直接返回JSON数组，不要包含markdown代码块）：
[
  {
    "id": 1,
    "type": "选择题/填空题/解答题",
    "subject": "数学/语文/英语/物理/化学/生物/其他",
    "difficulty": "简单/中等难度/较难",
    "score": 5,
    "question": "完整的题目内容",
    "options": [
      {"letter": "A", "text": "选项内容", "correct": false},
      {"letter": "B", "text": "选项内容", "correct": true}
    ],
    "answer": "如果是填空题或解答题，这里填写答案",
    "analysis": "详细的解题思路和步骤，要分步骤讲解，让学生能够理解",
    "knowledge": ["知识点1", "知识点2", "知识点3"]
  }
]

注意事项：
1. 选择题必须包含options数组，并标记正确答案
2. 填空题和解答题不需要options，但需要answer字段
3. analysis要详细，分步骤讲解解题过程
4. knowledge要列出相关的知识点标签
5. 如果无法确定分值，默认为5分
6. 如果无法确定科目，根据题目内容推断
7. 请确保返回的是有效的JSON格式`;

    const response = await fetch(AI_CONFIG.apiUrl, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${AI_CONFIG.apiKey}`
        },
        body: JSON.stringify({
            model: AI_CONFIG.model,
            messages: [
                {
                    role: 'user',
                    content: [
                        {
                            type: 'text',
                            text: prompt
                        },
                        {
                            type: 'image_url',
                            image_url: {
                                url: `data:${mimeType};base64,${base64Image}`
                            }
                        }
                    ]
                }
            ],
            max_tokens: 4096,
            temperature: 0.3
        })
    });

    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(`API请求失败: ${response.status} ${errorData.error?.message || ''}`);
    }

    const data = await response.json();
    return data.choices[0].message.content;
}

// 解析AI响应
function parseAIResponse(responseText) {
    try {
        // 尝试直接解析JSON
        let jsonStr = responseText.trim();

        // 如果响应被包裹在markdown代码块中，提取JSON
        const jsonMatch = jsonStr.match(/```(?:json)?\s*([\s\S]*?)```/);
        if (jsonMatch) {
            jsonStr = jsonMatch[1].trim();
        }

        const slides = JSON.parse(jsonStr);

        // 验证并规范化数据
        return slides.map((slide, index) => ({
            id: slide.id || index + 1,
            type: slide.type || '题目',
            subject: slide.subject || '综合',
            difficulty: slide.difficulty || '中等难度',
            score: slide.score || 5,
            question: slide.question || '题目内容未识别',
            options: slide.options || [],
            answer: slide.answer || '',
            analysis: slide.analysis || '暂无解析',
            knowledge: slide.knowledge || ['待补充']
        }));
    } catch (error) {
        console.error('解析AI响应失败:', error);
        console.log('原始响应:', responseText);
        throw new Error('AI响应解析失败，请重试');
    }
}

// 显示预览区域
function showPreview() {
    previewSection.style.display = 'flex';
    renderSlideNav();
    renderSlide(0);
    slideCount.textContent = `共 ${generatedSlides.length} 张课件`;

    // 重新初始化Lucide图标
    lucide.createIcons();

    // 滚动到预览区域
    previewSection.scrollIntoView({ behavior: 'smooth' });
}

// 渲染幻灯片导航
function renderSlideNav() {
    slideNavList.innerHTML = generatedSlides.map((slide, index) => `
        <div class="slide-nav-item ${index === currentSlideIndex ? 'active' : ''}"
             onclick="selectSlide(${index})">
            <span class="num">${String(index + 1).padStart(2, '0')}</span>
            <span class="text">${slide.type} 第${slide.id}题</span>
        </div>
    `).join('');
}

// 选择幻灯片
function selectSlide(index) {
    currentSlideIndex = index;
    renderSlideNav();
    renderSlide(index);
}

// 渲染幻灯片内容
function renderSlide(index) {
    const slide = generatedSlides[index];

    let optionsHTML = '';
    if (slide.options && slide.options.length > 0) {
        optionsHTML = `
            <div class="options-list">
                ${slide.options.map(opt => `
                    <div class="option-item ${opt.correct ? 'correct' : ''}">
                        ${opt.correct ? '<i data-lucide="circle-check"></i>' : ''}
                        <span class="letter">${opt.letter}</span>
                        <span class="text">${opt.text}${opt.correct ? ' (正确答案)' : ''}</span>
                    </div>
                `).join('')}
            </div>
        `;
    } else if (slide.answer) {
        optionsHTML = `
            <div class="answer-box">
                <span class="answer-label">答案：</span>
                <span class="answer-value">${slide.answer}</span>
            </div>
        `;
    }

    slidePreview.innerHTML = `
        <div class="slide-header">
            <div class="slide-header-left">
                <span class="slide-num-badge">第 ${slide.id} 题</span>
                <span class="slide-type">${slide.type} · ${slide.subject}</span>
            </div>
            <div class="slide-header-right">
                <span class="diff-badge">${slide.difficulty}</span>
                <span class="score-badge">${slide.score}分</span>
            </div>
        </div>
        <div class="slide-content">
            <div class="slide-left">
                <div class="question-section">
                    <div class="section-label">
                        <i data-lucide="file-text"></i>
                        <span>题目内容</span>
                    </div>
                    <p class="question-text">${slide.question.replace(/\n/g, '<br>')}</p>
                </div>
                ${optionsHTML}
            </div>
            <div class="slide-right">
                <div class="analysis-section">
                    <div class="section-label orange">
                        <i data-lucide="lightbulb"></i>
                        <span>解题思路</span>
                    </div>
                    <div class="analysis-box">
                        <p class="analysis-text">${slide.analysis}</p>
                    </div>
                </div>
                <div class="knowledge-section">
                    <div class="section-label">
                        <i data-lucide="book-open"></i>
                        <span>知识点</span>
                    </div>
                    <div class="knowledge-tags">
                        ${slide.knowledge.map(tag => `
                            <span class="knowledge-tag">${tag}</span>
                        `).join('')}
                    </div>
                </div>
            </div>
        </div>
    `;

    // 重新初始化Lucide图标
    lucide.createIcons();
}

// 下载PPT
async function downloadPPT() {
    if (generatedSlides.length === 0) {
        alert('请先上传试卷生成课件');
        return;
    }

    // 创建PPT
    const pptx = new PptxGenJS();

    // 设置PPT属性
    pptx.author = '试卷变课件';
    pptx.title = '试卷讲评课件';
    pptx.subject = '自动生成的讲评课件';

    // 定义颜色
    const colors = {
        teal: '0D6E6E',
        orange: 'E07B54',
        white: 'FFFFFF',
        dark: '1A1A1A',
        gray: '666666',
        lightGray: 'F5F5F5',
        lightTeal: 'E8F5F5'
    };

    // 为每道题生成一张幻灯片
    generatedSlides.forEach((slide, index) => {
        const pptSlide = pptx.addSlide();

        // 设置背景
        pptSlide.background = { color: 'FAFAFA' };

        // 顶部标题栏
        pptSlide.addShape('rect', {
            x: 0, y: 0, w: '100%', h: 0.6,
            fill: { color: colors.teal }
        });

        // 题号
        pptSlide.addText(`第 ${slide.id} 题`, {
            x: 0.3, y: 0.15, w: 1, h: 0.3,
            fontSize: 12, color: colors.white, bold: true
        });

        // 题目类型
        pptSlide.addText(`${slide.type} · ${slide.subject}`, {
            x: 1.5, y: 0.15, w: 2, h: 0.3,
            fontSize: 11, color: colors.white
        });

        // 难度标签
        pptSlide.addShape('rect', {
            x: 7.5, y: 0.15, w: 0.9, h: 0.3,
            fill: { color: colors.orange },
            rectRadius: 0.05
        });
        pptSlide.addText(slide.difficulty, {
            x: 7.5, y: 0.15, w: 0.9, h: 0.3,
            fontSize: 9, color: colors.white, align: 'center', valign: 'middle'
        });

        // 分值标签
        pptSlide.addShape('rect', {
            x: 8.5, y: 0.15, w: 0.5, h: 0.3,
            fill: { color: 'FFFFFF', transparency: 80 },
            rectRadius: 0.05
        });
        pptSlide.addText(`${slide.score}分`, {
            x: 8.5, y: 0.15, w: 0.5, h: 0.3,
            fontSize: 9, color: colors.white, align: 'center', valign: 'middle'
        });

        // 左侧内容区域
        // 题目标签
        pptSlide.addText('📄 题目内容', {
            x: 0.3, y: 0.8, w: 2, h: 0.3,
            fontSize: 11, color: colors.teal, bold: true
        });

        // 题目文本
        pptSlide.addText(slide.question, {
            x: 0.3, y: 1.15, w: 4.5, h: 1,
            fontSize: 11, color: colors.dark, valign: 'top',
            lineSpacing: 18
        });

        // 选项或答案
        let optionY = 2.3;
        if (slide.options && slide.options.length > 0) {
            slide.options.forEach((opt, i) => {
                const bgColor = opt.correct ? colors.lightTeal : colors.lightGray;
                const textColor = opt.correct ? colors.teal : colors.gray;

                pptSlide.addShape('rect', {
                    x: 0.3, y: optionY, w: 4.5, h: 0.35,
                    fill: { color: bgColor },
                    rectRadius: 0.05,
                    line: opt.correct ? { color: colors.teal, width: 1.5 } : null
                });

                pptSlide.addText(`${opt.letter}   ${opt.text}${opt.correct ? ' ✓' : ''}`, {
                    x: 0.4, y: optionY, w: 4.3, h: 0.35,
                    fontSize: 10, color: textColor, valign: 'middle',
                    bold: opt.correct
                });

                optionY += 0.42;
            });
        } else if (slide.answer) {
            pptSlide.addShape('rect', {
                x: 0.3, y: optionY, w: 4.5, h: 0.4,
                fill: { color: colors.lightTeal },
                rectRadius: 0.05
            });
            pptSlide.addText(`答案：${slide.answer}`, {
                x: 0.4, y: optionY, w: 4.3, h: 0.4,
                fontSize: 11, color: colors.teal, valign: 'middle', bold: true
            });
        }

        // 右侧内容区域
        // 解题思路标签
        pptSlide.addText('💡 解题思路', {
            x: 5, y: 0.8, w: 2, h: 0.3,
            fontSize: 11, color: colors.orange, bold: true
        });

        // 解题思路背景
        pptSlide.addShape('rect', {
            x: 5, y: 1.15, w: 4.5, h: 2.8,
            fill: { color: 'FAFAFA' },
            rectRadius: 0.1
        });

        // 解题思路文本
        pptSlide.addText(slide.analysis, {
            x: 5.15, y: 1.25, w: 4.2, h: 2.6,
            fontSize: 9, color: colors.gray, valign: 'top',
            lineSpacing: 14
        });

        // 知识点标签
        pptSlide.addText('📚 知识点', {
            x: 5, y: 4.1, w: 2, h: 0.3,
            fontSize: 11, color: colors.teal, bold: true
        });

        // 知识点标签
        let tagX = 5;
        slide.knowledge.forEach((tag, i) => {
            const tagWidth = tag.length * 0.15 + 0.3;
            pptSlide.addShape('rect', {
                x: tagX, y: 4.45, w: tagWidth, h: 0.28,
                fill: { color: colors.lightTeal },
                rectRadius: 0.14
            });
            pptSlide.addText(tag, {
                x: tagX, y: 4.45, w: tagWidth, h: 0.28,
                fontSize: 9, color: colors.teal, align: 'center', valign: 'middle'
            });
            tagX += tagWidth + 0.1;
        });

        // 页码
        pptSlide.addText(`${index + 1} / ${generatedSlides.length}`, {
            x: 8.5, y: 5, w: 1, h: 0.3,
            fontSize: 9, color: colors.gray, align: 'right'
        });
    });

    // 下载PPT
    await pptx.writeFile({ fileName: '试卷讲评课件.pptx' });
}

// 全屏预览
function toggleFullscreen() {
    const previewElement = slidePreview;

    if (!document.fullscreenElement) {
        previewElement.requestFullscreen().catch(err => {
            alert('无法进入全屏模式');
        });
    } else {
        document.exitFullscreen();
    }
}

// 暴露给全局的函数
window.selectSlide = selectSlide;
