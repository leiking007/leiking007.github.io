# next

简洁、快速、可定制的 Hugo 主题，基于 [Hugo NexT](https://github.com/hugo-next/hugo-theme-next) 整理，采用 Gemini 布局，支持简体中文与英文。

## 特性

- Gemini 布局与响应式设计
- 文章、分类、标签、归档、友链、关于页
- 本地搜索、代码高亮、Mermaid、数学公式、图片查看器与常用短代码
- 浅色 / 深色模式、阅读进度、返回顶部
- 可自定义侧边栏、页脚、样式文件
- 中英文双语示例站点

## 环境要求

- Hugo Extended ≥ 0.158.0（已在 0.160.1 验证）

## 本地预览示例站点

在站点根目录执行：

```bash
hugo server --source themes/next/exampleSite --themesDir ../.. --port 1414 --panicOnWarning
```

或进入 `themes/next/exampleSite` 后运行：

```bash
./startup.sh
```

## 使用主题

1. 将主题放到站点的 `themes/next/` 目录。
2. 在站点配置中设置：

```yaml
theme: next
```

3. 参考 `exampleSite` 组织站点配置与内容：

```text
exampleSite/
├── hugo.yaml            # 基础配置、主题参数、菜单与语言
├── content/
│   ├── zh-cn/           # 简体中文内容
│   └── en-us/           # 英文内容
├── data/flinks/         # 分语言友链数据
├── layouts/_partials/   # 自定义侧边栏与页脚
├── static/              # 自定义样式、图片、音乐等静态资源
└── startup.sh
```

4. 严格模式构建：

```bash
hugo --panicOnWarning --printPathWarnings
```

## 配置说明

- `hugo.yaml`：单文件配置，包含站点地址、标题、主题名、分页、Markdown、输出格式、主题参数、菜单、语言以及英文参数覆盖。
- `data/flinks/{zh-cn,en-us}.yaml`：各语言友链数据。

## 许可证

基于 [hugo-next/hugo-theme-next](https://github.com/hugo-next/hugo-theme-next) 修改，遵循 MIT License，详见 `LICENSE`。
