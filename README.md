# pi-context-mode-lean

Index shell output before slicing it. Keep anchors and errors intact.

常驻 ctx_execute 和 ctx_search，其他工具通过 Codemode 调用。先索引命令输出，再按需切片；保留锚点、错误和混合图片。已集成 [bash-slice](https://github.com/QUNIXNG/bash-slice)，请同时停用其独立入口。

基于 [context-mode 2.2.21](https://github.com/mksglu/context-mode)，固定依赖版本。上游 context-mode 使用 Elastic License 2.0。本仓库通过依赖安装，不重新打包上游代码。

## 安装与更新

验证环境：Windows、Pi 1.10.0、Node.js 26。先停用同功能的原版入口或本地 Lean 入口，避免重复注册。使用 Git 安装，依赖由 Pi 在仓库目录内安装。

```sh
pi install git:github.com/QUNIXNG/pi-context-mode-lean
# 以后更新这个仓库
pi update --extension git:github.com/QUNIXNG/pi-context-mode-lean
```

重新打开会话。要回退，运行 `pi remove git:github.com/QUNIXNG/pi-context-mode-lean` 并重新启用原入口。

## 本地核验

在克隆目录设置 `PI_HOST` 为已安装的 `@earendil-works/pi-coding-agent` 包根目录，执行：

```sh
npm ci --ignore-scripts --legacy-peer-deps
npm run check
```
