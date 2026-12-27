---
title: "Markdown 语法示例"
date: 2026-01-12
lastmod: 2026-01-12
draft: false
description: "展示标题、列表、表格、引用块、提示块与脚注等常用 Markdown 语法在 Tangl 主题中的渲染效果。"
tags: ["Markdown", "Hugo"]
categories: ["写作"]
author: "tangl"
ShowToc: true
ShowReadingTime: true
---

本文汇总常用 Markdown 语法，方便检查 Tangl 主题的正文排版效果。

## 标题与段落

这是普通段落，包含 **加粗**、*斜体*、~~删除线~~、`行内代码` 以及 [外部链接](https://gohugo.io/)。

### 三级标题

#### 四级标题

## 列表

无序列表：

- 第一项
- 第二项
  - 嵌套子项
- 第三项

有序列表：

1. 准备内容
2. 编写配置
3. 构建站点

任务列表：

- [x] 创建示例站点
- [x] 配置主菜单
- [ ] 发布到线上

## 引用与提示块

普通引用：

> 这是一段引用文本。
>
> —— 示例来源

GitHub 风格提示块：

> [!NOTE]
> 这里是 **NOTE** 提示内容。

> [!TIP]
> 这里是 **TIP** 提示内容。

> [!WARNING]
> 这里是 **WARNING** 提示内容。

## 表格

| 页面 | 布局 | 说明 |
| --- | --- | --- |
| 首页 | 默认 | 展示站点简介与最新文章 |
| 归档 | `archives` | 按年份列出全部文章 |
| 搜索 | `search` | 站内全文搜索 |
| 网址导航 | `nav` | 按分组展示站点卡片 |

## 代码

行内代码：`site.Params.homeInfoParams`。

代码块：

```yaml
params:
  author: 'tangl'
  mainSections: ['posts']
  ShowToc: true
```

## 分隔线

---

## 脚注

Tangl 主题基于 Hugo 构建[^1]。

[^1]: 更多信息可以参考 [Hugo 官方文档](https://gohugo.io/documentation/)。
