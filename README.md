# 通通的小站 · tongtong-blog

我的个人博客,基于 [Astro](https://astro.build) 搭建,记录技术笔记、教程和做过的项目。

**在线访问:<https://tongtong-blog.pages.dev>**(部署在 Cloudflare Pages)

## 特性

- **Astro + Tailwind CSS + MDX**,纯静态生成,速度快
- **视觉**:纯黑底、米白字,全站只用一个酸性亮色;英文大字(Big Shoulders Display)配中文小字;直角、细线、无卡片框
- **背景粒子**:几万个发光的点沿流场运动,聚成会变形的立体形状。每次打开的形状都不一样(首页左上角是这一次的编号,`?seed=4F2A` 可以重现某一次);鼠标靠近会把粒子吹散;每个栏目有自己的形状,换页时从一个变成另一个;阅读页里散成安静的尘埃
- **粒子名字入场**:首页进站时粒子拼成名字,鼠标像风一样吹散,点击名字后粒子变成首屏的形体(每次打开浏览器出现一次,`?intro=1` 可重看)
- **交互**:自定义鼠标指针、按钮磁吸、整页顺滑滚动、换页时亮色幕布盖屏、大字逐字升起并随滚动漂移、列表悬浮整行变亮色并浮出封面
- 深色为默认,可切到浅色(纸色底、墨色粒子)并记住选择,切换时有圆形扩散动画
- **文章**:标签、归档、阅读时长、悬浮目录、代码高亮、阅读进度条、图片点击放大、标题锚点
- **教程**:按系列分组,章节有顺序,带上一章 / 下一章
- **项目展示**:扇形握牌的卡片(点击展开、可翻面),详情页宽屏下滚动叙事,流程图随滚动逐步点亮;私有项目只展示介绍和脱敏截图
- **归档**:贡献热力图 + 按年份的目录
- 所有动效都尊重系统的「减少动态效果」设置
- [Giscus](https://giscus.app) 评论(基于 GitHub Discussions)
- RSS 与 sitemap

## 本地运行

需要 Node.js 22 或更高版本。

```bash
npm install
npm run dev      # 开发服务器,http://localhost:4321
npm run build    # 构建到 dist/
npm run preview  # 预览构建结果
```

## 写内容

| 想做的事 | 怎么做 |
| --- | --- |
| 写文章 | 在 `src/content/posts/` 新建 `.md` 或 `.mdx` |
| 写教程 | 在 `src/content/tutorials/<系列>/` 下按章节新建文件,头部填 `series`、`seriesTitle`、`order` |
| 加项目 | 在 `src/content/projects/` 新建文件,可用 `cover` 指定封面图,公开项目填 `repo` |
| 换头像 | 把图片命名为 `avatar.png` / `avatar.jpg` / `avatar.webp` 放进 `public/` |
| 改站点名、导航、栏目的英文大字、社交链接 | 编辑 `src/config.ts` |

文章、教程、项目的 frontmatter 字段定义见 `src/content.config.ts`。项目还可以用 `status`、`highlight` 填写卡牌背面显示的状态和一句话亮点。

## 配置评论(Giscus)

1. 准备一个公开仓库并开启 Discussions,安装 [giscus app](https://github.com/apps/giscus)。
2. 到 [giscus.app](https://giscus.app) 填写仓库,拿到 `repoId` 和 `categoryId`。
3. 填进 `src/config.ts` 的 `GISCUS`。留空则不显示评论区。

## 部署

构建产物是纯静态文件,线上版本部署在 **Cloudflare Pages**:<https://tongtong-blog.pages.dev>。每次推送到 `main`,Cloudflare 会自动重新构建并发布。

在 Cloudflare Pages 里连接这个仓库时,这样填:

| 设置 | 值 |
| --- | --- |
| 框架预设 | Astro |
| 构建命令 | `npm run build` |
| 构建输出目录 | `dist` |
| Node 版本 | 22 或更高(环境变量 `NODE_VERSION` 设为 `22`) |

`astro.config.mjs` 里的 `site` 已经是线上地址,sitemap 和 RSS 链接都用它生成。如果换了域名(比如绑定自己的域名),记得同步修改。

也可以部署到 Vercel、Netlify、GitHub Pages 等任何静态托管。

## 目录结构

```
src/
├── components/   导航、页脚、页头大字、列表行、项目卡牌、热力图等组件
├── content/      文章、教程、项目的内容
├── layouts/      页面布局
├── lib/          小工具(日期与阅读时长、教程分组、头像)
├── pages/        路由页面
├── scripts/      field.ts 是背景粒子,fx.ts 是其余交互(鼠标、转场、滚动、目录、图片放大等)
└── styles/       全局样式(配色只在这里的几个变量里)
public/           头像、项目截图等静态资源
```

## 说明

- 代码以 [MIT 协议](LICENSE) 开源。
- `src/content/` 下的文章、教程和项目是我自己的内容,使用本仓库作为模板时请替换成你自己的。
- 头像、项目截图等个人素材版权归作者所有,使用本仓库作为模板时请替换成你自己的。

## 联系

- GitHub:[@waterbrother666](https://github.com/waterbrother666)
- X(推特):[@tongtongtmj](https://x.com/tongtongtmj)
