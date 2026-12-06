# GitHub Pages 提交说明（作业要求 b）

## 当前状态

本环境的 GitHub 连接处于**未授权**状态，授权请求已被取消，因此无法由助手直接创建仓库、推送源码并开启 Pages。源码与本说明已整理完毕，可在本地完成剩余步骤（约 2 分钟）。

## 已验证的备用成果链接

https://ai-aquarium-hall.app.workbuddy.host/?sharecode=7HYBRLXFLB

该链接为纯静态站点，内容与即将上传 GitHub 的源码完全一致，已验证可正常打开。

## 本地推送步骤

在本目录（`2026-12-06_3D水族馆展厅`）打开终端，依次执行：

```bash
git init
git add .
git commit -m "Initial commit: AI aquarium hall"
git branch -M main
git remote add origin https://github.com/<你的用户名>/ai-aquarium-hall.git
git push -u origin main
```

执行前请先在 GitHub 网页端新建空仓库 `ai-aquarium-hall`（不要勾选初始化 README，避免首次推送冲突），并把命令中的 `<你的用户名>` 替换为实际用户名。若本机尚未配置 Git 身份，先执行：

```bash
git config --local user.name "你的 GitHub 用户名"
git config --local user.email "你的 GitHub 邮箱"
```

## 开启 Pages

1. 打开 `https://github.com/<你的用户名>/ai-aquarium-hall`
2. 进入 **Settings → Pages**
3. **Build and deployment** → Source 选择 **Deploy from a branch**
4. Branch 选 `main`，Directory 选 `/ (root)`，点击 Save
5. 等待 1–2 分钟，访问 `https://<你的用户名>.github.io/ai-aquarium-hall/` 确认可正常打开

## 回填报告

把上面第 5 步得到的 GitHub Pages 链接，以及仓库地址 `https://github.com/<你的用户名>/ai-aquarium-hall`，填入《人工智能基础与应用》实验报告封面表格的"成果链接"与"仓库链接"两栏。当前报告中已注明 GitHub 授权未完成，并用备用链接占位。

## 提交包内容

`源代码提交包.zip` 包含本目录全部网页源码、`vendor/three.min.js`、`assets/photos/` 六张照片、`README.md` 运行说明、`AI_COLLABORATION.md` 与 `AI交互记录.docx`。解压后保持 `index.html` 在根目录即可直接部署。
