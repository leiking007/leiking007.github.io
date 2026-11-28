# Tangl 短代码使用手册

本主题自带 8 个短代码，源码位于 `layouts/_shortcodes/`。

> 统一使用 `{{< ... >}}` 语法调用（输出 HTML）。`{{% ... %}}` 会让短代码输出再次经过 Markdown 渲染，除特殊需求外不要使用。
> 参数推荐写成命名参数：`key="value"`；布尔值不要加引号（`true` / `false`）。

## 快速索引

| 短代码 | 用途 |
| --- | --- |
| [`audio`](#audio) | 插入音频播放器 |
| [`video`](#video) | 插入视频播放器 |
| [`collapse`](#collapse) | 可折叠的内容块 |
| [`figure`](#figure) | 带说明、链接、居中的图片块 |
| [`in-text-img`](#in-text-img) | 行内小图标 / 小图片 |
| [`ltr`](#ltr--rtl) | 强制从左到右排版 |
| [`rtl`](#ltr--rtl) | 强制从右到左排版 |
| [`rawhtml`](#rawhtml) | 原样输出 HTML |

---

## audio

插入一个音频播放器。

| 参数 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `src` | string | 是 | 音频地址，支持站内路径或完整 URL |

```go-html-template
{{< audio src="/media/example.mp3" >}}
```

输出为 `<audio controls muted>`。主题固定带 `muted`，需要有声播放时由用户手动取消静音。

---

## video

插入一个视频播放器。

| 参数 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `src` | string | 是 | 视频地址，支持站内路径或完整 URL |

```go-html-template
{{< video src="/media/example.mp4" >}}
```

输出为 `<video controls muted>`，不支持 `poster`、`autoplay` 等额外参数。

---

## collapse

可折叠内容块，适合放长代码、补充说明、答案等。

| 参数 | 类型 | 必填 | 默认 | 说明 |
| --- | --- | --- | --- | --- |
| `summary` | string | 是 | — | 折叠标题，支持行内 Markdown |
| `openByDefault` | bool | 否 | `false` | 是否默认展开 |

````go-html-template
{{< collapse summary="点击展开 **示例代码**" >}}
```js
console.log("hello");
```
{{< /collapse >}}
````

默认展开：

```go-html-template
{{< collapse summary="默认展开" openByDefault=true >}}
这里的内容初始可见。
{{< /collapse >}}
```

注意：

- `summary` 是必填项，缺失时构建会输出警告。
- 布尔值请写 `openByDefault=true`，写成 `openByDefault="true"` 不会生效。
- 短代码会被包在 `<p>` 中，建议单独成段使用，不要嵌在行内文字里。

---

## figure

图片块，比 Markdown 图片多了居中、图注、来源链接、外链等能力。

| 参数 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `src` | string | 是 | 图片地址 |
| `alt` | string | 否 | 替代文本；未填时使用 `caption` 的纯文本 |
| `width` | string/number | 否 | `width` 属性 |
| `height` | string/number | 否 | `height` 属性 |
| `title` | string | 否 | 图注上方的主标题（原样输出） |
| `caption` | string | 否 | 图注，支持 Markdown |
| `attr` | string | 否 | 来源说明，支持 Markdown |
| `attrlink` | string | 否 | 来源链接；填写后 `attr` 会变成链接 |
| `link` | string | 否 | 点击图片跳转的地址 |
| `target` | string | 否 | 配合 `link` 使用，如 `_blank` |
| `rel` | string | 否 | 配合 `link` 使用，如 `noopener` |
| `align` | string | 否 | 填 `center` 时水平居中 |
| `class` | string | 否 | 追加到 `<figure>` 上的 class |

基础用法：

```go-html-template
{{< figure
  src="/images/cover.jpg"
  alt="封面"
  caption="图片说明，支持 **Markdown**"
  align="center"
>}}
```

带外链和来源：

```go-html-template
{{< figure
  src="/images/cover.jpg"
  link="https://example.com/original"
  target="_blank"
  rel="noopener"
  caption="点击图片查看原图"
  attr="图片来源"
  attrlink="https://example.org"
  width="720"
>}}
```

注意：

- `align="center"` 会在图片地址后拼接 `#center`，由样式表负责居中。
- `title` 不经过 Markdown 渲染，`caption` 会。
- 图片默认懒加载（`loading="lazy"`）。

---

## in-text-img

在文字行内插入小图标或小图片，例如标记、徽章、行内示意图。

| 参数 | 类型 | 必填 | 默认 | 说明 |
| --- | --- | --- | --- | --- |
| `url` | string | 是 | — | 图片地址（注意参数名是 `url`，不是 `src`） |
| `height` | number | 否 | `15` | 图片高度（px） |
| `alt` | string | 否 | 空 | 替代文本 |

行内使用（短代码和文字写在同一行，避免换行）：

```go-html-template
部署前请确认 {{< in-text-img url="/icons/check.svg" height="18" alt="完成" >}} 所有检查项已通过。
```

输出为 `<img class="in-text" ...>`，不会触发图片放大灯箱。

---

## ltr / rtl

强制一段内容按从左到右（`ltr`）或从右到左（`rtl`）排版，常用于混排阿拉伯语、希伯来语或代码方向。

| 参数 | 类型 | 必填 | 默认 | 说明 |
| --- | --- | --- | --- | --- |
| 内容 | — | 是 | — | 短代码包裹的内容 |
| `md` | bool | 否 | `true` | 是否按 Markdown 渲染 |

```go-html-template
{{< ltr >}}
**默认按 Markdown 渲染**
{{< /ltr >}}

{{< rtl md=true >}}
## 从右到左的标题
{{< /rtl >}}
```

输出原始文本（不渲染 Markdown）：

```go-html-template
{{< ltr md=false >}}**这段会原样输出**{{< /ltr >}}
```

`md` 也可以作为第一个位置参数：

```go-html-template
{{< rtl true >}}按 Markdown 渲染{{< /rtl >}}
{{< ltr false >}}原样输出{{< /ltr >}}
```

注意：`md="false"`（带引号）会被当作普通字符串，仍然渲染 Markdown。需要关闭渲染时请写 `md=false`（不加引号）。

---

## rawhtml

原样输出内部 HTML，适合插入主题样式已经支持、但 Markdown 不方便表达的结构。

```go-html-template
{{< rawhtml >}}
<span class="badge">Beta</span>
{{< /rawhtml >}}
```

注意：

- 内容不做任何转义或过滤，只应写入自己可信的 HTML。
- 站点配置 `markup.goldmark.renderer.unsafe` 已开启，普通 Markdown 中也可以直接写 HTML；`rawhtml` 主要用于需要避免 Markdown 再处理的场景。

---

## 相关渲染钩子（不是短代码）

主题还定制了两个 Markdown 渲染钩子，写文章时会直接影响最终效果：

- `layouts/_markup/render-image.html`
  - 站内相对路径图片会优先从页面资源、全局资源中查找，找不到时按页面相对路径拼接。
  - 自动添加 `loading="lazy"`，并保留 `![alt](src "title")` 的属性。
- `layouts/_markup/render-blockquote.html`
  - 支持 GitHub 风格提示块：

```markdown
> [!NOTE]
> 提示内容

> [!WARNING]
> 警告内容
```

支持的类型：`NOTE`、`TIP`、`IMPORTANT`、`WARNING`、`CAUTION`。
