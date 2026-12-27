---
title: "短代码示例"
date: 2026-01-25
lastmod: 2026-01-25
draft: false
description: "演示 Tangl 主题内置的 collapse、figure、ltr/rtl 与 rawhtml 等短代码。"
tags: ["Tangl", "短代码"]
categories: ["写作", "站点"]
author: "tangl"
ShowToc: true
ShowReadingTime: true
---

Tangl 主题内置了 8 个短代码，完整说明见主题根目录的 `SHORTCODES.md`。本文演示其中几个常用短代码。

## 折叠内容

{{< collapse summary="点击展开 **YAML 配置示例**" >}}
```yaml
params:
  author: 'tangl'
  ShowToc: true
  ShowCodeCopyButtons: true
```
{{< /collapse >}}

{{< collapse summary="默认展开的折叠块" openByDefault=true >}}
这个折叠块默认处于展开状态。
{{< /collapse >}}

## 图片块

{{< figure
  src="/images/example.svg"
  alt="Tangl 示例图片"
  caption="使用 figure 短代码插入的 **示例图片**，支持图注与居中显示。"
  align="center"
  width="720"
>}}

## 文本方向

{{< ltr >}}
**从左到右**渲染的普通内容。
{{< /ltr >}}

{{< rtl md=true >}}
这段内容被包裹在 `rtl` 容器中，用于测试从右到左的排版方向。
{{< /rtl >}}

## 原样输出 HTML

{{< rawhtml >}}
<div style="padding: 0.75rem 1rem; border: 1px dashed currentColor; border-radius: 8px;">
  这是通过 <code>rawhtml</code> 短代码原样输出的 HTML 内容。
</div>
{{< /rawhtml >}}

## 音频与视频

如果站点中放置了媒体文件，可以这样引用：

```go-html-template
{{</* audio src="/media/example.mp3" */>}}
{{</* video src="/media/example.mp4" */>}}
```
