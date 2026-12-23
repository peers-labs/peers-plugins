# peers.dashboard service — Station-bundled Dashboard 后端源码快照

本目录是 Station Dashboard Go 后端在搬迁第二阶段的**源码归属快照**，不是可独立构建的服务。机器可读的搬迁清单见同目录 [`backend-migration-manifest.json`](./backend-migration-manifest.json)（schema `peers.dashboard.backend-migration/v1`）。

## 来源与目标

- 来源仓库（只读）：`/Users/bytedance/Documents/Projects/peers-touch/peers-social`
- 来源提交：`e7c6cb1fcfa3acf3294badc2f856ed26cba0ba4d`（`fix(desktop): unify applets under extensions and restore rail entry switch`，复制时源仓 HEAD 即此提交）
- 来源目录：`/Users/bytedance/Documents/Projects/peers-touch/peers-social/apps/station/app/subserver/dashboard`
- 目标目录：`./station-bundled/dashboard/`（绝对路径 `/Users/bytedance/Documents/Projects/peers-touch/peers-plugins/applets/peers.dashboard/service/station-bundled/dashboard`）
- 配置样例：`station-bundled/sub_dashboard.yml.example`，复制自 `/Users/bytedance/Documents/Projects/peers-touch/peers-social/apps/station/app/conf/sub_dashboard.yml`

## 复制内容与规模

原样保留相对目录、package 名（`dashboard` / `application` / `domain` / `infrastructure`）与全部 import 路径，**未做批量改包名或 import 改写**。复制后 `diff -rq`（排除 `web/`、`dist/`、`node_modules/`、`.DS_Store`）与源目录完全一致。

| 区域 | Go 文件数 | Go 行数 | 测试文件 | 测试函数 |
| --- | ---: | ---: | ---: | ---: |
| 根包（handler/subserver/config/embed/middleware 等） | 17 | 4642 | 7 | 17 |
| `application/` | 9 | 2736 | 2 | 45 |
| `domain/` | 6 | 934 | 1 | 2 |
| `infrastructure/` | 10 | 3481 | 3 | 26 |
| **合计** | **42** | **11793** | **13** | **90** |

排除项：`web/`（搬迁第一阶段曾单独迁入 `applets/peers.dashboard/web` 作为 React/antd 迁移副本；该目录后续已整体删除，ReactLynx `frontend/` 是唯一 Dashboard 形态）、任何 `dist/`、`node_modules/`、`.DS_Store` 与临时文件。源目录 `web/dist` 内是已构建的前端产物（含 KaTeX 字体与带 hash 的 JS/CSS），不属于后端源码。

## 当前权威构建与挂载位置（仍在 peers-social）

- Go module 根：`/Users/bytedance/Documents/Projects/peers-touch/peers-social/apps/station/app/go.mod`
- module 名：`github.com/peers-labs/peers-touch/station/app`（`go 1.26.0`）
- Station 主程序：`/Users/bytedance/Documents/Projects/peers-touch/peers-social/apps/station/app/main.go`
  - 第 168 行 `server.WithSubServer("dashboard", dashboard.NewDashboardSubServer)`
  - 第 169–172 行配套 `clusterreadiness.SharedPostgres("dashboard")` 就绪探针
- SubServer 生命周期实现：`/Users/bytedance/Documents/Projects/peers-touch/peers-social/apps/station/app/subserver/dashboard/subserver.go`（`Init` 建表与 DDD 装配、`Start` 发现兄弟 SubServer 端口、`Handlers` 汇总 99 条 API 注册与 4 条静态资源注册）。注意：`apps/station/app/` 根目录下**不存在** `subserver.go`，挂载入口只有 `main.go`。
- `go:embed` 仍在 peers-social：`embed.go` 第 23–24 行 `//go:embed web/dist` + `var webDistFS embed.FS`，由 `staticFileHandlers()` 注册 `/dashboard/assets/*filepath`、`/dashboard/favicon.ico`、`/dashboard/*filepath`、`/dashboard` 四条静态路由。本快照按要求排除了 `web/`，因此快照内的 `embed.go` 在 peers-plugins 中没有可 embed 的 `web/dist` 目录，**不能在本仓独立编译**；这是源码归属快照的预期状态，不代表源 module 构建失败。

## 基线验证（在源仓执行，未修改任何源文件）

命令：

```sh
cd /Users/bytedance/Documents/Projects/peers-touch/peers-social/apps/station/app && go test ./subserver/dashboard/...
```

真实结果（退出码 `0`，4 个包全部 ok，0 失败）：

```text
ok  github.com/peers-labs/peers-touch/station/app/subserver/dashboard       3.592s
ok  github.com/peers-labs/peers-touch/station/app/subserver/dashboard/application 5.490s
ok  github.com/peers-labs/peers-touch/station/app/subserver/dashboard/domain      1.970s
ok  github.com/peers-labs/peers-touch/station/app/subserver/dashboard/infrastructure 1.692s
```

`peers-plugins` 仓当前不是 Go module（无 `go.mod`），且快照缺少 `web/dist`，故**不在此声称独立 `go build`/`go test` 通过**；在拆分落地前，peers-social 的 Station Go module 是唯一权威编译、测试与挂载环境。

## 后端拆分建议（后续切片）

按 official-applet-architecture-contract，建议把当前「根包 + 三层」结构继续拆为：

1. **domain**：`domain/` 纯模型（`DashboardAdmin`/`DashboardSession`/`DashboardAuditLog`、auth、dto、errors、oss 值对象），无框架依赖。
2. **application**：`application/` 的 auth/overview/actor/chat_debug/storage/nodes/oss 服务与跨层端口接口（如 `FileServiceProvider`）。
3. **infrastructure**：`infrastructure/` 的 GORM 仓储、`MigrateDashboardPTIDColumn` 幂等迁移，以及 `store`/`registry`/OSS 等技术适配。
4. **transport**：根包的 `handler*.go`、`handler_middleware.go`、路由常量块（49 个 `route*` 常量）、99 条 API 注册与请求/响应编解码；静态资源服务与 `go:embed` 资产来源在此层重新定义。
5. **stationadapter**：承接当前 `subserver.go` 的 `server.Subserver` 生命周期，把对 `agentservice.ProviderManagementPort`、`providerplugin.ControlPort`、`agentservice.StationAgentHookManagement`、`federationdomain.ManagementPort`、`native/federation`、`native/relay`、`frame/touch/accessgate`、`registry`、`store`、`core/auth` 的直接依赖收敛为构造注入的适配器。Station 主程序 `main.go` 最终只保留 `WithSubServer("dashboard", stationadapter.New...)` 与就绪探针。
6. **standalone**：独立 module/`go.mod`、配置加载（对应 `sub_dashboard.yml.example` 的 `peers.dashboard` 配置段）、DB 初始化与最小 `main`，使 Dashboard 可脱离 Station 主程序构建运行；在此之前需要先解决前端产物与 `go:embed` 的归属（构建期拷贝或独立 embed 资产包）。

迁移期间保持 package 名与 import 路径不变；每完成一个切片，同步更新 `backend-migration-manifest.json` 的 `sourceCommit`、`status` 与 `verification`。
