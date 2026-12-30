# 文本编辑器

这是 Observer 的可选桌面应用。每个标签有自己的文档，支持打开 UTF-8 文件、原位保存、另存为和向借入的草稿引用选区。编辑器只接触宿主提供的文档和用户选定的文件。浏览器不支持写回时可以下载副本，下载不会清除未保存标记。

工具栏显示编码和换行格式。`CR/LF*` 表示原稿混用换行符。未修改时逐字保存，修改后统一沿用第一处换行。

## 在本机浏览器中接收文档

修订 3 增加 `mountReceived` 导出。隔离宿主向独立挂载提供 `ObserverTextFiles` 和标题回调，组件挂载后调用一次打开，不提供切换到任意本机文件的入口。文本、换行和未保存标记仍由同一套文档逻辑维护。此时保存由宿主确认新建副本，原件不变。遇到同名替换时保留草稿，请选择“另存为”。关闭源标签、撤回或授权到期将结束这次隔离编辑。原桌面手动打开、保存、借出选区保持原行为。

修订 4 增加只读退出查询。桌面组件和隔离挂载返回的卸载函数均提供 `requestLeave()`，读写中返回 `pending`，有未保存内容时返回 `unsaved`，其余返回 `ready`。查询不传递文件信息，也不会保存或放弃草稿。

修订 5 的隔离挂载始终只向宿主请求一次文档。即使宿主声明了 `inputOnly`，也不会创建或触发本机文件选择器。第四个可选参数 `reportDirty` 在挂载和编辑状态变化时接收布尔值，标题仅用于展示。保存超限时沿用接收窗口的限制，原桌面仍按 8 MiB 提示。

## 独立构建

使用 Node 26 和 pnpm 12。在独立检出的仓库根运行以下命令。系统包使用 mei 和已填充的 pnpm 离线缓存。Linux 构建还需要 Bubblewrap。

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm test:unit
pnpm build
# 需要本机 Playwright Chromium，测试仅加载本地文件
node tests/check-received.mts
mei recipe build . --target linux-x86_64 --out dist/package
```

修订 7 通过[构建配方](ghrah/recipe.toml)交付[应用声明](application.json)、编译后的 `editor.js` 和[随包图标](src/icons/manifest.json)。宿主类型使用锁定的 0.2.0 归档。运行时从同源的 `/shell/vue.js` 获取 Vue。开发时修改源码后使用新的输出目录并加 `--development`。

## 接入桌面

需要 ghrah-observer 0.3.0-alpha.0 修订 6 或更新的同版修订，以及与之配套的后端。发行组合把 `text-editor` 加入成员，声明同名资源和投影，并将以下许可与现有 Observer 设置合并。

```toml
[resources.text-editor]
package = "text-editor"
export = "text-editor"
format = "web-assets"
members = ["application.json", "editor.js", "icons/Fluent-MIT.txt", "icons/editor.svg", "icons/manifest.json"]

[projections.observer.text-editor]
kind = "resource"
resource = "text-editor"
to = "/desktop_modules/text-editor"

[settings.observer]
desktop_tabs = ["text-editor"]
desktop_files = ["text-editor"]
desktop_borrow_hosts = ["text-editor"]
```

标签和文件能力都必须具备。接纳借入标签是可选能力，只有来源也获准借出时才能引用选区。移除时一并去掉成员、投影、资源和对应许可。切换前应先保存文档并正常退出。浏览器刷新会提醒用户推迟操作，强制终止进程可能丢失未保存的内容。

在测试机上使用 `node tests/check-installed.mts <安装代目录>` 对包含 Subject 的本地 ghrah 组合验收。脚本在临时目录启动服务，需要空闲的 Observer 端口、Linux Chromium 或 Windows Edge。它检查真实浏览器文件句柄，并用限定两个临时文件的替身验证原生桥接协议。原生对话框和授权实现由宿主单独测试。

## 许可与署名

本仓项目源码采用 [Apache-2.0](LICENSE)。[REUSE.toml](REUSE.toml) 沿用原仓的版权声明，文件头和相邻 `.license` 文件中的明确标注优先。外部依赖和随附材料各自保留上游许可。

迁仓时的 Git 作者署名包括 chenxya。完整贡献记录见 `git log`。此处按历史记录致谢，版权归各自权利人所有。

仓内的 [Observer 宿主类型归档](src/vendor/ghrah-observer-web-0.2.0.tgz)保留上游 Apache-2.0 许可，完整性摘要见 [pnpm 锁文件](pnpm-lock.yaml)。

应用入口采用 [Fluent UI System Color Icons](https://github.com/microsoft/fluentui-system-icons)。[图标清单与 MIT 许可](src/icons/Fluent-MIT.txt)位于包内的 `icons/` 目录。
