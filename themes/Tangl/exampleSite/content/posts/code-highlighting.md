---
title: "代码高亮示例"
date: 2026-01-18
lastmod: 2026-01-18
draft: false
description: "展示 Tangl 主题的语法高亮、行号、代码复制按钮与折叠代码块效果。"
tags: ["Java", "Python", "YAML"]
categories: ["后端"]
author: "tangl"
ShowToc: true
ShowReadingTime: true
ShowCodeCopyButtons: true
---

Tangl 主题使用 Hugo 内置的 Chroma 语法高亮，并启用了行号与代码复制按钮。

## Java

```java
public class Hello {
    public static void main(String[] args) {
        String name = "Tangl";
        System.out.println("Hello, " + name + "!");
    }
}
```

## Python

```python
from pathlib import Path


def list_markdown_files(root: str) -> list[Path]:
    return sorted(Path(root).rglob("*.md"))


if __name__ == "__main__":
    for path in list_markdown_files("content"):
        print(path)
```

## YAML

```yaml
baseURL: 'https://example.org/'
title: 'Tangl'
theme: 'Tangl'
params:
  mainSections: ['posts']
  ShowToc: true
```

## Bash

```bash
hugo server --source themes/Tangl/exampleSite --themesDir ../.. --port 1313
```

## 指定行高亮

```javascript {hl_lines=[2, 4]}
function greet(name) {
  const message = `Hello, ${name}!`;
  console.log(message);
  return message;
}
```

## 无行号

使用 `linenos=false` 可以关闭单个代码块的行号：

```text {linenos=false}
第一行
第二行
第三行
```
