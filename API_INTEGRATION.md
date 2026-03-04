# API集成指南

## 概述

为了保护API KEY不被暴露在前端，所有子网站的AI功能都应该通过后端API进行调用。

## 修改步骤

### 1. 删除前端的API KEY

**修改前：**
```javascript
const API_KEY = 'sk-qngxLx5zkb9ZQx2FVklKOjc8bDqp7umDLs0s5dFzIma4VXDc';
const API_URL = 'https://api.linapi.net/v1/chat/completions';
const MODEL = "gemini-3-pro-preview";
```

**修改后：**
```javascript
// 不再需要API_KEY，直接使用后端API
const API_URL = '/api/chat';  // 使用相对路径
```

### 2. 修改API调用代码

**修改前：**
```javascript
const response = await fetch(API_URL, {
    method: 'POST',
    headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${API_KEY}`
    },
    body: JSON.stringify({
        model: MODEL,
        messages: messages,
        temperature: 0.7
    })
});
```

**修改后：**
```javascript
const response = await fetch(API_URL, {
    method: 'POST',
    headers: {
        'Content-Type': 'application/json'
    },
    body: JSON.stringify({
        messages: messages,
        temperature: 0.7
        // model会在后端自动设置为gemini-3-flash-preview
    })
});
```

### 3. 完整示例

以下是一个完整的修改示例：

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <title>示例页面</title>
</head>
<body>
    <button onclick="callAI()">调用AI</button>
    <div id="result"></div>

    <script>
        // 配置
        const API_URL = '/api/chat';

        async function callAI() {
            try {
                const response = await fetch(API_URL, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                        messages: [
                            {
                                role: 'user',
                                content: '你好，请介绍一下自己'
                            }
                        ],
                        temperature: 0.7,
                        max_tokens: 2000
                    })
                });

                if (!response.ok) {
                    throw new Error(`HTTP error! status: ${response.status}`);
                }

                const data = await response.json();
                const aiResponse = data.choices[0].message.content;

                document.getElementById('result').innerText = aiResponse;

            } catch (error) {
                console.error('API调用失败:', error);
                alert('AI调用失败，请稍后重试');
            }
        }
    </script>
</body>
</html>
```

## 支持图片的API调用

如果需要发送图片（使用gemini-3-flash-preview的视觉能力）：

```javascript
async function callAIWithImage(imageBase64, prompt) {
    try {
        const response = await fetch('/api/chat', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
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
                                    url: imageBase64  // data:image/jpeg;base64,/9j/4AAQ...
                                }
                            }
                        ]
                    }
                ],
                temperature: 0.7,
                max_tokens: 2000
            })
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        const data = await response.json();
        return data.choices[0].message.content;

    } catch (error) {
        console.error('API调用失败:', error);
        throw error;
    }
}

// 使用示例
const fileInput = document.getElementById('fileInput');
fileInput.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
        const imageBase64 = event.target.result;
        const result = await callAIWithImage(imageBase64, '请分析这张图片');
        console.log(result);
    };
    reader.readAsDataURL(file);
});
```

## 流式响应（可选）

如果需要实现打字机效果，可以使用流式响应：

```javascript
async function callAIStream(messages, onChunk) {
    try {
        const response = await fetch('/api/chat', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                messages: messages,
                temperature: 0.7,
                stream: true  // 启用流式响应
            })
        });

        const reader = response.body.getReader();
        const decoder = new TextDecoder();

        while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            const chunk = decoder.decode(value);
            const lines = chunk.split('\n').filter(line => line.trim() !== '');

            for (const line of lines) {
                if (line.startsWith('data: ')) {
                    const data = line.slice(6);
                    if (data === '[DONE]') continue;

                    try {
                        const parsed = JSON.parse(data);
                        const content = parsed.choices[0]?.delta?.content;
                        if (content) {
                            onChunk(content);  // 回调函数处理每个chunk
                        }
                    } catch (e) {
                        console.error('解析chunk失败:', e);
                    }
                }
            }
        }

    } catch (error) {
        console.error('流式API调用失败:', error);
        throw error;
    }
}

// 使用示例
const resultDiv = document.getElementById('result');
let fullResponse = '';

callAIStream([
    { role: 'user', content: '请写一首诗' }
], (chunk) => {
    fullResponse += chunk;
    resultDiv.innerText = fullResponse;
});
```

## 错误处理

建议添加完善的错误处理：

```javascript
async function callAIWithErrorHandling(messages) {
    try {
        const response = await fetch('/api/chat', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                messages: messages,
                temperature: 0.7
            })
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.message || `HTTP ${response.status}`);
        }

        const data = await response.json();
        return data.choices[0].message.content;

    } catch (error) {
        console.error('API调用失败:', error);

        // 根据错误类型给出不同的提示
        if (error.message.includes('All API keys failed')) {
            alert('服务暂时不可用，请稍后重试');
        } else if (error.message.includes('Network')) {
            alert('网络连接失败，请检查网络');
        } else {
            alert('AI调用失败: ' + error.message);
        }

        throw error;
    }
}
```

## 批量修改脚本

为了方便批量修改所有子网站，可以使用以下脚本：

```bash
#!/bin/bash

# 查找所有HTML文件中的API KEY
find . -name "*.html" -type f -exec grep -l "sk-" {} \;

# 替换API URL（示例）
find . -name "*.html" -type f -exec sed -i 's|https://api.linapi.net/v1/chat/completions|/api/chat|g' {} \;

# 删除API KEY行（需要手动确认）
find . -name "*.html" -type f -exec grep -n "API_KEY\|sk-" {} \;
```

## 注意事项

1. **CORS配置**：后端已配置CORS，允许跨域请求
2. **请求大小限制**：后端设置了50MB的请求大小限制
3. **超时处理**：建议在前端设置合理的超时时间
4. **重试机制**：后端已实现自动重试，前端无需额外处理
5. **API健康检查**：可以定期调用 `/api/health` 检查服务状态

## 测试

修改完成后，请测试以下功能：

- [ ] 基本文本对话
- [ ] 图片识别（如果使用）
- [ ] 错误处理
- [ ] 长文本处理
- [ ] 并发请求

## 性能优化建议

1. **请求合并**：如果有多个连续请求，考虑合并为一个
2. **缓存结果**：对于相同的请求，可以缓存结果
3. **加载状态**：显示加载动画，提升用户体验
4. **防抖处理**：避免用户频繁点击导致重复请求

```javascript
// 防抖函数
function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

// 使用防抖
const debouncedCallAI = debounce(callAI, 1000);
```
