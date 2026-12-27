# 文本编辑器协作约定

- 先读 [README](README.md)。本仓是可选系统包 `text-editor` 的唯一源码维护仓，开发以 `main` 为基线。编辑器维护者在这里修改应用、[登记声明](application.json)、测试和配方。`migration/text-editor` 保留导入历史，原 monorepo 副本已冻结，不再回写。
- Observer 负责应用加载、标签和文件能力接口，原生宿主负责系统文件授权，`ghrah` 发行仓决定组合和选装。跨仓联验使用已发布的接口归档和独立构建的包。
- 界面和文档状态放在 `src/`。只使用公开的 Observer 宿主类型，禁止直接调用原生文件接口或传递完整文档、路径、授权令牌给借用方。
- 发布时递增 [系统包修订](ghrah/recipe.toml)。校验 `pnpm test:unit`、`pnpm build` 和独立封包。确认更新前后原文件、另存目标和未保存标记符合预期。

## 版权与 SPDX

- 按 [README](README.md#许可与署名) 保留原署名。新增源码优先在文件头写明真实的 `SPDX-FileCopyrightText` 和 `SPDX-License-Identifier`。不能写注释时用相邻的 `.license` 文件或 [REUSE.toml](REUSE.toml) 中的明确路径。不要从 Git 作者名推定版权归属。
- 引入或更新外部材料时核对出处、版本、许可、版权和适用的 NOTICE。保留上游声明，避免套用项目默认署名。同步核对包清单及 [LICENSE](LICENSE) 与 [标准许可副本](LICENSES/Apache-2.0.txt)，在仓库根运行 `reuse lint`。
