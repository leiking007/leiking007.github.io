# Tangl exampleSite

Tangl 主题示例站点，包含完整的站点配置、示例文章、归档、分类、标签、搜索、网址导航与关于页面。

## 结构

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
├── data/nav.yaml       # 网址导航数据
└── static/images/      # 示例图片
```

## 本地预览

在站点或主题仓库根目录执行：

```bash
hugo server --source themes/Tangl/exampleSite --themesDir ../..
```

然后访问 <http://localhost:1313/>。

## 构建

```bash
hugo --source themes/Tangl/exampleSite --themesDir ../.. --destination public
```
