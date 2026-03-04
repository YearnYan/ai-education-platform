@echo off
chcp 65001 >nul
echo ================================
echo AI赋能教育平台 - 快速部署
echo ================================
echo.

REM 检查是否在正确的目录
if not exist "index.html" (
    echo 错误：请在项目根目录运行此脚本
    pause
    exit /b 1
)

REM 1. 安装后端依赖
echo 步骤 1/5: 安装后端依赖...
cd api
call npm install
if errorlevel 1 (
    echo 错误：依赖安装失败
    pause
    exit /b 1
)
cd ..
echo ✓ 依赖安装完成
echo.

REM 2. 检查Git状态
echo 步骤 2/5: 检查Git状态...
if not exist ".git" (
    echo 错误：未找到Git仓库，请先运行 git init
    pause
    exit /b 1
)
echo ✓ Git仓库已就绪
echo.

REM 3. 提示创建GitHub仓库
echo 步骤 3/5: 创建GitHub仓库
echo 请按照以下步骤操作：
echo 1. 访问 https://github.com/new
echo 2. 创建名为 'ai-education-platform' 的仓库
echo 3. 不要勾选 'Initialize this repository with a README'
echo.
set /p github_username="完成后，请输入你的GitHub用户名: "

if "%github_username%"=="" (
    echo 错误：用户名不能为空
    pause
    exit /b 1
)

REM 4. 添加远程仓库并推送
echo.
echo 步骤 4/5: 推送代码到GitHub...
git remote add origin "https://github.com/%github_username%/ai-education-platform.git" 2>nul
if errorlevel 1 (
    git remote set-url origin "https://github.com/%github_username%/ai-education-platform.git"
)
git branch -M main
git push -u origin main

if errorlevel 1 (
    echo 错误：推送失败，请检查GitHub用户名和权限
    pause
    exit /b 1
)
echo ✓ 代码已推送到GitHub
echo.

REM 5. 部署到Cloudflare
echo 步骤 5/5: 部署到Cloudflare Pages
echo.
echo 请选择部署方式：
echo 1. 通过Cloudflare Dashboard（推荐）
echo 2. 使用Wrangler CLI
echo.
set /p deploy_choice="请选择 (1 或 2): "

if "%deploy_choice%"=="1" (
    echo.
    echo 请按照以下步骤操作：
    echo 1. 访问 https://dash.cloudflare.com/
    echo 2. 进入 'Pages' 页面
    echo 3. 点击 'Create a project'
    echo 4. 选择 'Connect to Git'
    echo 5. 选择刚创建的 'ai-education-platform' 仓库
    echo 6. 配置构建设置：
    echo    - Build command: cd api ^&^& npm install
    echo    - Build output directory: /
    echo    - Root directory: /
    echo 7. 点击 'Save and Deploy'
    echo.
    echo 部署完成后，你将获得一个 .pages.dev 域名
) else if "%deploy_choice%"=="2" (
    echo.
    echo 使用Wrangler CLI部署...

    REM 检查是否安装了wrangler
    where wrangler >nul 2>nul
    if errorlevel 1 (
        echo 正在安装Wrangler CLI...
        call npm install -g wrangler
    )

    echo 正在登录Cloudflare...
    call wrangler login

    echo 正在部署...
    call wrangler pages deploy . --project-name=ai-education-platform

    if errorlevel 1 (
        echo 错误：部署失败
        pause
        exit /b 1
    )
    echo ✓ 部署成功！
) else (
    echo 无效的选择
    pause
    exit /b 1
)

echo.
echo ================================
echo 部署完成！
echo ================================
echo.
echo 下一步：
echo 1. 访问你的网站，测试所有功能
echo 2. 查看 API_INTEGRATION.md 了解如何修改子网站
echo 3. 查看 DEPLOYMENT.md 了解更多部署选项
echo.
echo API健康检查: https://your-domain.com/api/health
echo.
pause
