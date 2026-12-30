# 部署物说明（pear-tracker 镜像 + coturn TURN/STUN）

本目录与仓根 `Dockerfile.tracker` 提供 timelapse P2P 链的两件部署物：私有 WebTorrent tracker 镜像与 coturn 静态配置。**compose 定义归属仓 B**（`D:\AI\ai_wf\flow-builder\docker-compose.yml`，`profiles: ["pear"]`，A-F22）——本仓不出 compose，下文 compose 片段是仓 B 落笔时须逐字采用的形态。

## 1. 文件清单

| 文件 | 用途 |
|---|---|
| `Dockerfile.tracker`（仓根） | 私有 tracker 镜像（`node:20-bookworm-slim` + `npm ci --omit=dev` + CMD `server/pear-tracker.js`） |
| `deploy/turnrect.conf` | coturn 静态配置（仅五项静态项） |
| `deploy/README.md` | 本文件：部署序 / SG 三端口清单 / caddy 反代路由 / 呈裁话术 |

## 2. 镜像与构建

### 2.1 pear-tracker（本仓）

- 基础镜像 `node:20-bookworm-slim`（钉版）；运行时依赖 `bittorrent-tracker@9.19.0`、`ws@7.5.16` 均在 `dependencies`，`npm ci --omit=dev` 保留。
- 运行必填 env `PEAR_SHARED_SECRET`（空则 fail-closed 退出 1）；可选 `PEAR_TRACKER_PORT`（默认 18095）。

构建与推送（T-B7 ①）：

```bash
npm run build
docker build -f Dockerfile.tracker -t <registry>/pear-tracker:v0.1.0 .
docker push <registry>/pear-tracker:v0.1.0
# 镜像内容烟测（T-B7）：
docker run --rm <registry>/pear-tracker:v0.1.0 node -e "require('ws');require('bittorrent-tracker');console.log('ok')"
# 期望输出：ok
```

- `<registry>` 地址 = ECS `.env` 的 `FB_IMAGE` 域名段同源（T-B7 ①）。
- 仓 B compose 侧 `pear-tracker` 服务：`image: ${PEAR_TRACKER_IMAGE:-pear-tracker:v0.1.0}`、`environment` 插值 `PEAR_SHARED_SECRET=${PEAR_SHARED_SECRET:-}` 与 `PEAR_TRACKER_PORT=18095`、`ports: ["127.0.0.1:18095:18095"]`（仅回环发布给宿主 caddy，不新增公网端口）。

### 2.2 pear-turn（coturn）

- 镜像钉 `coturn/coturn:4.6.2`（Docker Hub tag 已核存在，2026-12-30）。
- conf 只放静态项：`realm=pear.farm.local`、`listening-port=3478`、`min-port=49160`、`max-port=49200`、`no-tcp-relay`。**secret 与外部地址不写进 conf**——coturn 不做 conf 内 env 展开，写 `${VAR}` 会成字面量（R2-B05）。
- 改由 compose `command` 注入（compose 层插值）：

```yaml
volumes: ["./deploy/turnrect.conf:/etc/turnserver.conf:ro"]
command: ["turnserver","-c","/etc/turnserver.conf","--use-auth-secret","--static-auth-secret=${PEAR_SHARED_SECRET}","--external-ip=${PEAR_TURN_EXTERNAL_IP}"]
```

等价命令行（逐字）：

    turnserver -c /etc/turnserver.conf --use-auth-secret --static-auth-secret=${PEAR_SHARED_SECRET} --external-ip=${PEAR_TURN_EXTERNAL_IP}

- 两键 env（仓 B `.env`）：`PEAR_SHARED_SECRET`（与主容器 / tracker 共用）、`PEAR_TURN_EXTERNAL_IP`（ECS 公网 IP）。
- 端口发布（compose `ports`）：`3478/tcp`、`3478/udp`、`49160-49200/udp`（与 §5 安全组清单同集）。
- conf 从仓 A 拷入仓 B `deploy/turnrect.conf`（R2-B06），compose 以 `./deploy/turnrect.conf` 只读挂载。

## 3. 部署序（T-B7）

1. 仓 A：`npm run build` → `docker build -f Dockerfile.tracker -t <registry>/pear-tracker:v0.1.0 .` → push。
2. 仓 B：构建/推送 `timelapse-worker:v0.1.0` 与主镜像（`FB_IMAGE` 同 tag），更新 ECS `.env`（`PEAR_SHARED_SECRET`/`PEAR_TURN_EXTERNAL_IP`/`PEAR_CADDY_HOST`/`PEAR_TRACKER_IMAGE`/`TIMELAPSE_WORKER_IMAGE`/`TIMELAPSE_SUBSCRIBED_TENANTS`）。
3. 物料落位：`ssh 101.200.72.35 "mkdir -p /opt/flow-builder/deploy"` → `scp deploy/turnrect.conf 101.200.72.35:/opt/flow-builder/deploy/`（conf 落 `deploy/` 子目录，scp 多源直落根会错位）→ `scp docker-compose.yml 101.200.72.35:/opt/flow-builder/`。
4. ECS：`docker compose --profile pear pull` → `docker compose --profile pear up -d`（pull 必须带 `--profile pear`，否则不处理 pear 服务）。
5. caddy 加 `/pear-tracker` 反代路由（§4）→ 呈裁（§6）后操作。
6. SG 加三端口规则（§5）→ 呈裁（§6）后操作。

## 4. caddy `/pear-tracker` 反代路由

公网入口 = 宿主侧独立容器 `emolight-caddy`（host network）；tracker WS 路径 `/pear-tracker*` 反代到 `http://127.0.0.1:18095`——**绕 oauth2-proxy、透传 query 的 `ticket` 参数**（tracker 在 WS 连接层自行验票，C10）。

```caddyfile
# /pear-tracker* 反代：不经过 oauth2-proxy；query 原样透传
reverse_proxy /pear-tracker* http://127.0.0.1:18095
```

- 客户端连接形态：`wss://<PEAR_CADDY_HOST>:8443/pear-tracker?ticket=<C2 ticket>`。
- caddy 配置路径先实读回填：`ssh 101.200.72.35 "docker inspect emolight-caddy --format '{{range .Mounts}}{{.Source}}{{println}}{{end}}'"`（G16）。

## 5. 安全组三端口清单（入方向，ECS 控制台）

| 方向 | 协议/端口 | 来源 | 用途 |
|---|---|---|---|
| 入 | `3478/tcp` | 0.0.0.0/0 | STUN/TCP binding（TURN 中继仅 UDP，`no-tcp-relay`） |
| 入 | `3478/udp` | 0.0.0.0/0 | STUN/TURN（UDP） |
| 入 | `49160-49200/udp` | 0.0.0.0/0 | TURN relay 端口段（`min-port=49160`、`max-port=49200`） |

- 三端口清单（逐字）：`3478/tcp`、`3478/udp`、`49160-49200/udp`。
- tracker 走 caddy 8443 反代路径，**不新增公网端口**；`18095` 仅 `127.0.0.1` 回环发布。
- v1 即配 `no-tcp-relay`（R2-B14）：客户端只发 `turn:...:3478?transport=udp`；触发器=客户端需 TCP TURN 再开，届时另行呈裁。
- SG 规则保存后传播需数分钟（aliyun_layout）：刚加规则 timeout ≠ 失败，ECS 上 `tcpdump -i eth0 -n port 3478` 看 SYN 是否进来定界。

## 6. 呈裁话术（不可逆停止点，AskUserQuestion）

按 plan §1 GC11，以下两项操作前必呈裁（AskUserQuestion；无应答按 2026-10-08 不停工裁定自主推进并留痕）：

1. **ECS 安全组加规则**（控制台/OpenAPI，仅三端口）：
   > 「将在 flow-builder ECS 安全组入方向新增 3 条规则：`3478/tcp`、`3478/udp`、`49160-49200/udp`（来源 0.0.0.0/0，coturn STUN/TURN）。是否批准？」
2. **caddy 配置增 `/pear-tracker` 反代路由**（ECS 宿主 emolight-caddy 容器运维物）：
   > 「将在 emolight-caddy 配置新增 `/pear-tracker*` → `reverse_proxy http://127.0.0.1:18095`（绕 oauth2-proxy，透传 ticket query），改后 reload caddy。是否批准？」

备选：暂缓 → 仅完成软件部署，P2P/TURN 外网链路待批准后验收。

## 7. 验证

- 静态核验（T-A6）：内容锚 grep 见任务报告。
- 以下两条 docker smoke 因本地 Docker Desktop 禁用（2026-12-11 用户裁定）且 ECS 不可达，deferred 至 T-B7 执行：
  - `docker build -f Dockerfile.tracker -t <registry>/pear-tracker:v0.1.0 .`
  - `docker run --rm <registry>/pear-tracker:v0.1.0 node -e "require('ws');require('bittorrent-tracker');console.log('ok')"`，期望输出 `ok`
