---
title: "你好，Tangl"
date: 2026-01-05
lastmod: 2026-01-05
draft: false
description: "Tangl 主题示例站点的第一篇文章，介绍目录、封面、标签与分类等基础配置。"
tags: ["Tangl", "Hugo"]
categories: ["站点"]
author: "tangl"
cover:
  image: "cover.svg"
  alt: "Tangl 示例封面"
  caption: "示例封面图（SVG）"
ShowToc: true
ShowReadingTime: true
---

欢迎使用 **Tangl** 主题。这篇文章用于演示示例站点的封面、目录、摘要、分类与标签等基础能力。

## 站点结构

示例站点位于主题目录的 `exampleSite/` 下，主要结构如下：

```text
exampleSite/
├── hugo.yaml           # 站点、参数与菜单配置
├── content/
│   ├── archives/       # 归档页
│   ├── categories/     # 分类页
│   ├── tags/           # 标签页
│   ├── posts/          # 示例文章
│   ├── about.md        # 关于页
│   ├── nav.md          # 网址导航页
│   └── search.md       # 搜索页
└── data/nav.yaml       # 网址导航数据
```

## 本地预览

在仓库根目录执行：

```bash
hugo server --source themes/Tangl/exampleSite --themesDir ../..
```

打开 <http://localhost:1313/> 即可查看示例站点。

## 页面导航

示例站点包含以下主要页面：

- 首页：文章列表与站点简介
- 归档：按年份汇总全部文章
- 分类 / 标签：按主题浏览文章
- 网址导航：读取 `data/nav.yaml` 渲染站点卡片
- 搜索：基于 Fuse.js 的站内全文搜索
- 关于：主题与示例站点说明
