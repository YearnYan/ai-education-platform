# 部署指南

## 1. 创建GitHub仓库

### 方式一：通过GitHub网站创建

1. 访问 https://github.com/new
2. 填写仓库信息：
   - Repository name: `ai-education-platform`
   - Description: `AI赋能教育 - 智能教育工具集`
   - 选择 Public 或 Private
   - **不要**勾选 "Initialize this repository with a README"
3. 点击 "Create repository"

4. 在本地执行以下命令推送代码：
```bash
git remote add origin https://github.com/YOUR_USERNAME/ai-education-platform.git
git branch -M main
git push -u origin main
```

### 方式二：使用GitHub CLI（如果已安装）

```bash
gh repo create ai-education-platform --public --source=. --remote=origin --push
```

## 2. 部署到Cloudflare Pages

### 方法一：通过Cloudflare Dashboard

1. 登录 https://dash.cloudflare.com/
2. 进入 "Pages" 页面
3. 点击 "Create a project"
4. 选择 "Connect to Git"
5. 授权并选择刚创建的GitHub仓库
6. 配置构建设置：
   - Build command: `cd api && npm install`
   - Build output directory: `/`
   - Root directory: `/`
7. 添加环境变量（如果需要）
8. 点击 "Save and Deploy"

### 方法二：使用Wrangler CLI

1. 安装Wrangler：
```bash
npm install -g wrangler
```

2. 登录Cloudflare：
```bash
wrangler login
```

3. 部署：
```bash
wrangler pages deploy . --project-name=ai-education-platform
```

## 3. 配置自定义域名（可选）

1. 在Cloudflare Pages项目设置中
2. 进入 "Custom domains"
3. 添加你的域名
4. 按照提示配置DNS记录

## 4. 后端API部署

### 使用Cloudflare Workers

1. 修改 `wrangler.toml` 中的配置
2. 部署Worker：
```bash
cd api
wrangler publish
```

### 或使用其他服务器

如果你有自己的服务器，可以：

1. 上传 `api` 目录到服务器
2. 安装依赖：
```bash
cd api
npm install
```

3. 使用PM2启动服务：
```bash
npm install -g pm2
pm2 start server.js --name ai-education-api
pm2 save
pm2 startup
```

4. 配置Nginx反向代理：
```nginx
server {
    listen 80;
    server_name your-domain.com;

    location /api/ {
        proxy_pass http://localhost:3000/api/;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }

    location / {
        root /path/to/your/project;
        index index.html;
        try_files $uri $uri/ /index.html;
    }
}
```

## 5. 更新子网站中的API端点

部署完成后，需要更新各个子网站中的API调用地址：

将所有子网站中的API调用从：
```javascript
fetch('https://api.openai.com/v1/chat/completions', ...)
```

改为：
```javascript
fetch('/api/chat', ...)
```

或者使用完整域名：
```javascript
fetch('https://your-domain.com/api/chat', ...)
```

## 6. 测试部署

1. 访问你的网站首页
2. 点击各个子网站入口
3. 测试AI功能是否正常工作
4. 检查API Key轮询是否正常

## 7. 监控和维护

### 查看API健康状态

访问：`https://your-domain.com/api/health`

返回示例：
```json
{
  "status": "ok",
  "totalKeys": 20,
  "availableKeys": 20,
  "keyStats": [...]
}
```

### 日志查看

如果使用Cloudflare Workers：
```bash
wrangler tail
```

如果使用PM2：
```bash
pm2 logs ai-education-api
```

## 常见问题

### Q: API调用失败怎么办？
A: 检查 `/api/health` 端点，查看API Key状态。如果所有Key都被阻塞，等待5分钟后会自动恢复。

### Q: 如何添加更多API Key？
A: 编辑 `api/server.js` 文件，在 `API_KEYS` 数组中添加新的Key。

### Q: 如何更换AI模型？
A: 编辑 `api/server.js` 文件，修改 `model` 参数。

### Q: 子网站无法访问？
A: 检查文件路径是否正确，确保所有HTML文件都在正确的目录中。

## 安全建议

1. 定期更换API Key
2. 启用HTTPS
3. 配置CORS策略
4. 添加访问频率限制
5. 监控API使用情况

## 更新部署

当需要更新代码时：

```bash
git add .
git commit -m "Update: 描述你的更改"
git push origin main
```

Cloudflare Pages会自动检测到更新并重新部署。
