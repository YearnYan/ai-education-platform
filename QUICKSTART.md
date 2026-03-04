# 快速开始指南

## 🚀 5分钟快速部署

### 前提条件

- Git已安装
- Node.js已安装（v14+）
- GitHub账号
- Cloudflare账号

### 步骤1：推送到GitHub

**Windows用户：**
```bash
# 双击运行
deploy.bat
```

**Linux/Mac用户：**
```bash
chmod +x deploy.sh
./deploy.sh
```

或者手动执行：
```bash
# 1. 添加远程仓库（替换YOUR_USERNAME）
git remote add origin https://github.com/YOUR_USERNAME/ai-education-platform.git

# 2. 推送代码
git branch -M main
git push -u origin main
```

### 步骤2：部署到Cloudflare Pages

1. 访问 https://dash.cloudflare.com/
2. 进入 **Pages** → **Create a project**
3. 点击 **Connect to Git**
4. 选择 **ai-education-platform** 仓库
5. 构建设置保持默认（留空）
6. 点击 **Save and Deploy**

等待1-2分钟，部署完成！

### 步骤3：获取网站地址

部署完成后，你会得到一个地址：
```
https://ai-education-platform.pages.dev
```

访问这个地址，你就能看到你的网站了！

### 步骤4：测试功能

1. 访问首页，查看17个工具入口
2. 点击任意工具，测试是否能正常访问
3. 访问健康检查：`https://your-domain.pages.dev/api/health`

## ⚠️ 重要提示

### 子网站API调用需要修改

当前子网站中的API调用还是直接调用外部API，需要修改为使用后端API。

**查找需要修改的文件：**
```bash
# 查找包含API KEY的文件
grep -r "sk-" --include="*.html" .

# 查找包含API URL的文件
grep -r "api.linapi.net" --include="*.html" .
```

**修改方法：**

参考 `API_INTEGRATION.md` 文档，主要修改：

1. **删除API KEY：**
```javascript
// 删除这行
const API_KEY = 'sk-xxx...';
```

2. **修改API URL：**
```javascript
// 修改前
const API_URL = 'https://api.linapi.net/v1/chat/completions';

// 修改后
const API_URL = '/api/chat';
```

3. **修改fetch调用：**
```javascript
// 修改前
const response = await fetch(API_URL, {
    method: 'POST',
    headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${API_KEY}`  // 删除这行
    },
    body: JSON.stringify({
        model: MODEL,  // 删除这行
        messages: messages
    })
});

// 修改后
const response = await fetch(API_URL, {
    method: 'POST',
    headers: {
        'Content-Type': 'application/json'
    },
    body: JSON.stringify({
        messages: messages
    })
});
```

### 修改后重新部署

```bash
git add .
git commit -m "Update API calls to use backend"
git push origin main
```

Cloudflare Pages会自动检测更新并重新部署。

## 📊 监控和维护

### 查看API状态

访问：`https://your-domain.pages.dev/api/health`

返回示例：
```json
{
  "status": "ok",
  "service": "AI Education Platform API",
  "version": "1.0.0",
  "timestamp": "2026-03-04T12:00:00.000Z"
}
```

### 查看部署日志

在Cloudflare Dashboard中：
1. 进入你的Pages项目
2. 点击 **Deployments**
3. 查看部署历史和日志

## 🎯 下一步

1. ✅ 修改所有子网站的API调用
2. ✅ 测试所有AI功能
3. ✅ 配置自定义域名（可选）
4. ✅ 添加访问统计（可选）
5. ✅ 优化性能（可选）

## 📚 更多文档

- [README.md](README.md) - 项目概述
- [DEPLOYMENT.md](DEPLOYMENT.md) - 详细部署指南
- [API_INTEGRATION.md](API_INTEGRATION.md) - API集成指南
- [PROJECT_SUMMARY.md](PROJECT_SUMMARY.md) - 项目总结

## ❓ 常见问题

### Q: 部署失败怎么办？
A: 检查GitHub仓库是否正确连接，查看Cloudflare部署日志。

### Q: API调用失败？
A: 确保已修改子网站的API调用代码，使用 `/api/chat` 而不是直接调用外部API。

### Q: 如何添加新的工具？
A: 在首页 `index.html` 中添加新的卡片，创建对应的子网站目录。

### Q: 如何更换API KEY？
A: 编辑 `functions/api/chat.js` 文件，修改 `API_KEYS` 数组。

## 🆘 需要帮助？

查看详细文档或联系技术支持。

---

**祝你部署顺利！🎉**
