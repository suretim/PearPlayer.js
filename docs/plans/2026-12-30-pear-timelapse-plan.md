# pear-timelapse plan v2（PearPlayer 复活 + 株级生长视频全链）— 2026-12-30

- 定级：L（caliber 2026-12-30）；引擎路径：coding-forge（代码主导 + 双仓 git）
- **v2 = 冻结 v1 经 ritual 轮 1：自审 7 修（R1-F1..F7）+ 声部 A 32 发现（R1-A01..A32，11 P1 全修，F22 Taste 按推荐采纳）**；审计见 `.caliber/review-logs/2026-12-30-pear-timelapse-plan.md`
- 双仓：仓 A = `D:\fw\PearPlayer`（fork 改造 + tracker 服务/部署物，分支 `pear-farm`）；仓 B = `D:\AI\ai_wf\flow-builder`（worker 合成 + MP4 服务 + UI + 部署面，分支 `pear-timelapse`）
- 台账：`D:\fw\PearPlayer\.caliber\exec\2026-12-30-pear-timelapse-plan\progress.md`
- 用户裁定（2026-12-30，AskUserQuestion 有答）：按株一条 / 维持订阅墙 / 全量 P2P 含自建 TURN。**代理裁定 ×3（无应答，不停工裁定 2026-10-08，收官须显著标注供追认）**：主案全量 P2P 版 / 回看窗口=保留窗内 / 降级清除=异步。**Taste 代理裁定（声部 A F22，采纳 A 推荐）**：tracker/TURN 部署归属仓 B compose（单一定义防端口冲突）；仓 A 只出 Dockerfile.tracker + coturn conf。

## 0. 对齐快照节（五段）

**目标重推**：订阅租户在植物详情页把该株相机照片序列（FIFO 保留窗内 ≤1000 帧）合成 30s@24fps H.264 MP4，经**改造后的 PearPlayer fork**（剥净 Pear 云外联）在卡内播放；P2P 层 = 私有 tracker（**票据绑定 tenant+infohash，不做 swarm 分桶**——R2-B03 回填修正）+ 自建 coturn（HMAC-SHA1 REST 凭证）+ coturn 自带 STUN，P2P 率可见；免费/异常租户 `url=null`，零任务零产物。

**道层条款**：
- 价值排序：租户隔离 > P2P 真实可用 > 播放体验 > 成本可控 > 实现优雅。
- 不可妥协项：①跨租户视频零泄漏（含 tracker 暴露面）②免费租户零合成零存储 ③PearPlayer 是播放器本体（禁换 hls.js 等代餐）④A15 三字段契约零扩展 ⑤千台原则组件最少。
- 失败的形状（降序）：跨租户泄漏 > ECS 磁盘/带宽被打爆 > 播放不可用 > P2P 没跑起来但 HTTP 能播（**可接受，非失败**）。

**开放决策点+方案选定记录**：见对齐 v1 快照（收敛 7 / 分歧裁定 2 / 借鉴 3）；v2 增三项设计钉死——①torrent 元数据必须服务端供给（worker 产 `.torrent`，裸 magnet 无 metadata 源 P2P 死，声部 A F3 实证 `lib/lib/torrent.js:375`）②PearPlayer `_start` 恢复仓内注释直接路径（`_getNodes` 返 `[]` truthy 会炸 dispatcher、返 null 走 `_fallBack` 原生 video 则 P2P 死，F1 实证 `index.js:93-100`）③部署归属仓 B compose（F22）。

**挂起项（带触发器）**：
- 挑战者 HTTP-only v1 案 [2026-12-30 挂起]——触发：TURN 中继占比 >50%（口径=coturn 日志 relay 会话计数，F26）或 P2P 净收益实测为负。
- TURN→STUN-only [2026-12-30 挂起]——触发：同上。
- 完整生长周期抽样归档 [2026-12-30 挂起]——触发：客户投诉「只能看近期」。
- 两阶段强一致降级 [2026-12-30 挂起]——触发：合规/审计要求物理清零确认。
- server seeder [2026-12-30 挂起]——触发：双浏览器实测（有 `.torrent` 元数据源前提下）「HTTP 填充后第二 peer 拉 P2P 分片」不成立。
- 浏览器端合成 [2026-12-30 否决]——最多温和复活一次。
- entitlements interim allowlist → control_plane 端点切换 [2026-12-30 挂起]——触发：control_plane 内部能力端点上线。
- 三服务 CD 集成（cd.yml `svc_list` 现硬编码 `flow-builder fb-beacon`，实测 2026-12-30）[2026-12-30 挂起]——触发：三服务稳定运行一轮后立项。

**前提清单**：①素材=保留窗内帧，不保证完整周期 ②并发 1-5 人/农场、同视频 1-2 人 ③**有 `.torrent` 元数据源**前提下「HTTP 填充后第二浏览器可拉 P2P 分片」成立（双真浏览器实测）④媒体/config 全走网关认证链（`AUTH_MODE=local` 直信 `X-Forwarded-User` 不作公网隔离依据；新 blueprint 必须进 `_PANEL_BPS` 面板门集合——声部 A F17 实证 `auth_middleware.py:55`）⑤capture 帧名 `capture_(\d{8}_\d{6})_([0-9a-f]{12})(?:_(\d+))?\.png` 稳定且 **hex 一律小写**（`upload_blueprint._normalize_mac` 先例 + 2026-10-11 C3 正则 `[0-9a-f]` 为证；R2-B13：生产者若写大写则 T-B3 正则零命中整链零产出）⑥`mac_for_plant` 返回注册键形态**带冒号**（`data/device_plants.json` 实态 + 2026-12-29 learning「registry key 带冒号」），入队前必须归一 12-hex（声部 A F13）⑦**pid 全局唯一且不可跨租户猜测**（B3 转核查留痕：plant_registry 单注册表，跨租户探测由可见性门 404 兜底——若未来 pid 形态变化需重审此前提）⑧**两容器同宿主部署**（共享内核时钟=created_ts/gen/done_ts 与冷却比较同源；跨宿主拆分须先立时钟同步案——B3-05 前提）。

## 1. Global Constraints

1. **读契约零扩展**：`plant_detail()` 返回体三字段 `{duration_s, url, subscription}` 不增不改名；`duration_s` 恒 30。**签名钉死**：`plant_detail(pid, tenant="")`（新增 `tenant` 形参带默认值放末尾；调用点=observe.py 路由段）。
2. **UI 现实锚定**：A15 前端 SPA 已于 2026-10-21 隉 b066aa43 整目录删除（仓内 `web/` 仅剩未跟踪 dist/node_modules 残留，**不碰**）；现行植物页 = `templates/plant.html`（旧 Plant Dashboard，全仓 templates 零 timelapse 卡——实测 2026-12-30）。timelapse 卡为**新造**，接入 plant.html，**四态**（R3-A03/B3-03）：①免费 upsell（`subscription:false`）②生成中（轮询 config，**终止条件=`generating:false` 或 `url` 非空即停**）③回看播放（`url` 非空）④**unavailable（订阅 true + generating:false + url=null，即 failed/queue_full——显示 unavailable 文案并停止轮询**）；无「既有 upsell 文案」可复用。
3. **主镜像不含 ffmpeg**：ffmpeg 只进 worker 镜像层；测试期在**运行时层**临时安装（`docker exec -u 0`，容器重建即消失需重装，R9）。
4. **配额铁律**：视频产物独立于 capture 4GiB 帽；配额满=停止新合成+显式失败记录，**永不删原始 capture**。
5. **租户门五路 + 注册门两处**：MP4 GET/HEAD（订阅 False→404）、config（可见免费株 200 `subscription:false`；不可见→404）、tracker 票据、TURN 凭证；**新 blueprint 必须同时注册进 `server.py` 的 bp 元组与 `auth_middleware._PANEL_BPS`**（漏后者 = local 模式无 panel_guard 裸奔——F17）。可见性失败一律 404 不给 403。
6. **fork 语义 = farm 私有版**：Pear 云/公共 tracker/signal 硬编码**直接删除**；`useDataChannel` 路径整体移除；`_getNodes` 改 no-op；`_start` 恢复注释直接路径（F1）。
7. **i18n 全链**：`ui_t()` 的**键就是英文源串**（`server_app/services/i18n.py` translate(src)，zh-CN 字典以英文串为键——F30 实证）；四条文案用真实英文句子作键，中文只进 `server_app/i18n/zh-CN/*.json` 简体；门禁 `python tools/i18n_lint.py --all`，改模板内联 JS 后宿主 `--node`。
8. **env 纪律**：策略值进 tracked `.env.example`、`.env.docker`、`.env.docker.example` 三件套；secret（`PEAR_SHARED_SECRET`）只进 gitignored `.env`；compose 服务 environment 必须显式插值 `- PEAR_SHARED_SECRET=${PEAR_SHARED_SECRET:-}`（漏插值 = 容器内空值——F24）。
9. **测试车道（ECS 真实部署形态）**：`scp` 改动文件到 ECS（101.200.72.35）→ `ssh 101.200.72.35 "docker cp <file> fb-flow-builder:/app/<同构路径>"`（**容器真实路径 = `/app`**，`WORKDIR /app`+`PYTHONPATH=/app`——`/src` 是已退役本地 override 车道，禁用——F9 实测 Dockerfile:33/35）→ `docker exec -w /app fb-flow-builder python -m pytest <files> -q`。涉及 root 操作（apt 装 ffmpeg）加 `-u 0`。**pytest 输出含 `skipped` 一律视为失败**（F10）。
10. **验证命令禁 `--timeout`、禁 pipe 截断**；期望输出具体到个位数/逐字；env 类旋钮**调用时惰性读**（import 期读 = monkeypatch 假绿，2026-10-11 plan T1 先例）。
11. **不可逆停止点**：ECS 安全组加规则（仅 `3478/tcp`、`3478/udp`、`49160-49200/udp`——tracker 走 caddy 8443 反代路径，**不新增公网端口**）操作前必呈裁（AskUserQuestion，无应答按不停工裁定自主推进并留痕）；caddy 配置增 `/pear-tracker` 反代路由属 ECS 宿主运维物操作，同呈裁。

## 2. Review Focus（≤5）

1. **entitlements 失败方向反转**（任何异常路径 True = 免费租户被合成）→ T-B1：`has_timelapse` 对超时/非 200/空 env 全 False。
2. **跨租户泄漏**（HEAD 绕门 / bp 不进 `_PANEL_BPS` 裸奔 / tracker 无票入群）→ T-B4 测试 + T-A5 测试。
3. **磁盘打满**（配额失效 / 断电 temp 孤儿）→ T-B3 启动清理 + RF3 验收 `docker compose exec timelapse-worker sh -c 'find "$TIMELAPSE_ROOT" \( -name "*.tmp*" -o -name ".tmp-*" \) | wc -l'` 输出 `0`（**容器内执行**——`TIMELAPSE_ROOT` 只存在于容器 env，宿主 shell 无此变量，R2-B16）。
4. **播放外联回归** → T-A7 断言 0 请求至 `webrtc.win|openwebtorrent|btorrent.xyz|fastcast.nz`（对**新构建产物**测，旧 dist 已删——F16）。
5. **假绿三族**：skip 未论证即失败（GC9）；Jinja 模板缓存须 `docker restart fb-flow-builder` 后活体验收（T-B5）；测试期望计数与用例枚举一致（T-B4 逐字）。

## 3. 契约矩阵

| # | 契约 | 规格 |
|---|---|---|
| C1 | PearPlayer 构造 opts（仓 A 改造后） | `new PearPlayer(selector, opts)`；`opts.src`（既有）；`opts.magnetURI`（既有，`index.js:46` 实锚）；**新增 `opts.torrentMetaUrl:str`**——非空时播放器先 `fetch(url)` 取 `.torrent` ArrayBuffer 走 `client.add(buffer)`（优先于 magnetURI）；**新增 `opts.iceServers:Array<RTCIceServer>`**——构造点改 `new WebTorrent({rtcConfig:{iceServers: opts.iceServers}})`（vendored `lib/pear-torrent.js` 只认 `rtcConfig`，F14 实锚 `index.js:407` 现为无参）；`opts.trackers:Array<string>`（既有）；`useTorrent` 默认 true，但 `trackers` 空/非法 → 强制 false+console.warn；`useDataChannel` 参数与代码路径整体删除 |
| C2 | 票据与 TURN 凭证（共用 `PEAR_SHARED_SECRET`） | tracker ticket = `v1.<b64url(tenant)>.<b64url(infohash)>.<b64url(exp_ts)>.<b64url(hmac_sha256(secret, tenant+"\|"+infohash+"\|"+exp_ts))>`（**四段：票内携带 tenant+infohash**——验签所需三输入全在票内，R2-B01）。**编码钉死（A2-18）**：`b64url` = RFC4648 §5 URL-safe **无填充**（Python `urlsafe_b64encode(...).decode().rstrip("=")`；Node `buf.toString("base64url")` 天然无填充——两侧差 `=` 即跨语言验签全败）；HMAC 输入按 UTF-8 字节；**secret 非空闸（A2-19）**：签发/验签/TURN 凭证入口先查 `PEAR_SHARED_SECRET` 非空，空则签发侧 `p2p=null`+log.error、tracker 拒启 fail-closed、sign-ticket 报错退出。**双仓共用固定测试向量**（A2-18）：`secret="pear-test-secret"`, `tenant="tim"`, `infohash="0123456789abcdef0123456789abcdef01234567"`, `exp=1900000000`——两仓测试文件向量字面量逐字一致（T-B7 端到端字面追踪对拍）。TURN（coturn `use-auth-secret` REST 形态）：`username = f"{exp_ts}:{tenant}"`，`credential = base64(hmac_sha1(secret, username))`（**HMAC-SHA1+标准 base64 含填充**——A-F7/B-06 双源）；exp_ts=签发+3600s |
| C3 | 任务 JSONL 行 schema 与角色分区 | `$TIMELAPSE_ROOT/tasks.jsonl` 每行 `{"task_id","pid","mac12","tenant","created_ts","status","gen","infohash","reason","done_ts"}`；`task_id=f"{pid}-{created_ts}"`；`status ∈ {queued,running,done,failed}`；**`created_ts`/`done_ts` = UTC epoch 整数秒**（`done_ts` 可空；**mark_done 与 mark_failed 都写 done_ts=终态时刻**——R3-A02/B3-02：failed 冷却与 done 冷却共用该字段，schema 不另设 failed_ts）；`gen=g%Y%m%d%H%M%S`（UTC，**合成启动**时刻，B-12）；`infohash:str=""`、`reason:str=""`（**末两列带默认**，R2-B12：failed 行 reason 必填）；`mark_running/mark_done/mark_failed` = **复制原行全字段**改 `status` 与附加字段后追加新行（A2-09）。**角色分区=进程级**：主 svc 进程只 append queued；worker 进程 append running/done/failed 全部三类+启动时把遗留 running 重置回 queued（恢复例外，B-11；彩排 K1 措辞修正：主 svc 不写 failed 行——queue_full 不落簿、清扫只删文件+log）。**双写者纪律**：追加句柄 O_APPEND 且整行单次 `write`（≤4KB、行内无换行）；解析容错——坏行跳过+log.warning（B-21）。**跨进程可见性（A2-05）**：**文件是唯一真相**——`enqueue()/current()` 每次调用重读 tasks.jsonl（不做启动一次性加载后永驻内存；两容器分写靠重读收敛） |
| C4 | 单一根与配额 env | **单一根 `TIMELAPSE_ROOT`**（默认 `/app/data/timelapse`；测试 env 指 tmp_path；调用时惰性读，**读取写法=`os.environ.get(k) or 默认`**——空串回落默认，防 compose 插值空串击穿，R2-B15）：任务簿 `$TIMELAPSE_ROOT/tasks.jsonl`、MP4 `$TIMELAPSE_ROOT/<mac12>/<gen>.mp4`、`.torrent` `$TIMELAPSE_ROOT/<mac12>/<gen>.torrent`、临时文件 `$TIMELAPSE_ROOT/<mac12>/<gen>.tmp.mp4`（**`.mp4` 结尾——ffmpeg 按末段扩展名推断封装器，`.tmp` 结尾直接报 "Unable to find a suitable output format"，B-09**）+ 帧 workdir `$TIMELAPSE_ROOT/.tmp-<task_id>/`。env：`TIMELAPSE_MAX_FILE_BYTES`(20971520)、`TIMELAPSE_TENANT_MAX_BYTES`(209715200)、`TIMELAPSE_GLOBAL_MAX_BYTES`(4294967296)、`TIMELAPSE_QUEUE_MAX`(8)、`TIMELAPSE_REGEN_COOLDOWN_S`(86400)、`TIMELAPSE_MIN_FRAMES`(720)、`TIMELAPSE_WORKER_POLL_S`(10)——全部调用时读 |
| C5 | config 端点与订阅门分层 | `GET /plant_camera/timelapse/<pid>/config`：不可见→404；可见+`has_timelapse=False`→**200** `{"subscription":false,"generating":false,"url":null,"gen":null,"p2p":null}` **且不 enqueue**（R2-B02）；可见+订阅→`200 {"subscription":true,"generating":bool,"url":str\|null,"gen":str\|null,"p2p":null\|{"tracker_ws":str,"magnet":str,"torrent_url":str,"turn":{"urls":[str],"username":str,"credential":str}}}`。**三字段推导（A2-07）**：`url`=current done 产物路径否则 null；`generating = (url is null) and 该 pid 最新状态行 ∈ {queued,running}`；最新状态=failed → `generating:false`（前端走 unavailable 态）；queue_full → 同 failed 表达+log.warning |
| C6 | MP4/torrent URL 形态 | `/plant_camera/timelapse/<pid>/<gen>.mp4` 与 `/<gen>.torrent`——**`.mp4`/`.torrent` 结尾**（PearPlayer 从 path 推媒体名）；仅 GET/HEAD；HEAD 返准确 `Content-Length`；Range 必答 206+合法 `Content-Range`（实现=`send_file(path, conditional=True)`，werkzeug 自带 Range/HEAD）；**订阅 False→404 只压 MP4**（`.torrent` 同压——它也属订阅内容）；不可见/退订/gen 不存在→404 |
| C7 | ffmpeg 命令与产物验证 | `ffmpeg -y -framerate 24 -f image2 -i <frames_dir>/f%05d.png -c:v libx264 -pix_fmt yuv420p -vf scale=trunc(iw/2)*2:trunc(ih/2)*2 -movflags +faststart -an <out>.mp4`（**高度同样乘 2 偶数化——彩排缺陷甲：`trunc(ih/2)` 当 ih≡3 (mod 4) 结果为奇数，libx264+yuv420p 要求偶数维直接报错；fixture 640x480 全偶验不出，生产真帧一命中即炸**）；验证：`ffprobe` 时长 = `frames/24` ±0.1s（**由 `TIMELAPSE_MIN_FRAMES` 推导，禁硬编码 29.9~30.1**——F11）、大小 ≤ 帽、`data[4:8]==b"ftyp"` |
| C8 | worker 容器契约 | compose 服务 `timelapse-worker`，`profiles:["pear"]`，**`image: ${TIMELAPSE_WORKER_IMAGE:-<registry>/timelapse-worker:<tag>}`（A2-14：有 image 才能被 `compose pull`；build 仅本地留用）+ `build.dockerfile: Dockerfile.worker`**；挂载两卷：`./data:/app/data`（单一根 C4）**+ `flow_data:/data/stage`（A2-04：capture 帧在 named volume `flow_data`，`.env.docker:46` `STAGE_LOCALDATA_DIR=/data/stage`——漏挂则全部 insufficient_frames）**；env：`STAGE_LOCALDATA_DIR=/data/stage`、`PEAR_SHARED_SECRET`、全部 TIMELAPSE_*（带默认）（彩排 K2：**worker 已无 `PEAR_CADDY_HOST`**——R3-A11 后 announce 不经 worker）；循环：读 `TIMELAPSE_WORKER_POLL_S` → 取件（C4/T-B3 latest-status）→ 置 running → 合成 → done/failed；**启动序**：①清 `$TIMELAPSE_ROOT` 下全部 `*.tmp*` 与 `.tmp-*` 目录（断电孤儿，F25）②遗留 running→queued ③进循环；单并发 |
| C9 | A15 填充 | `plant_detail(pid, tenant="")`：`has_timelapse(tenant)` False → `{"duration_s":30,"url":null,"subscription":false}`（零查任务簿）；True → `timelapse_tasks.current(pid)` 有 done → **`{"duration_s":30,"url":f"/plant_camera/timelapse/{pid}/{gen}.mp4","subscription":true}`**（A2-21：True 分支显式 subscription:true）；无 done → `url=null`。**tenant 来源链**（执行者读 `server_app/auth_middleware.py` 核对 helper 真名后照写；A2 轮验尸留痕：`verify_signed_headers` 返回体无 tenant 键、靠 `TENANT_ID`/`current_user()` 兜底）：`(current_identity() or {}).get("tenant") or os.environ.get("TENANT_ID") or current_user() or ""`；`TIMELAPSE_SUBSCRIBED_TENANTS` 匹配的就是这个串 |
| C10 | tracker 服务契约 | 仓 A `server/pear-tracker.js`：Node+**`bittorrent-tracker@9.19.0`（A2-02：11.x 是 ESM-only `ERR_PACKAGE_PATH_NOT_EXPORTED`，9.19.0 是 CJS `module.exports.Server`；库暴露 WS server 的属性名是 `server.ws` 非 `websocketServer`——unpkg 双版实测）**；WS 监听 `0.0.0.0:18095`（compose 内 `127.0.0.1:18095:18095` 回环发布给宿主 caddy——A2-13）；公网入口=caddy（宿主侧独立容器 emolight-caddy，host network）`/pear-tracker*` 反代 `http://127.0.0.1:18095`（绕 oauth2-proxy、透传 query）；**验票挂点=WS 连接层**：`server.ws.on('connection', (socket, req) => {解析 req.url query 的 ticket → C2 验签+exp → 不符 socket.terminate()；通过 → socket.__pearInfohash=<票内 infohash>})`；**announce 绑定校验（A2-03）**：每条 announce 消息校验 `params.info_hash === socket.__pearInfohash`（hex 比较），不等 → `socket.terminate()`——连接级验票单独不构成 infohash 绑定，租户 B 可持自己合法票 announce 租户 A 的 infohash。**租户隔离主语义=票绑 (tenant,infohash)**：同 infohash 跨租户不可能持有效票；swarm 键分桶不可行（`this.torrents[infoHash]` 硬绑），不做分桶 |

## 4. 任务块

### 仓 A：`D:\fw\PearPlayer`（分支 `pear-farm`）

**T-A1 修 XHR 恒真 bug**
画像: 性质=修bug; 难度=机械; 领域词=[PearPlayer, XHR, Range 校验]
- 技能消费: [flash-model-code-discipline, verification-before-completion]（工序 4 预绑定；偏离须记 ledger Ruling）
- `lib/http-downloader.js` 锚 `if (this.status >= 200 || this.status < 300) {` → `if ((this.status >= 200 && this.status < 300) || this.status == 304) {`；grep `this.status >= 200` 全 lib/ 逐一核对（`index.js:130` 形态正确不动）。
- 验证：`grep -n "status >= 200 ||" lib/*.js` 输出 0 行。

**T-A2 `_start` 恢复直接路径 + 剥外联三处**
画像: 性质=修bug; 难度=集成; 领域词=[PearPlayer, 外联剥离, 隐私红线]
- 技能消费: [flash-model-code-discipline, verification-before-completion]（工序 4 预绑定；偏离须记 ledger Ruling）
- `_start` 重写：恢复仓内注释直接路径（`index.js:142-163` 区段注释原文）——对 `[{uri:self.src, type:'server'}]` 跑 nodeFilter（拿 HEAD fileLength）→ `_startPlaying(nodes)`；`_getNodes` 改 no-op **且 `_start` 不再调用它**（返 `[]` truthy 会炸 dispatcher、走 `_fallBack` 则 P2P 死——F1）；**no-op 必须回调式（R3-A04/B3-11）**：`index.js:430-443` 的 `d.on('needmorenodes', … self._getNodes(self.token, cb))` 仍以 `(token, cb)` 形态调用它——写成 `function (token, cb) { if (cb) cb(null); }`（cb(null) 使 vendored pear-torrent 置 `noMoreNodes=true`；写「return null」不调 cb 则事件反复触发）。
- 锚 `xhr.open("GET", 'https://api.webrtc.win:6601/v1/customer/nodes'` 整段删；锚 `new WebSocket('wss://signal.webrtc.win:7601/wss')` 整段删；grep `useDataChannel` 全删。
- 锚 `announce: self.trackers || [` 三行 → `announce: self.trackers || []`；opts 解析处（锚 `self.trackers = opts.trackers &&`）加：trackers **非法谓词（彩排 G1）= 非数组 / 数组长度 0 / 含非字符串元素** 任一 → `useTorrent=false` + console.warn。
- 验证：`grep -rn "webrtc.win\|openwebtorrent\|btorrent.xyz\|fastcast.nz" index.js lib/`（含注释行）输出 0 行——**含域名注释一并删**（F16 前置）。

**T-A3 torrent lane 接线（magnetURI/rtcConfig/torrentMetaUrl）**
画像: 性质=新增; 难度=集成; 领域词=[WebTorrent, rtcConfig, TURN]
- 技能消费: [flash-model-code-discipline]（工序 4 预绑定；偏离须记 ledger Ruling）
- 锚 `if (self.useTorrent && self.magnetURI)`（`index.js:406`）：分支扩为 `if (self.useTorrent && (self.magnetURI || self.torrentMetaUrl))`；构造点改 `new WebTorrent({rtcConfig:{iceServers: opts.iceServers||[]}})`；opts 解析加 `self.torrentMetaUrl = opts.torrentMetaUrl`；`torrentMetaUrl` 非空时：`fetch(url).then(r=>r.arrayBuffer()).then(buf=>client.add(Buffer.from(buf), {announce: self.trackers || [], store: d.store, bitfield: d.bitfield}, function(torrent){ d.addTorrent(torrent); })).catch(function(){ /* 回退结构（彩排 G2）：catch 内 if (self.magnetURI) 重走原 magnet 分支；无 magnetURI 则 console.warn 后不建 torrent（HTTP 源照常播） */ })`——**`d` 指代（彩排 G3）=该锚点行既有作用域内的内部下载器/dispatcher 对象，执行者读 `index.js:406` 上下文确认实名（如实名非 `d` 以实名为准并记台账）**。**A2-01（引用经闸口 F-2 修正）：裸 buffer 不带 opts/callback 时 pear 改版不建默认 store（真锚=`lib/lib/torrent.js:95-96` `this.store = opts.store //pear modified`）、`_verifyPieces`（`lib/lib/torrent.js:586`）调 `self.store.get` 直接 TypeError，且无 `d.addTorrent` 接入 dispatcher，P2P lane 全死**。
- Interfaces: Consumes C1 / Produces 支持 TURN+元数据的 torrent lane（T-A7 双浏览器实测消费）。
- 验证：`grep -n "rtcConfig" index.js` ≥1 行；测试页断言 peer-connect（T-A7）。

**T-A4 复现构建重建 dist + `_fallBack` 插桩 + 许可证**
画像: 性质=新增; 难度=集成; 领域词=[browserify, 复现构建, vendor]
- 技能消费: [flash-model-code-discipline, verification-before-completion]（工序 4 预绑定；偏离须记 ledger Ruling）
- `package.json` **已有** `build: browserify index.js -s PearPlayer > pear-player.js`（实测 2026-12-30）与 `uglify: … > ./dist/pear-player.min.js`；改造：build 改 `browserify index.js --standalone PearPlayer -o dist/pear-player.js`；`browserify` 加进 devDependencies（现缺——实测 False）；**先 `npm install`（仓内现无 node_modules，闸口 P3 附注）**再 build；**删除旧产物**仓根 `pear-player.js` 与 `dist/pear-player.min.js` 后由新 build 重建（F16：旧 min.js 含 2 处 webrtc.win，不删则外联 grep 假红）。
- `_fallBack` 函数体首行插 `window.__pearFallbackInvoked = (window.__pearFallbackInvoked||0)+1;`。
- 许可证：上游原仓 `https://github.com/PearInc/PearPlayer.js`（彩排 F3）查 LICENSE/README 声明；仍不明 → 全派生文件头部加 `Based on PearPlayer.js © Pear Limited and snowinszu` 注记 + 仓 A README 记**许可证三态矛盾原文（彩排 K3：README 写 MIT × package.json `license: "ISC"` × 仓库树无 LICENSE 文件——2026-12-30 实测）**，挂起项交用户。fixture `.torrent` 用 worker 同款 bencode 生成（彩排 F5：不引 create-torrent 包）。**核仓 A `.gitignore` 是否忽略 `dist/`**（B 转核查留痕：忽略则 `dist/pear-player.js` 不入库，T-B5 从本地构建产物拷贝并在台账记产物获取方式）。
- 验证：`npm run build` 产物存在；`node --check dist/pear-player.js` 语法校验过（A2-08：`node -e require(...)` 在 Node 24 必炸 `self is not defined`——bundle 内依赖顶层用 `self`，运行时验证归浏览器测试页）；`grep -c webrtc.win dist/pear-player.js` 输出 `0`。

**T-A5 私有 tracker 服务**
画像: 性质=新增; 难度=集成; 领域词=[bittorrent-tracker, 票据鉴权, ws 连接层]
- 技能消费: [test-driven-development(限 Node 断言脚本), flash-model-code-discipline, verification-before-completion]（工序 4 预绑定；偏离须记 ledger Ruling）
- 新建 `server/pear-tracker.js`：`npm i bittorrent-tracker@9.19.0`（**钉版**，A2-02）+ **`ws` 进 dependencies（非 devDependencies——彩排缺陷乙：Dockerfile.tracker `npm ci --omit=dev` 会剥掉 devDeps，pear-tracker.js 直接 `require('ws')` 则镜像运行时炸；版本=执行时 `npm ls ws` 读出传递依赖解析值钉入并记台账，彩排 G4）**；`new (require('bittorrent-tracker').Server)({udp:false,http:false,ws:true})` 监听 `0.0.0.0:18095`（env `PEAR_TRACKER_PORT` 默认 18095）；验票=C10 连接层挂钩（`server.ws.on('connection',...)`）+ announce 绑定校验（`params.info_hash === socket.__pearInfohash`）；**secret 非空闸**（A2-19）：启动时 `PEAR_SHARED_SECRET` 空 → 打印错误并 `process.exit(1)`（fail-closed）。**新增 `server/sign-ticket.js` CLI**（B-16）：`node server/sign-ticket.js <tenant> <infohash> [exp]`（**exp 可选第三参，缺省 now+3600——R3-A06**；**secret 走 env `PEAR_SHARED_SECRET` 不收参数——彩排 G5：固定向量跑法=`PEAR_SHARED_SECRET=pear-test-secret node server/sign-ticket.js tim 0123456789abcdef0123456789abcdef01234567 1900000000`**）打印 C2 ticket + TURN username/credential；空 secret 报错退出——T-A7 联调与 T-B4 签发端实现同源（对拍基准）。
- env：`PEAR_SHARED_SECRET`、`PEAR_TRACKER_PORT`。
- 验证：①本地起服 smoke（监听 18095，A2-02）②Node ws 客户端四态（无票→terminate / 错票→terminate / **对票 A + announce 票 B infohash→terminate（A2-03 负例；测试客户端发 20 字节 binary info_hash——R3-A12）** / 对票+对 infohash→收 `announce` 响应）③**TURN 凭证对拍**（A2-24/R10）：sign-ticket 输出的 username/credential 与独立 Python `hmac.new(secret, f"{exp}:{tenant}".encode(), hashlib.sha1)`+标准 base64 重算逐字符相等，且错 secret 不等负例 ④C2 固定向量：按 G5 跑法输出字面量写入测试并与仓 B 逐字一致。输出逐条贴台账。

**T-A6 部署物（Dockerfile.tracker + coturn conf + README）**
画像: 性质=配置; 难度=集成; 领域词=[coturn, Dockerfile.tracker, 部署物]
- 技能消费: [verification-before-completion, aliyun_layout(README 安全组素材)]（工序 4 预绑定；偏离须记 ledger Ruling）
- 新建 `Dockerfile.tracker`（node 基础镜像 `node:20-bookworm-slim`（彩排 G6 钉版，执行时首跑验证）+ `npm ci --omit=dev` + CMD server/pear-tracker.js；前提=仓 A 存在 `package-lock.json`，执行时核缺失则 `npm i` 生成后提交——R2-B10 转核查项）；**运行 smoke（彩排 S3）**：`docker run --rm <tracker-img> node -e "require('ws');require('bittorrent-tracker');console.log('ok')"` 输出 `ok`；`deploy/turnrect.conf` **只放静态项**（`realm=pear.farm.local`、`listening-port=3478`、`min-port=49160`、`max-port=49200`、`no-tcp-relay`——R2-B14 裁定：v1 即配 no-tcp-relay，SG 三端口维持纯 UDP 段；触发器=客户端需 TCP TURN 再开）——**secret 与 external-ip 不进 conf 文件**（coturn 不做 conf 内 env 展开，`${VAR}` 会成字面量，R2-B05），改由 compose `command` 注入：`turnserver -c /etc/turnserver.conf --use-auth-secret --static-auth-secret=${PEAR_SHARED_SECRET} --external-ip=${PEAR_TURN_EXTERNAL_IP}`（compose 层插值）；coturn 镜像钉 `coturn/coturn:4.6.2`（R2-B10：执行时核 Docker Hub tag 存在，缺失则退 latest 并记台账）；`deploy/README.md`：部署序 + SG 三端口清单（`3478/tcp`、`3478/udp`、`49160-49200/udp`）+ caddy `/pear-tracker` 反代路由说明 + 呈裁话术。**compose 定义归属仓 B（A-F22 采纳）**，仓 A 不出 compose。
- 验证：`docker build -f Dockerfile.tracker .` 成功；README 含三端口逐字清单。

**T-A7 farm 测试页 + 联调验收**
画像: 性质=原型; 难度=判断; 领域词=[联调, 双浏览器, 零外联断言]
- 技能消费: [web-gui-tester, control-browser, systematic-debugging(debug期), verification-before-completion]（工序 4 预绑定；偏离须记 ledger Ruling）
- `examples/pear-farm-test.html`：本地 fixture `.torrent`（**worker 同款 bencode 脚本生成**）经 opts.torrentMetaUrl + trackers=[带票 ws URL（票据 `server/sign-ticket.js` 签出）] + iceServers=`turn.urls.map(u=>({urls:u, username, credential}))`（无独立 stun 项——A-F27/R2-B08）+ `useMonitor:true`。**两段执行（彩排 S1/G7/G8/S2 落点；12-11 裁定禁本地 Docker Desktop——TURN/完整 P2P 不在本地起）**：
  - **本地段**（静态伺服 `python -m http.server 8099` 供 fixture/页面 + 本地 `node server/pear-tracker.js` 起服）：①HTTP 源出画 ②Network 面板 0 请求至四域名 ③`__pearFallbackInvoked===0` ④**403 URL 负例（彩排 S2 从 T-A2 移入）**：对一个返回 403 的 URL 播放必报失败非白屏假成功。
  - **ECS 段（并入 T-B7 生产烟测）**：peer≥1 的观测口径（彩排 G18）=**tracker 日志/连接数 ≥2 + coturn relay 会话数 ≥1**（两端可观测，不依赖库内部事件形态）。
- 验证：本地段四断言截图/输出贴台账；P2P 率口径=useMonitor 事件（执行时读 `lib/dispatcher.js` useMonitor 分支定事件名，K4；TURN 占比口径=coturn 日志，不进卡片）。

### 仓 B：`D:\AI\ai_wf\flow-builder`（分支 `pear-timelapse`，共享工作树——只 stage 自己文件）

**T-B1 entitlements 薄客户端**
画像: 性质=新增; 难度=机械; 领域词=[订阅墙, fail-closed, control_plane]
- 技能消费: [test-driven-development, flash-model-code-discipline, verification-before-completion]（工序 4 预绑定；偏离须记 ledger Ruling）
- `server_app/services/entitlements.py`：`has_timelapse(tenant: str) -> bool`。①env `TIMELAPSE_SUBSCRIBED_TENANTS`（逗号分隔，匹配 C9 tenant 串）→ **split→strip→丢空 token** 且 `tenant` 非空才可比对（A2-10：空 env `"".split(",")==[""]` 会让空 tenant 命中，免费租户被订阅且既有 `test_plant_detail_a15` 用例红）→ 含 tenant→True（interim）②否则 `TIMELAPSE_ENTITLEMENTS_URL` 非空 → **requests.get**（彩排 G11：requests 已在 requirements）f"{url}?tenant={tenant}" timeout=2，非 200/异常→False ③皆空→False。全函数 try/except→False。
- env 三件套加键（注释 interim）。
- 验证：`tests/test_entitlements.py` **恰好 6 用例**（allowlist 命中 True/未命中+URL空 False/mock 200 True/mock 500 False/mock 超时 False/**env 空+tenant "" → False（A2-10）**）容器车道 `-q` 期望 `6 passed` 零 skip。

**T-B2 任务簿模块**
画像: 性质=新增; 难度=集成; 领域词=[任务簿, single-flight, 恢复路径]
- 技能消费: [test-driven-development, flash-model-code-discipline, verification-before-completion]（工序 4 预绑定；偏离须记 ledger Ruling）
- `server_app/services/timelapse_tasks.py`（C3/C4）：**文件=唯一真相，`enqueue()/current()` 每次调用重读 tasks.jsonl**（A2-05：主 svc 与 worker 两容器分写，启动一次性加载则 worker 的 done 永不可见）；`enqueue(pid, mac12, tenant)`（mac12 已归一 12-hex——归一在调用方 T-B4；single-flight 拦截集：同 pid 最新状态 ∈ {queued, running} 或 (done 且 done_ts 距今 <cooldown) **或 (failed 且 done_ts 距今 <cooldown，A2-17/R3-A02：failed 不拦则 insufficient_frames 每次轮询重入队无限循环；时间源=done_ts）** → 不入队；队列长 ≥ `TIMELAPSE_QUEUE_MAX` → `{"queued":False,"gen":null,"reason":"queue_full"}`）；`current(pid)->{"gen","done_ts","infohash"}`（读最新 done 行）；`mark_running(task_id)`；`mark_done(task_id, gen, infohash="")`（写 done_ts，A2-09）；`mark_failed(task_id, reason)`；mark_*=复制原行全字段追加新行（C3）。
- 恢复路径三问（写 commit message）：①重启可见=每次调用重读 JSONL（全量）②断电丢=内存锁（可丢，懒触发重建）③恢复窗=全量行数（无窗口裁剪需求）。
- 验证：`tests/test_timelapse_tasks.py` **恰好 6 用例**（首次入队/二次不队/cooldown/queue_full/**外部 append done 行后 current 立即可见（A2-05，跨写者语义）**/current 含 infohash+done_ts）`-q` 期望 `6 passed` 零 skip。

**T-B3 worker 合成器 + Dockerfile.worker**
画像: 性质=新增; 难度=集成; 领域词=[ffmpeg, 抽样, 原子发布, bencode]
- 技能消费: [test-driven-development, systematic-debugging(debug期), flash-model-code-discipline, verification-before-completion]（工序 4 预绑定；偏离须记 ledger Ruling）
- `server_app/timelapse_worker.py`（C8 启动序+循环）：**扫帧根=`os.environ.get("STAGE_LOCALDATA_DIR") or "/data/stage"`，帧在根下顶层平铺、glob 非递归（彩排 F6/S6 全 plan 最重未定义点：`upload_blueprint.py:191` `dest_path = STAGE_LOCALDATA_DIR / filename` + `capture_retention`「文件宇宙=stage_dir 顶层 capture_*.png」双锚；找错层=零帧=全链 insufficient_frames）** → **取件=「task_id 在 JSONL 中最末状态行为 queued 的最旧一条，且 `pid != "__probe__"`（彩排 S4：探针行排除）」**（B-03）→ 收帧 `capture_(\d{8}_\d{6})_{mac12}(?:_(\d+))?\.png`（正则**内联全文**；帧名 hex 一律小写，R2-B13）FIFO 升序（排序键=(文件名时间戳, 同秒计数)） → **insufficient_frames 早退单列**（→ `mark_failed(task_id, "insufficient_frames")`，不依赖 gen/workdir，R2-B17）→ 均匀抽样至 MIN_FRAMES（**算法=彩排 G13**：`indices=[round(i*(n-1)/(m-1)) for i in range(m)]`，m=`TIMELAPSE_MIN_FRAMES`、n=总帧数）→ **gen 取此刻**（UTC 启动时刻，C3/B-12）→ 复制 `$TIMELAPSE_ROOT/.tmp-<task_id>/f%05d.png` → C7 ffmpeg 输出 `<gen>.tmp.mp4` → 验证（时长=MIN_FRAMES/24±0.1s、≤帽、ftyp）→ **配额四查（A2-23 展开；统计机制=彩排 G12）**：①单文件 ≤ `TIMELAPSE_MAX_FILE_BYTES` ②租户累计=该租户在 tasks.jsonl done 行的 mac12 目录集字节和（含 .torrent、不含本产物）+本产物 ≤ `TIMELAPSE_TENANT_MAX_BYTES` ③全局累计=`TIMELAPSE_ROOT` 整树字节和（含 .tmp-* workdir）+本产物 ≤ `TIMELAPSE_GLOBAL_MAX_BYTES` ④队列帽在 enqueue 侧（不在 worker）→ **bencode infohash**：分片 1MiB 逐片 sha1 → info dict 键**按字节序排序**、`pieces` 为**原始字节串** → 写 `<gen>.torrent`（**announce 留空数组**——R3-A11/B3-10：票据每请求现签且绑 (tenant,infohash) 1h 过期，产物里不可能预置有效票；裸 announce URL 必被连接层 terminate 且客户端无限重连；P2P announce 只经 T-A3 `opts.trackers` 带票 URL 注入，worker 无需 `PEAR_CADDY_HOST` 拼 announce；comment 空）→ `os.replace` 发布 mp4+torrent → **成功路径整目录 rmtree workdir**（B-20）→ `mark_done(task_id, gen, infohash)`；**任何失败清理带存在性护栏**：`shutil.rmtree(workdir, ignore_errors=True)` + 仅当 gen 已赋值才删 `<gen>.tmp.mp4`（R2-B17）→ `mark_failed(task_id, reason)`。
- **退订产物有界清扫（F-1 准出闸口落点，代理裁定③「降级清除=异步」的正文化）**：worker 每轮取件前扫 tasks.jsonl 全部 done 行，`tenant` 不在当前 `TIMELAPSE_SUBSCRIBED_TENANTS`（C4 惰性读）→ 删对应 `$TIMELAPSE_ROOT/<mac12>/<gen>.mp4` 与 `<gen>.torrent`，**每轮至多 5 个（有界）**；删后 `log.info("timelapse cleared <mac12>/<gen> tenant=<t>")`（JSONL 不追加新状态防 schema 漂移；done 行保留、产物已删→MP4 路由按订阅门 404；重订阅后 cooldown 过即自动重建）。**bencode 已知向量（R3-A01/B3-01 双源实算定稿）**：`bencode({b"length":4, b"name":b"g.mp4"})` → `d6:lengthi4e4:name5:g.mp4e`（键 `"length"` 是 **6** 字节、值 `"g.mp4"` 是 **5** 字节——声部 B `python -I` 本机实算 `== b'd4:lengthi4e4:name4:g.mp4e' → False` 定谳）。
- `Dockerfile.worker`（A2-16 关键行写死）：`FROM <主镜像含 pip 依赖层的阶段>`（**彩排 S5：主镜像 pip 依赖在其 base 段 RUN 层——FROM 必须指向含依赖层的构建阶段（执行者读仓 B Dockerfile 确认阶段名），否则第三方 import 全炸；smoke 兜底**） + **`WORKDIR /app` + `ENV PYTHONPATH=/app`（R3-A09：主镜像这两行在 base 段非 FROM 行，照「同 FROM」抄不会继承——缺则 smoke ModuleNotFoundError）** + `COPY server_app/ tathagata/ /app/`（**必须含 `tathagata/`——`server_app/__init__.py` 顶层 import `chain_bridge → tathagata`，只拷 server_app 必 ImportError**）+ `apt-get install -y --no-install-recommends ffmpeg` + **`CMD ["python","-m","server_app.timelapse_worker"]`**（主镜像 CMD 是 gunicorn entrypoint，照抄会起主服务）+ 非 root 运行；smoke：`docker run --rm <worker-img> python -c "import server_app.timelapse_worker"` 不炸。
- fixture：`tools/_gen_timelapse_fixture.py`（PIL 12 帧 640x480 渐变 PNG）→ `tests/fixtures/timelapse_frames/`（提交）；**文件名必须匹配 capture 正则**（彩排 G13：`capture_20261230_120{i:02d}00_aabbccddeeff.png` i∈0..11，秒递增，A2-04）；测试 `STAGE_LOCALDATA_DIR=<fixture dir>`、`TIMELAPSE_MIN_FRAMES=4`、`TIMELAPSE_ROOT=tmp_path`。**发布防护（B3-05）**：`os.replace` 前检查目标 `<gen>.mp4` 已存在 → gen 重取一次（秒+1）重试，仍冲突 → `mark_failed(task_id, "gen_conflict")` 不覆盖（worker 时钟回拨下防静默覆盖同株产物；两容器同宿主共享内核时钟=冷却比较同源，写入前提清单）。
- 验证：`tests/test_timelapse_worker.py` **恰好 4 用例**（①合成成功+产物存在+时长=4/24±0.1s+infohash 两次计算一致+已知向量断言落本用例 ②insufficient_frames→failed 行 reason=insufficient_frames ③配额满（`TIMELAPSE_GLOBAL_MAX_BYTES` 设极小值触发，A2-23）→failed 不产文件 ④失败清理后 workdir/temp 均不存在（**失败注入=monkeypatch `os.replace` 抛 OSError，彩排 G14**）；R2-B09）真跑 ffmpeg（`shutil.which` skip 仅限无 ffmpeg 环境）；**测试车道=ECS 主容器预装**：`ssh 101.200.72.35 "docker exec -u 0 fb-flow-builder bash -c 'which ffmpeg || (apt-get update -qq && apt-get install -y --no-install-recommends ffmpeg)'"`（`-u 0` 必须——镜像 `USER appuser`，A-F10）→ `docker cp tests/ 相关文件 → /app/` → `docker exec -w /app … pytest tests/test_timelapse_worker.py -q`；**期望 `4 passed` 且输出零 `skipped`**（GC9：含 skipped 即失败，重跑预检命令后重试）。
**T-B4 MP4/torrent 路由 + config + 票据签发**
画像: 性质=新增; 难度=集成; 领域词=[Range, 租户门, _PANEL_BPS]
- 技能消费: [test-driven-development, flash-model-code-discipline, verification-before-completion, systematic-debugging(debug期)]（工序 4 预绑定；偏离须记 ledger Ruling）
- `server_app/routes/timelapse_api.py`：三路由（C5/C6）。可见性门照抄 `plant_photo_api.py` 现成实现语义（不可见→404，GET/HEAD 一致）；订阅门只压 `.mp4`/`.torrent`；**bp 注册两处**：`server.py` bp 元组 + `auth_middleware._PANEL_BPS` frozenset（漏 `_PANEL_BPS` = local 模式无 panel_guard——A-F17）。**MP4/.torrent GET/HEAD 路径推导**：同样 `mac12 = plant_registry.mac_for_plant(pid)` 归一 `replace(":","").lower()`+断言 12-hex（A-F13；None→404）→ 文件 `$TIMELAPSE_ROOT/<mac12>/<gen>.mp4`（R2-B19）。**config 首步=订阅门**（R2-B02）：`has_timelapse(tenant)` False → 直接返 C5 自由响应（200 `subscription:false`）**且不调 enqueue**（免费零任务=不可妥协②；tenant 取值=C9 来源链）；True → 归一→enqueue（**返回形态五类显式——彩排 G9**：新入队 `{"queued":True,"gen":null}`；拦截-queued/running `{"queued":False,"gen":null}`；拦截-done 冷却内 `{"queued":False,"gen":<str>}`；拦截-failed 冷却内 `{"queued":False,"gen":null}`；队满 `{"queued":False,"gen":null,"reason":"queue_full"}`；`current(pid)` 无 done → `None`；队列长口径=queued+running 计数）→ 按 **C5 三字段推导**组装响应（A2-07：`url`=current done 路径否则 null；`generating=(url is null) and 最新状态 ∈ {queued,running}`；failed/queue_full → `generating:false`）→ 有 current 产物时签 C2 票+TURN 凭证（exp=now+3600；**secret 空则 p2p=null+log.error，A2-19**）→ `p2p.tracker_ws = f"wss://{PEAR_CADDY_HOST}:8443/pear-tracker?ticket=<C2 ticket>"`（env `PEAR_CADDY_HOST` 新键默认 `ai.lulu-rose.com`，R2-B07）、`turn.urls = [f"turn:{PEAR_TURN_EXTERNAL_IP}:3478?transport=udp"]`（**只发 udp 项——R3/B3-08 一致性：conf 已配 no-tcp-relay，发 tcp 项会让客户端拿不到 relay；3478/tcp 保留仅供 STUN/TCP binding**；主容器 env 加 `PEAR_TURN_EXTERNAL_IP`，A2-11）、`torrent_url=f"/plant_camera/timelapse/{pid}/{gen}.torrent"`、`magnet=f"magnet:?xt=urn:btih:{infohash}&dn={gen}.mp4&tr={urlencode(tracker_ws)}&xs=https://{PEAR_CADDY_HOST}:8443{torrent_url}"`（**逐字格式，彩排 G15**）。
- **票据 HMAC 独立重算（彩排内核①(a)：固定向量对拍只证双仓一致、不证各自正确——两仓可一致地同错）**：`tests/test_timelapse_ticket.py` 另含独立 Python 重算断言——手写四段拼接（`urlsafe_b64encode(...).rstrip("=")` + `hmac.new(secret, f"{tenant}|{infohash}|{exp}".encode(), hashlib.sha256)`）与 `sign_ticket` 输出逐字符相等（同 T-A5 TURN 对拍模式）。
- 验证：`tests/test_timelapse_api.py` **恰好 9 用例**（①不可见 GET+HEAD 合并一例均 404 ②免费可见株 config 200 subscription:false **且断言 enqueue 未被调用（A2-02轮2）** ③付费无产物 generating:true ④付费任务 running 二次轮询仍 generating:true（A2-07）⑤付费有产物 200 键名逐字断言 ⑥Range bytes=0-99→206+Content-Range ⑦租户 B 访问 A 产物 404 ⑧queue_full → generating:false 不卡死轮询（A2-07）⑨failed 后 config 不新增 queued 行且 generating:false（A2-17））`-q` 期望 `9 passed` 零 skip。**票据签发 helper 落 `server_app/services/timelapse_tickets.py`**（`sign_ticket(tenant, infohash, exp)`，路由与测试共用）；**`tests/test_timelapse_ticket.py`（R3-A05/B3-06：C2 固定向量仓 B 落点，不占 T-B4 九用例）**：固定向量四输入 → 输出 ticket 字面量与仓 A sign-ticket ④ 逐字一致 + `b64url` 无填充断言（输出串不含 `=`）+ 错 secret 负例。

**T-B5 plant.html timelapse 卡 + vendored 接线 + i18n**
画像: 性质=新增; 难度=集成; 领域词=[plant.html, PearPlayer, ui_t]
- 技能消费: [flash-model-code-discipline, verification-before-completion, web-gui-tester(活体段顺延T-B7), control-browser]（工序 4 预绑定；偏离须记 ledger Ruling）
- `plant_views.plant_detail(pid, tenant="")` 按 C9（observe.py 调用点传 tenant 来源链值）。
- 前端：`dist/pear-player.js` 拷入仓 B 静态目录（读 templates/ 既有 js 引用路径惯例）；**目标=templates/plant.html**（GC2：A15 SPA 已删，新卡自建**四态**（GC2/R3-A03/B3-03）：①免费 upsell（`subscription:false`）②生成中（轮询 config，`generating:false` 或 `url` 非空即停）③回看播放（`url` 非空；**`p2p` 判空护栏（R3-A08）**：`p2p ? {torrentMetaUrl:p2p.torrent_url, trackers:[p2p.tracker_ws], iceServers: p2p.turn.urls.map(u=>({urls:u,username:p2p.turn.username,credential:p2p.turn.credential}))} : {useTorrent:false}`——secret 空/缺 p2p 时纯 HTTP 播，不 TypeError ④unavailable（订阅 true+generating:false+url=null → 显示 unavailable 文案+停轮询）；**无独立 stun 项**：coturn 的 `turn:` URL 同端口即服务 STUN binding，R2-B08）。
- i18n：四键=真实英文句子（如 `"Generating timelapse…" / "Play growth video" / "P2P offload" / "Timelapse unavailable"`)，zh-CN 字典简体落键。
- 验证：`python tools/i18n_lint.py --all` 0 error；内联 JS 改后宿主 `--node` 0 error；`docker restart fb-flow-builder` 后活体**两态**截图（免费 upsell / unavailable——**彩排 S1：生成中/回看两态需 worker+路由 live，活体段顺延 T-B7 生产烟测一并完成四态截图**，本任务只验模板接线与 lint）；`__pearFallbackInvoked` 只记录不硬判——**P2P 没跑起来但 HTTP 能播=可接受（失败形状最底档，§0；R3/B3-09）**；卡片 P2P 率行来自 useMonitor 事件（**事件名/payload 形态执行时读 `lib/dispatcher.js` useMonitor 分支实测后定，彩排 K4**，无则隐藏该行）。

**T-B6 compose 三服务 + env 插值 + caddy 说明**
画像: 性质=配置; 难度=集成; 领域词=[compose profiles, env 插值, caddy]
- 技能消费: [aliyun_layout(env插值坑/安全组素材), verification-before-completion]（工序 4 预绑定；偏离须记 ledger Ruling）
- 仓 B `docker-compose.yml` 追加 `profiles:["pear"]` 三服务：`timelapse-worker`（C8：**`image: ${TIMELAPSE_WORKER_IMAGE:-timelapse-worker:v0.1.0}`**（A2-14+彩排 G17：compose 默认本地名可 config 干跑；真实 `<registry>/…` 地址由 ECS `.env` 覆盖——T-B7 ③；无 image 则 `compose pull` 不拉、ECS 上无源码 build 必败）+ 两卷挂载 + environment 全插值（`PEAR_SHARED_SECRET`、`PEAR_CADDY_HOST`、`STAGE_LOCALDATA_DIR=/data/stage`、TIMELAPSE_* 逐项带默认如 `TIMELAPSE_ROOT=${TIMELAPSE_ROOT:-/app/data/timelapse}`，R2-B15））；`pear-tracker`（`image: ${PEAR_TRACKER_IMAGE:-pear-tracker:v0.1.0}`（G17 同款）；**environment 插值 `PEAR_SHARED_SECRET=${PEAR_SHARED_SECRET:-}`、`PEAR_TRACKER_PORT=18095`**（R2-B04）；**ports: `127.0.0.1:18095:18095` 回环发布**（A2-13：caddy 是宿主侧 host-network 独立容器，不进 compose 网络，回环发布是唯一可达链）；无公网发布）；`pear-turn`（镜像 `coturn/coturn:4.6.2`；**逐字 compose 片段（A2-12）**：`volumes: ["./deploy/turnrect.conf:/etc/turnserver.conf:ro"]`、`command: ["turnserver","-c","/etc/turnserver.conf","--use-auth-secret","--static-auth-secret=${PEAR_SHARED_SECRET}","--external-ip=${PEAR_TURN_EXTERNAL_IP}"]`（conf 从仓 A 拷入仓 B `deploy/turnrect.conf`——R2-B06；command 数组含二进制与全部 flags，缺 `-c --use-auth-secret` 则 conf/no-tcp-relay/REST 全失效）、environment 插值两键、ports `3478/tcp`+`3478/udp`+`49160-49200/udp`）；**主容器挂载断言（B3-04）**：主 flow-builder 服务必须与 worker 同型挂载 `./data:/app/data`（执行时核 docker-compose.yml 现有主服务挂载——若现为其他形态则改 worker 挂载随主容器，两容器同一物理目录是单一根的存续条件；值同挂不同=零报错静默分裂）；**worker 启动自检（B3-04，彩排 S4 收场定义）**：启动时向 tasks.jsonl append 探针行 `task_id=f"__probe__-{int(time.time())}"`、`pid="__probe__"`、status=queued → 立即重读验证可见（可见=与主容器同一物理目录；不可见=log.error 拒绝进循环）；**取件规则排除 `pid=="__probe__"`**（探针行永不被当真任务、永久留存量级=容器重启次数有界；真实 pid 命名空间不含 `__probe__` 前缀）；主容器 environment 同步插值 `PEAR_SHARED_SECRET`/`PEAR_CADDY_HOST`/`PEAR_TURN_EXTERNAL_IP`/`TIMELAPSE_SUBSCRIBED_TENANTS`（A2-11/15）与 TIMELAPSE_*（带默认）；caddy `/pear-tracker` 路由片段（`reverse_proxy http://127.0.0.1:18095`）记 `deploy/README.md`。
- env 三件套补全全部键。
- 验证：`docker compose config` 干跑合法；`grep -n 'pear' docker-compose.yml` ≥1 行（F32：仓内风格 `profiles: [pear]` 无引号，grep 不带引号）。

**T-B7 ECS 部署 + 呈裁 + 端到端验收**
画像: 性质=操作; 难度=判断; 领域词=[ECS 部署, 安全组, 端到端]
- 技能消费: [aliyun_layout, web-gui-tester, control-browser, verification-before-completion, dispatching-parallel-agents(仓A∥仓B汇合前)]（工序 4 预绑定；偏离须记 ledger Ruling）
- 显式人工命令序列（v1 不动 cd.yml——挂起项）：①仓 A `npm run build`+`docker build -f Dockerfile.tracker -t <registry>/pear-tracker:<tag> .`+**push**（B-15：`<registry>` 地址=读 ECS `.env` 的 `FB_IMAGE` 域名段同源，执行时读出回填台账）②仓 B `docker build -f Dockerfile.worker -t timelapse-worker:v0.1.0`+push 成 `<registry>/timelapse-worker:v0.1.0`（**tag 规则=彩排 G16：两镜像 v0.1.0；`<registry>`=ECS `.env` `FB_IMAGE` 域名段读出回填台账**）+push+`docker run --rm … python -c "import server_app.timelapse_worker"` smoke（A2-16）；**caddy 配置文件路径（G16）**=`ssh 101.200.72.35 "docker inspect emolight-caddy --format '{{range .Mounts}}{{.Source}}{{println}}{{end}}'"` 读出回填台账③**物料落位（A2-15/R3-A07）**：`ssh 101.200.72.35 "mkdir -p /opt/flow-builder/deploy"` → `scp docker-compose.yml 101.200.72.35:/opt/flow-builder/` + `scp deploy/turnrect.conf 101.200.72.35:/opt/flow-builder/deploy/`（**conf 落 deploy/ 子目录**——compose 找 `/opt/flow-builder/deploy/turnrect.conf`，scp 多源直落根会按 basename 错位）+ **仓 B 主镜像构建/部署步（R3-A13）**：`docker build -t <FB_IMAGE 同 tag> .`+push+更新 ECS `.env` `FB_IMAGE` + `docker compose pull flow-builder && docker compose up -d flow-builder`（**不做此步则生产烟测必败**——ECS 主容器跑旧镜像无 timelapse 路由，docker cp 补丁随重建丢失）+ ECS `.env` 核对/追加新键（`PEAR_SHARED_SECRET`/`PEAR_TURN_EXTERNAL_IP`/`PEAR_CADDY_HOST`/`PEAR_TRACKER_IMAGE`/`TIMELAPSE_WORKER_IMAGE`/`TIMELAPSE_SUBSCRIBED_TENANTS`——读出回填台账）④ECS：`docker compose --profile pear pull`（A2-14：pull 必须带 profile 否则不处理 pear 服务）+ `docker compose --profile pear up -d` ⑤caddy 加 `/pear-tracker` 路由 → **SG 三端口呈裁（AskUserQuestion；无应答按不停工裁定推进留痕）** + caddy 配置变更呈裁 → aliyun_layout 验证段。compose 文件唯一权威=仓 B `docker-compose.yml`（B-14）。
- **端到端字面追踪（终审必查）**：①C2 票据——仓 B 签发拼接序 vs 仓 A ws 验签解析序逐字同构 + **`tests/test_timelapse_ticket.py`（仓 B，A05/B3-06 落点）与仓 A sign-ticket ④ 的固定向量字面量逐字一致** ②C6 URL——路由产出 `.mp4/.torrent` path vs PearPlayer 消费 ③C1 opts——T-B5 传参键名 vs T-A3 解析键名（含 `opts.announce` 覆盖 torrent 自带 announce 断言，R3-A11）。
- **生产烟测（A2-20）**：ECS 真链路——`X-Forwarded-User: tim` 打开 `/plant` 等 worker done → config 断言 url/p2p/ticket 齐全 → 双浏览器播放 peer≥1 → Network 0 外联；T-A7 保留为本地快速回路，**只跑 T-A7 不算验收**。
- 验收 = 生产烟测 + T-A7 四断言 + RF3 断电检查（`docker stop` worker 中途→重启→`docker compose exec timelapse-worker sh -c 'find "$TIMELAPSE_ROOT" \( -name "*.tmp*" -o -name ".tmp-*" \) | wc -l'` 输出 `0`——容器内执行，R2-B16）+ 验收铁律（`X-Forwarded-User: tim`）。

## 5. 风险登记

| # | 触发条件 | 爆炸半径 | 可逆性 | 处置 |
|---|---|---|---|---|
| R1 | fork 许可证不明 | 法务面 | 高 | T-A4 落实；不明→挂起项交用户 |
| R2 | 死库无安全补丁 | 中 | 中 | 面收窄（剥外联+只吃同源 URL）；触发=公开 CVE→评估案 |
| R3 | bittorrent-tracker swarm 键不可按租户扩展 | 跨租户混群 | 高 | C10 兜底（票含 infohash 跨租户无有效票+私网+caddy）；兑现记 Ruling |
| R4 | TURN 中继吃回带宽收益 | 成本 | 高 | 占比口径=coturn 日志 relay 会话计数（F26）；>50% 回裁 STUN-only |
| R5 | capture 帧节奏疏（<720 帧/窗） | 功能空态 | 无损 | failed(insufficient_frames)+空态文案；触发=大量 failed→调 MIN_FRAMES |
| R6 | 并行会话共工作树 | 误提交他人改动 | 中 | 分支+只 stage 自己文件（git add -p printf 答案流先例） |
| R7 | KI-40 相机链活性 | 验收无素材 | 高 | 12 月 ECS 直传实证活；验收前核 `/data/stage` 最新 capture 时间戳 |
| R8 | CD 推自动重建容器吞外科补丁 | 部署漂移 | 高 | T-B7 v1 全人工命令序列；CD 集成挂起项 |
| R9 | 测试期 apt ffmpeg 随重建消失 | 后续测试 skip 假绿复发 | 高 | 每轮重跑预检；触发=输出含 skipped |
| R10 | coturn REST 凭证形态与钉版不符（钉版=`coturn/coturn:4.6.2`，R2-B10） | TURN 全量 401 | 高 | T-B4 实现时按该版本文档核一遍；凭证对拍负例落 **T-A5 tracker 验证③**（sign-ticket 输出 vs 独立 python hmac 重算；T-B4 计数以 T-B4 节九用例为准、T-A5 为四态——R3-A10/B3-07 stale 修正） |
| R11 | bittorrent-tracker swarm 分桶不可扩展（A-F28+B-07/B-08 双源实证） | 已定性（非风险） | — | 主语义=票绑 (tenant,infohash)（C10）；同 infohash 跨租户无有效票=物理不可入群 |
| R13 | tasks.jsonl 双容器并发 append 交错 | 队列行解析失败→任务丢失 | 高 | C3 双写者纪律（O_APPEND+整行单次 write≤4KB）+解析容错跳坏行+log.warning；触发=日志现 "bad task line" 频发→加文件锁案 |
| R12 | web/ 未跟踪残留（dist/node_modules）被误清理 | 他人工作区 | 低 | GC2：不碰、不提交、不清理 |

## 6. 技能消费裁定节

编排者裁定（工序 4 彩排 Phase 2 建议全采，回写预绑定=上表各任务「技能消费」行；dispatch 边界偏离须记 ledger Ruling）：

| 任务 | 彩排建议 | 裁定 | 理由 |
|---|---|---|---|
| 全部 | 表 1 命中组件 | **采用** | 每条均经组件正文真实能力交集判定（非名望命中） |
| 仓 A 全任务 | TDD | **弃用** | 2017 前端库无测试设施，验证车道=grep+浏览器手测；T-A5 例外=Node 断言脚本可行（红绿循环） |
| T-B6 | TDD | **弃用** | 配置文件属 TDD skill 自列例外 |
| T-A3 | aliyun_layout | **弃用** | 「TURN」名望式命中，实为浏览器侧接线；TURN 部署归 T-A6/T-B7 |
| T-B1/B2/B3/B4/B5 implement 期 | systematic-debugging | **降为 debug 期备用** | 新写无故障可查；debug 期再入 |
| 并行策略 | dispatching-parallel-agents | **约束采纳** | 仅仓 A 链 ∥ 仓 B(B1-B4/B6) 异仓并行；仓 B 内部强依赖不并行；T-B7 汇合串行 |
