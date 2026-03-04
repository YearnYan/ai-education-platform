#!/bin/bash

# AI赋能教育平台 - 快速部署脚本

echo "================================"
echo "AI赋能教育平台 - 快速部署"
echo "================================"
echo ""

# 检查是否在正确的目录
if [ ! -f "index.html" ]; then
    echo "错误：请在项目根目录运行此脚本"
    exit 1
fi

# 1. 安装后端依赖
echo "步骤 1/5: 安装后端依赖..."
cd api
npm install
if [ $? -ne 0 ]; then
    echo "错误：依赖安装失败"
    exit 1
fi
cd ..
echo "✓ 依赖安装完成"
echo ""

# 2. 检查Git状态
echo "步骤 2/5: 检查Git状态..."
if [ ! -d ".git" ]; then
    echo "错误：未找到Git仓库，请先运行 git init"
    exit 1
fi
echo "✓ Git仓库已就绪"
echo ""

# 3. 提示创建GitHub仓库
echo "步骤 3/5: 创建GitHub仓库"
echo "请按照以下步骤操作："
echo "1. 访问 https://github.com/new"
echo "2. 创建名为 'ai-education-platform' 的仓库"
echo "3. 不要勾选 'Initialize this repository with a README'"
echo ""
read -p "完成后，请输入你的GitHub用户名: " github_username

if [ -z "$github_username" ]; then
    echo "错误：用户名不能为空"
    exit 1
fi

# 4. 添加远程仓库并推送
echo ""
echo "步骤 4/5: 推送代码到GitHub..."
git remote add origin "https://github.com/$github_username/ai-education-platform.git" 2>/dev/null || git remote set-url origin "https://github.com/$github_username/ai-education-platform.git"
git branch -M main
git push -u origin main

if [ $? -ne 0 ]; then
    echo "错误：推送失败，请检查GitHub用户名和权限"
    exit 1
fi
echo "✓ 代码已推送到GitHub"
echo ""

# 5. 部署到Cloudflare
echo "步骤 5/5: 部署到Cloudflare Pages"
echo ""
echo "请选择部署方式："
echo "1. 通过Cloudflare Dashboard（推荐）"
echo "2. 使用Wrangler CLI"
echo ""
read -p "请选择 (1 或 2): " deploy_choice

if [ "$deploy_choice" = "1" ]; then
    echo ""
    echo "请按照以下步骤操作："
    echo "1. 访问 https://dash.cloudflare.com/"
    echo "2. 进入 'Pages' 页面"
    echo "3. 点击 'Create a project'"
    echo "4. 选择 'Connect to Git'"
    echo "5. 选择刚创建的 'ai-education-platform' 仓库"
    echo "6. 配置构建设置："
    echo "   - Build command: cd api && npm install"
    echo "   - Build output directory: /"
    echo "   - Root directory: /"
    echo "7. 点击 'Save and Deploy'"
    echo ""
    echo "部署完成后，你将获得一个 .pages.dev 域名"

elif [ "$deploy_choice" = "2" ]; then
    echo ""
    echo "使用Wrangler CLI部署..."

    # 检查是否安装了wrangler
    if ! command -v wrangler &> /dev/null; then
        echo "正在安装Wrangler CLI..."
        npm install -g wrangler
    fi

    echo "正在登录Cloudflare..."
    wrangler login

    echo "正在部署..."
    wrangler pages deploy . --project-name=ai-education-platform

    if [ $? -eq 0 ]; then
        echo "✓ 部署成功！"
    else
        echo "错误：部署失败"
        exit 1
    fi
else
    echo "无效的选择"
    exit 1
fi

echo ""
echo "================================"
echo "部署完成！"
echo "================================"
echo ""
echo "下一步："
echo "1. 访问你的网站，测试所有功能"
echo "2. 查看 API_INTEGRATION.md 了解如何修改子网站"
echo "3. 查看 DEPLOYMENT.md 了解更多部署选项"
echo ""
echo "API健康检查: https://your-domain.com/api/health"
echo ""
