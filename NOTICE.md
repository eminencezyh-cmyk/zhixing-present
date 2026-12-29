# 第三方组件和示例素材

知行 PPT 工作台的原创代码及文档采用 [MIT 许可](LICENSE)。源码包不附带 `node_modules`，首次安装会按 `package-lock.json` 下载依赖。各组件保留各自的许可和版权声明。

| 直接依赖 | 锁定版本 | 用途 | 许可 |
| --- | --- | --- | --- |
| @mozilla/readability | 0.6.0 | 提取网页正文 | Apache-2.0 |
| @napi-rs/canvas | 1.2.1 | 导出图片时缩放和裁切 | MIT |
| ipaddr.js | 2.5.0 | 识别网页地址类型 | MIT |
| jsdom | 31.3.0 | 解析网页 | MIT |
| jszip | 3.10.2 | 读取 Office 文件和打包 PPTX | MIT 或 GPL-3.0-or-later |
| lucide | 1.96.0 | 界面图标 | ISC，详见包内 LICENSE |
| pptxgenjs | 4.0.1 | 生成演示文稿 | MIT |
| playwright-core | 1.66.1 | 浏览器自动化测试 | Apache-2.0 |

界面从本机依赖目录加载 Lucide 和 JSZip。重新分发包含这些依赖的成品时，请保留相应的许可证和声明。完整版本及间接依赖见锁文件。

`web/cover.jpg` 用作内置示例的封面，`工作台预览.png` 为应用界面截图，`AI办公提效实战-示例.pptx` 为示例演示文稿。示例中的会议情境用于练习。系统字体、浏览器、PowerPoint 和 Codex CLI 由使用者另行提供。用户导入的资料和图片不随本项目分发。
