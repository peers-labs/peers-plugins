# Station Dashboard Web 迁移说明

**状态标记：`SOURCE_IMPORTED_WEB_BUILD_VERIFIED_LOCAL`**

本目录是真实 Station Dashboard 完整 React Web 管理面的迁移源码树，已从 peers-social 复制到 peers-plugins，并完成仓外静态引用本地化与一次真实 Station 登录冒烟。Go 后端仍由 peers-social Station module 权威构建和挂载；本目录不是已发布插件，也不代表 Desktop Lynx 宿主已完成集成。

## 来源

- 源仓库（只读，未做任何修改）：`/Users/bytedance/Documents/Projects/peers-touch/peers-social`
- 源目录（绝对路径）：`/Users/bytedance/Documents/Projects/peers-touch/peers-social/apps/station/app/subserver/dashboard/web`
- 源 commit：`e7c6cb1fcfa3acf3294badc2f856ed26cba0ba4d`（复制前 `git rev-parse HEAD` 与任务指定一致，该目录工作区无未提交改动）
- 目标目录：`/Users/bytedance/Documents/Projects/peers-touch/peers-plugins/applets/peers.dashboard/web`
- 导入日期：2026-12-19
- 机器清单：[`migration-manifest.json`](./migration-manifest.json)（schema `peers.dashboard.web-migration/v1`）

## 复制范围与统计

初始使用 `rsync -a` 复制源目录全部工程文件，排除 `node_modules/`、`dist/`、`coverage/`、`*.log`、`.vite/`、`*.tsbuildinfo`、`.cache/`、`.DS_Store`。复制后用 `find` 排序 diff 校验，源（排除产物）与目标文件清单完全一致。为解除跨仓构建阻断，迁移树随后本地化了 i18n JSON、Vite 配置和 `.gitignore`，这些迁移适配不回写 peers-social。

- 复制文件数：**83 个**（根工程配置 6 个：`.gitignore`、`index.html`、`package.json`、`tsconfig.json`、`tsconfig.node.json`、`vite.config.ts`；`src/` 下 77 个）
- TypeScript/TSX：**75 个文件，10,572 行**（`find src -name '*.ts' -o -name '*.tsx' | xargs wc -l`）
- CSS：2 个文件，247 行；`src/` 全部文本合计 77 个文件、10,819 行
- 分层行数（ts/tsx）：pages 5,928；components 2,253；api 1,676；store 346；hooks 165；utils 105；types 10

## 本地验证（2026-12-19）

- 已把 `packages/locales/{en,zh-CN}/dashboard.json` vendor 到 `src/locales/`，`src/i18n.ts` 不再引用 peers-social 仓外路径。
- `vite.config.ts` 已移除 peers-social 专用 `uiSurfaceAuthorityPlugin`，别名改为本目录绝对路径，开发代理目标可用 `PEERS_DASHBOARD_API_TARGET` 覆盖。
- 跨仓 `@peers-touch/ui` / `@peers-touch/ui-composite` 本次通过本地 `node_modules/@peers-touch/*` 符号链接到 peers-social 对应 workspace 包完成构建；这是本地开发验证，不是可复制的发布依赖方案。
- `pnpm check`（`tsc --noEmit`）退出码 **0**。
- `pnpm build`（Vite production）**成功**：20,608 modules transformed，产物在 `dist/`（`index.html` + `assets/index-*.js/css`），仅有 chunk > 500 kB 的体积告警。
- `pnpm test` 的纯 Node 测试可运行：**4 个测试文件 / 17 tests passed**；组件测试因迁移目录缺少源 workspace 根提供的 `jsdom` / Testing Library 环境而未完整跑通，失败原因是测试工具链缺失，不是产品源码类型错误。
- 真实 Station 冒烟：`PEERS_DASHBOARD_API_TARGET=http://10.37.52.145:18680 pnpm dev --host 127.0.0.1 --port 3211` 后，Playwright 使用 `peers / peers` 登录成功；`POST /dashboard/api/auth/login` 与 Overview 的 stats/recent-actors/recent-audit-logs 均为 200，页面渲染 588 Actors、9 Nodes、26 Services。证据在 peers-social `.local/reports/dashboard-pluginization-20261219/migrated-web-login-result.json` 与 `migrated-web-logged-in.png`，登录页截图为 `migrated-web-login.png`。
- 冒烟中有一条 React `tbody` key 警告（既有 Dashboard 表格空行 key 问题），未阻断登录和 Overview 数据渲染。

## 功能面盘点

### 页面（PageRouter 路由 15 个）

路由为 hash 路由（`#/<id>`，见 `src/hooks/useHashRouter.ts`、`src/utils/constants.ts`），标题以 `DashboardLayout.tsx` 侧边栏与 i18n 为准：

1. `overview` Overview — `src/pages/OverviewPage.tsx`
2. `ai` AI Providers（i18n `ai.title`）— `src/pages/AIPage.tsx`
3. `federation` Federation（i18n `federation.title`）— `src/pages/FederationPage.tsx`
4. `transport` Transport — `src/pages/TransportPage.tsx`
5. `relay-attachments` Relays（Relay Attachments）— `src/pages/RelayAttachmentsPage.tsx`
6. `actors` Actors — `src/pages/ActorsPage.tsx`
7. `sessions` Sessions — `src/pages/SessionsPage.tsx`
8. `nodes` Nodes — `src/pages/NodesPage.tsx`
9. `subservers` Services（SubServers）— `src/pages/SubServersPage.tsx`
10. `storage` Storage — `src/pages/StoragePage.tsx`
11. `oss` OSS — `src/pages/OSSPage.tsx`，含 `src/pages/oss/` 下 Buckets/Objects/Audit/Usage 四个 Tab 与 `shared.tsx`
12. `security` Security — `src/pages/SecurityPage.tsx`
13. `access-gates` Access Gates — `src/pages/AccessGatesPage.tsx`
14. `system` System — `src/pages/SystemPage.tsx`
15. `logs` Logs — `src/pages/LogsPage.tsx`

另有独立登录页 `src/pages/LoginPage.tsx`，由 `src/App.tsx` 在未认证时直接渲染，不经过 `PageRouter`。

### API 层

任务书称“17 个 api 模块”，但在 pinned commit 上 `src/api/` 实际为 **15 个非测试模块 + 4 个同目录测试文件（共 19 个文件）**，未发现第 17 个模块；本说明与 manifest 按文件系统观测如实记录，差异留待主 Agent/用户核对。

15 个模块：`client.ts`（axios 实例，`baseURL=/dashboard/api`，`controlPlanePost` 与 token/epoch 管理）、`auth.ts`（`/auth/login|logout|me|change-password`）、`accessGates.ts`（`/access-gates/*`）、`actors.ts`（`/actors/*`）、`admins.ts`（`/admins/*`）、`ai.ts`（POST `/ai/provider|model|cli|credential|policy|access|install/*`）、`federation.ts`（POST `/federation/list|stations|create|join|leave|delete`）、`nodes.ts`（`/nodes`）、`oss.ts`（`/oss/workers|buckets|objects|audit|usage` 与 federation key/peer 管理）、`overview.ts`（`/overview/*`）、`providerPlugins.ts`（`/ai/provider-plugin/*`，含安装上传）、`relayAttachments.ts`（`/relay/attachments/*`）、`storage.ts`（`/storage/info`）、`system.ts`（`/system/*`、`/audit-logs`、`/sessions/active`、`/dashboard-sessions`）、`friendChatDebug.ts`（`/chat/friend/stats`）。完整端点前缀与导出符号见 manifest 的 `apiModules`。

### 状态 / Store

Zustand 三个 store：`src/store/auth.ts`（`useAuthStore`，管理员/令牌/登录态）、`src/store/dashboard.ts`（`useDashboardStore`）、`src/store/ai.ts`（`useAIStore`）。

### 测试文件（9 个，Vitest + Testing Library 风格）

- `src/api/aiError.test.ts`
- `src/api/auth.session.test.ts`
- `src/api/native-account-input.test.ts`
- `src/api/providerPlugins.test.ts`
- `src/components/ProviderPluginEnrollment.test.tsx`
- `src/components/ProviderPluginManager.contract.test.tsx`
- `src/components/ProviderPluginManager.lifecycle.test.tsx`
- `src/hooks/useControlPlaneAction.test.tsx`
- `src/store/ai.install.test.ts`

### 构建/开发命令（源包 scripts 原样保留）

- `pnpm dev` → `vite`：端口 3211 且 `strictPort`，开发代理 `/dashboard/api` → `http://127.0.0.1:18080`
- `pnpm build` → `vite build`：`base: '/dashboard/'`，产物输出 `dist/`
- `pnpm check` → `tsc --noEmit -p tsconfig.json`
- `pnpm test` → `vitest run src`
- 另有 `pnpm preview`

目标 `package.json` 已改名 `@peers-plugins/dashboard-web`、保持 `"private": true`，加入 `//migration` 与 `migration` 元数据；**不发布**。

## 仍需决策/补足的阻断点

1. **跨仓 workspace 依赖尚未产品化解决**：`@peers-touch/ui`（`workspace:*`）与 `@peers-touch/ui-composite`（`workspace:^`，实际使用子路径 `@peers-touch/ui-composite/ai-provider-settings`）仍是 peers-social 的 pnpm workspace 包。本次用本地符号链接完成构建验证；正式插件仓需要三选一：发布带版本号的 registry 包并改为 semver、在 peers-plugins 建立可复现的 `link:`/`file:` 工作区、或把所需源码/vendor 产物纳入插件仓。
2. **i18n 已临时 vendor**：中英文 `dashboard.json` 已复制到 `web/src/locales/`；后续若 Dashboard 与 Station 主仓继续共享词条，需要建立单一来源和同步机制，避免双源漂移。
3. **仓外 Vite 门禁已移除**：迁移版 `vite.config.ts` 不再加载 peers-social 的 `uiSurfaceAuthorityPlugin`。插件仓需要自己的 UI/依赖/完整性门禁，不能把源仓开发门禁误当成插件发布门禁。
4. **Go 后端与 go:embed 仍在 peers-social 权威构建**：后端源码快照已导入 [`../service/`](../service/README.md)，但运行时仍由 `apps/station/app/subserver/dashboard` 编译，`embed.go` 仍嵌入源仓 `web/dist`。下一阶段需要建立 Go module/替换策略、Stationadapter 挂载和插件资产服务，不能直接删除源仓活跃路径。
5. **与现有 Lynx applet 前端的产品边界未决**：`applets/peers.dashboard/frontend/` 是 D15 网关驱动的 Lynx 特权管理轻量面（Overview/Plugins，含安装/吊销/卸载），本目录是完整 React Web Dashboard 源码树。建议短期并存：Lynx 面用于 Desktop/Mobile 插件容器验收，React Web 面继续作为 Station 托管的完整管理台；是否用 WebView/`web-spa` 纳入 Desktop 插件容器需用户/架构决策。
6. **favicon 缺失**：`index.html` 引用 `/dashboard/favicon.svg`，但源 web 目录无 `public/`；当前由 Go 嵌入/服务层兜底（其注册的是 `favicon.ico` 路由），插件独立托管时需补齐静态资源或调整引用。
7. **组件测试工具链未迁入**：源仓根 workspace 提供 `jsdom`、Testing Library 等测试环境；迁移目录当前只保留源码声明，完整 `pnpm test` 需补 devDependencies 与 Vitest environment 配置。

## 推荐分阶段

- **阶段 1（已完成）**：导入完整 React Web 源码与工程配置、改包名、产出本说明与机器清单。
- **阶段 2（已完成本地适配）**：vendor 中英文 `dashboard.json` 并修正 `i18n.ts`；移除仓外 `uiSurfaceAuthorityPlugin`；本地化 Vite alias 与 API 代理目标。favicon 仍待插件托管方案补齐。
- **阶段 3（部分完成）**：已用本地 workspace 符号链接跑通 `tsc --noEmit`、Vite build、17 个纯 Node 测试和真实 Station 登录冒烟；尚未产品化 `@peers-touch/ui` / `@peers-touch/ui-composite` 依赖解析，也未补齐 jsdom/Testing Library 组件测试环境。
- **阶段 4（待决策）**：明确 `web/dist` 的产出与发布方式、与 `applets/peers.dashboard/frontend` Lynx bundle 的边界、与 `plugin.json`/`applet.manifest.json` 的集成；需要用户/架构确认是否新增 `web-spa`/WebView 宿主能力。
- **阶段 5（源码快照已导入，运行时未切换）**：后端 Go 源码、99 条 API 注册、90 个测试函数和迁移清单已进入 [`../service/`](../service/README.md)；下一步要建独立 Go module/替换策略、拆分 DDD 层与 `stationadapter`，并设计替代 peers-social `go:embed` 的插件资产服务。
- **阶段 6（待做）**：接入 peers-plugins CI/构建门禁、schema/integrity/conformance、组件测试与可视化验收；在明确授权前保持 `private: true`，不发布。
