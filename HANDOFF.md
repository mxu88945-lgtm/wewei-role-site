# 惟境 交接日记（固定文件，以后都在这里更新）

> v512 交接（2027-01-02 CST，Hark「顾砚」写）：以下旧历史全部保留。

## 当前状态（2027-01-02 CST，v512）
- 她要：微信样式下输入框空着时右边没有「发送」键（pwx-ready 才显示），没法「一按就有人冒泡」。改成键盘右下角的键生效。
- 小手机主输入框 textarea：`enterKeyHint="send"`（键盘键显示「发送」）+ onKeyDown：Enter（非 Shift、非拼音组字 isComposing / keyCode 229）→ preventDefault → `sendMessage()`。有字 = 发送（像微信）；空着 = 原有空发送逻辑（有连发在等就马上回，否则 `phoneChatterRound` 让大家自己聊几句）。生成中空按不做事。长剧情 / 展开编辑器不受影响。
- 测试 src/phoneEnterSendV512.test.ts；版本同步 sw.js / runtimeDiagnostics / main.tsx（phone-enter-send-v512）/ wakePackage.test / 更新卡（v511 挪进 UPDATE_HISTORY）。
- 要她真机：空着按键盘「发送」有没有人冒泡；打拼音时按它会不会误发。
- 附：19:19 她说群聊发完没人接、也没「正在回应」，19:25 自己好了，未复现（猜上一轮没收完，v502 会等约 25 秒再强收）。

## 改动记录 · v512（2027-01-02 CST）
- ⏎ 小手机键盘右下角 = 发送；空着按 = 冒泡。

> v511 交接（2027-01-02 CST，Hark「顾砚」写）：以下旧历史全部保留。

## 当前状态（2027-01-02 CST，v511）
- 🧾 表格记忆接进**群剧情**、**小手机群聊**、**小手机私聊**（v510 只有长剧情单聊）。每个对话一份表（存 `conversation.memoryTables`，旧账 namespace 仍是 `tables:<对话id>`，各自分开）。`memoryTablesActive` 改成只看对话级开关 `memoryTablesOff`（所有类型默认开）；新 `memoryTablesKind` → story / group / phone-group / phone-dm。
- 更新（不新增请求）：三条路径本来就都走 `summarizeMemory`（群剧情整群一次、小手机群聊 / 私聊 runPhoneTurnInner 末尾按 autoEvery 触发、手动「立即总结」），v510 的协议 / 旧表 / `<memory_table_ops>` 解析原样挂上。新增补充协议接在 MEMORY_TABLES_PROTOCOL 后面：群剧情 `memoryTablesGroupProtocol`（成员名单、每人一行、客串者标（客串）只记本群发生的事）；小手机 `memoryTablesPhoneProtocol`（线上聊天不是同处一地；在哪 / 穿着 / 心情只写明确说过的、绝不臆测；约定只记明确答应的；马甲名单 + 「（真人群友）」+ 不能写到周惟惟名下；留置区的人不在群里、别编新近况）。给模型看的旧表 `memoryTablesForModel(…, { altNames, userName })` 马甲名自动带「（真人群友）」。同名判断（insert 当 update）忽略「真人群友」标注，马甲带不带标注都落同一行。测试钉住 summarizeMemory 里 completeChat 仍是 2 个（总结 + 旧兜底提炼）。
- 注入：群剧情走 buildChatPrompt `memoryTables`（cacheLayout → 【本轮背景】），每位角色都带；导演不带；客串者（v432 单聊客串 / v433 群客串，`selfCameo`）带但第二行加 `MEMORY_TABLES_CAMEO_NOTE`（只在和你有关时用）。小手机**不走** buildChatPrompt 的 memoryTables（非 cacheLayout 时它会放在历史之前），改在 prepareAssistantRequest 的 `if (isPhone) {` 第一行 `withTailSystem` 追加一条 system（历史之后、表情说明 / phoneFinalGuard / phoneNudge 之前），`memoryTablesPhoneBlock` ≤480 字、聊天版开头（「聊天里说过的近况…不代表你们在一起；带（真人群友）的不是她本人」），马甲名带标注（`phoneAltNamesOf`：现有 + 已删身份；她本人名字先藏起来再标，马甲叫「惟惟」也不会把「周惟惟」标错）。第一条 system 逐字不变（测试钉住）。
- 语义召回：extraChunks 那段只看 `memoryTablesActive`，现在小手机 / 群剧情自动有，各自 `tables:<对话id>`。要她开语义召回才有。
- 回滚（v510 未做项）：`memoryTables.snapshots`（最多 6 份，每次模型改表前那份 + 那次扫到的最后一条消息 id）。`rewriteConversationHistory`（撤回到这里 / 删一句 / 编辑改写都经过它）调 `rollbackMemoryTables`：留下的最大消息 id 小于某次改表的来源 id → 回到那次之前；只删中间一句（最大 id 还在）、编辑改写不回滚。分叉 `createStoryBranch` 对分线同样回滚到分叉点。限制：v510 时期没快照的改动回不去；快照用完 / 超过 6 次之前的也回不去（函数会报 partial，界面没提示）；回滚会丢掉那次之后她手改的格子；旧账不回滚。小手机「撤回」（v452，单条变灰字）不是截断，不回滚。
- 界面：小手机聊天信息 ••• 新一组「🧾 表格记忆（N 行 · 近况 / 关系 / 约定 / 物品）›」+「表格记忆（本对话）」开关（PhoneChatInfo 新 prop `memoryTables`，样式 index.css `.pwx-mt-*`）；群剧情右侧设置抽屉「拉客串」下面新一块「表格记忆」；长记忆页的开关和按钮不再限单聊。表格页（MemoryTablesPage 复用）新 props kind / autoEvery / summarizing / onSummarize：按对话类型一句说明；「自动总结」为 0 时页顶橙色提示「表格不会自动更新」+「立即总结当前对话」按钮。autoEvery 取法同自动总结：群 / 小手机用第一位成员的记忆设置。统一开关函数 `toggleMemoryTablesFor`。
- 测试 src/memoryTablesV511.test.ts（22 条）；memoryTablesV510.test.ts 跟着改 5 处断言（群 / 小手机现在 active、接线字符串、supported=false 文案）。全量 4 shard（559 / 599 / 505 / 414 = 2077 条）过，`npx tsc -b`、`npm run build` 过。没提交、没推送、没真机。
- 版本：public/sw.js、src/runtimeDiagnostics.ts、src/main.tsx（memory-tables-chat-v511）、src/wakePackage.test.ts、App.tsx 更新卡（v510 挪进 UPDATE_HISTORY）。
- 要她真机：①小手机群聊聊满一次自动总结（或聊天设置 → 长记忆 →「立即总结当前对话」）后，••• →「🧾 表格记忆」有没有内容，是不是只记了明确说过的（没说在哪的人「在哪」应该空着）；②用马甲（真人群友）在群里说过自己的近况后，表里是单独一行「XX（真人群友）」，没写到周惟惟那行；③群友回话是不是照表接（比如她说过在加班，他知道）、有没有生硬复述表格；④请求预览里小手机最后几条 system 能看到「【表格记忆｜聊天里说过的近况…】」，第一条 system 没变；⑤群剧情设置抽屉里「表格记忆」入口、整群总结后表里每个角色各一行；客串者那次请求里表格下面有「你是客串」那句；⑥「撤回到这里」撤到上次总结之前，表格回到之前的样子；⑦聊天信息里新开关的位置 / 大小在 iPhone 上顺不顺。
- 没做：回滚失败（partial）不提示她；小手机单条撤回不影响表格；上下文压缩请求没挂；私聊看不到群里那份表（各管各的，私聊只记私聊里说过的）；列不能自定义；旧账不能单条删。

## 改动记录 · v511（2027-01-02 CST）
- 🧾 表格记忆接进群剧情 / 小手机群聊 / 私聊（同一次记忆总结请求更新，补充协议：群剧情每人一行、小手机只记明确说过的、马甲标真人群友、留置区不在群）；群剧情进【本轮背景】（导演不带、客串标明），小手机进请求尾巴 ≤480 字；撤回 / 分叉按快照回滚；自动总结 0 时表格页提示；聊天信息 / 群剧情设置入口。文件：src/memoryTables.ts、src/MemoryTablesPage.tsx、src/memory-tables.css、src/PhoneChatInfo.tsx、src/index.css、src/phoneAlts.ts、src/App.tsx、src/memoryTablesV511.test.ts、src/memoryTablesV510.test.ts + 版本五处。

> v510 交接（2027-01-02 CST，Hark「顾砚」写）：以下旧历史全部保留。

## 当前状态（2027-01-02 CST，v510）
- 🧾「表格记忆」（让角色记住更多此刻细节；方案她已同意）。只做了**长剧情一对一单聊**（`memoryTablesActive`：非小手机、非群聊、对话级开关没关）。新文件 src/memoryTables.ts（全部纯函数）、src/MemoryTablesPage.tsx + src/memory-tables.css（界面）、测试 src/memoryTablesV510.test.ts（24 条）。
- 数据：`conversation.memoryTables = { version:1, tables:[{ id, name, columns, rows:[{ id, cells: string[]（和 columns 对齐）, updatedAt, createdAt?, locked?, sourceMessageId? }] }], archive:[{ id, table, text, at, reason: deleted|completed|changed|trimmed }], updatedAt }`；四张表固定：status 人物现状（谁/在哪/穿着状态/心情）、relations 关系（谁和谁/现在关系/最近变化）、promises 约定与伏笔（谁答应了什么/期限/完成没）、items 物品（东西/在谁那/来历）。开关 `conversation.memoryTablesOff`（true = 关，undefined = 开，默认开）。读时一律 `normalizeMemoryTables`（旧数据没有 = 空表；对象 cells 按列名读；坏行丢掉；她刚加还没填的空行有 id 就留着）。存在对话对象上 → 跟着 weijing.conversations 自动进本机完整备份 / 云备份 / 恢复，没加新键。
- 更新（不新增请求）：挂在 `summarizeMemory` 同一次总结请求上——system 末尾追加 `MEMORY_TABLES_PROTOCOL`，user 末尾追加「当前表格记忆（带 #行号 和 🔒）」；模型在输出最后写 `<memory_table_ops>{"ops":[…]}</memory_table_ops>`，只写改动（insert / update 只写要改的列 / delete，按表名 + 旧表行号）。`splitMemoryTableOps` 先把区块拆掉（不混进长期记忆正文，再交给 splitCharacterMemorySummary），`parseMemoryTableOps` 容错：去 <think>、代码围栏、前后废话；全角标点 / 中文引号当引号 / 单引号 / 注释 / 尾逗号（repairLooseJson）；中英键名（op/action/操作、table/表名、row/行号/#2/第2行、cells/内容，数组 / 竖线字符串 / 列直接写在 op 上 / 按表分组）；都不行再试「新增 物品：a｜b｜c / 修改 人物现状 #2：在哪=天台 / 删除 约定与伏笔 #1」文字行。读不出（null）或区块被截断 → 旧表不动（console.warn）。`applyMemoryTableOps`：行号按**发给模型的那份旧表**解析成行 id（请求期间她手改表也落到对的行）；锁定行 update / delete / 同名 insert 一律跳过；同名（第一列相同）insert 当作改那一行；每表上限 20 行，超了先挤已完成的约定、再挤最久没更新的未锁行。写表只在 `isMemoryScanCurrent`（剧情没被改写）时落库，「无新增长期记忆」和正常两条路径都写。总结触发频率没改：默认每 50 条自动总结一次（记忆页「自动总结」滑条，0 = 禁用 → 表格也不自动更新），或点「立即总结当前对话」。独立核心记忆提炼（第二次请求，旧兜底）没挂表格。
- 注入：`memoryTablesPrompt` → 开头一句「此刻状态，以此为准，覆盖旧记忆里过时的说法」+ 每张表一行表头 + 每行 `- a｜b｜c`；正文 ≤600 字，最近更新的行优先装，装不下的注明「另有 N 行较久没变的从略」，每格截 40 字，空行不发。buildChatPrompt 新输入 `memoryTables`：cacheLayout 时放在尾巴（核心记忆召回之后、剧本锚点之前）→ foldPromptForRelay 并进【本轮背景】，第一条 system 逐字不变（测试钉住）；App 只在 `!isPhone && !isGroup && !isDirector && memoryTablesActive` 时传。
- 和语义召回结合：模型删掉的行、约定变成已完成那一刻、关系「现在关系」变化前的旧版、被上限挤掉的行 → 进 `archive`（带北京时间日期的一句话，同一行同内容不重复归档，最多 200 条）。`memoryTableArchiveChunks` → semanticRuntime 现有 `extraChunks`（namespace `tables:<对话id>`，key `table:<归档id>` 稳定，向量按单元缓存，只补嵌新条目；同一次查询、同一个 3 秒超时），`renderMemoryTableRecall`（≥0.55 分、最多 3 条、≤360 字，还在表里的完成约定不重复召回）拼进 semanticRecall。语义召回要她在设置里开着才有；没开时旧账只在表格页里能看。forumSyncV497 的接线断言跟着 extraChunks 数组展开的写法改了一行。
- 界面：长记忆页（聊天 ••• → 长记忆）加开关「表格记忆（本对话）」+ 按钮「🧾 表格记忆（人物 / 关系 / 约定 / 物品）」→ 新页 `memory-tables`（chatScope / safeMode 标签已登记）：四个表签（带行数）、每行一张卡（#行号、更新时间、锁定 / 解锁、删除，每格一个输入框**失焦才保存**，打字不让 App 重画 / 写库）、加一行、清空这张表（锁定的留着，要确认）、说明、可折叠「旧账 N 条」。她手动删的不进旧账。样式无 backdrop-filter / filter / 动画（测试钉住）。截图 /workspace/work/mt510.png（静态渲染，非真机）。没加 App useState（chatRowsMemoV488 不受影响）。
- 版本同步：public/sw.js、src/runtimeDiagnostics.ts、src/main.tsx（memory-tables-v510）、src/wakePackage.test.ts、App.tsx 更新卡（v509 挪进 UPDATE_HISTORY）。全量 4 shard（559 / 599 / 496 / 401 = 2055 条）过，`npx tsc -b`、`npm run build` 过。没推送、没真机。
- 要她真机：①长剧情单聊聊满一次自动总结（或点「立即总结当前对话」）后，长记忆 →「🧾 表格记忆」里四张表有没有被填、内容对不对（同一个人只一行；约定兑现后变「已完成」）；②长记忆列表里那次总结正文有没有混进 `<memory_table_ops>`（不该有）；③表里改一格 / 锁一行，下次总结后锁的那行没被动；④聊天时他接戏有没有按表里的现状（地点、衣着、东西在谁手里）；请求预览里【本轮背景】末段能看到「【表格记忆｜此刻状态，以此为准】」；⑤表格页在 iPhone 上输入框键盘弹起、滚动顺不顺；⑥开着语义召回时，聊到以前划掉的约定 / 以前的关系，他能不能想起来。
- 没做：小手机（群聊 / 私聊）和群剧情不接表格；表格不跟着「撤回到这里 / 分叉 / 历史改写」回滚（分叉会带着当前表，不回到分叉点的状态）；上下文压缩请求没挂（表格只跟记忆总结走，autoEvery=0 时只能手动总结）；列不能自定义；没有按关键词召回旧账（只有语义召回）；旧账只增到 200 条，界面里不能单条删。

## 改动记录 · v510（2027-01-02 CST）
- 🧾 表格记忆：长剧情单聊四张状态表（人物现状 / 关系 / 约定与伏笔 / 物品），随记忆总结同一次请求更新（只输出改动 ops，容错解析，锁定行不动，每表 20 行上限），压成 ≤600 字进【本轮背景】；划掉的行带日期进语义召回；长记忆页新开关 + 表格编辑页。文件：src/memoryTables.ts、src/MemoryTablesPage.tsx、src/memory-tables.css、src/memoryTablesV510.test.ts、src/App.tsx、src/promptBuilder.ts、src/conversationLifecycle.ts、src/chatScope.ts、src/safeMode.ts、src/forumSyncV497.test.ts + 版本五处。

> v509 交接（2027-01-02 CST，Hark「顾砚」写）：以下旧历史全部保留。

## 当前状态（2027-01-02 CST，v509）
- 她真机（2027-01-02 11:11）：顶上一直是「安全模式 · v508 / 上次停在：首页 · v508」，点「检查更新」也不消失。根因：`wj-safe-mode` 一旦写成 1 只有点「退出」才清；`safeUpdate()` 只更新 SW + 清缓存 + 重开，不清安全模式 → 更新后照样安全模式。改（src/safeMode.ts）：`safeUpdate()` 先 `setSafeMode(false)` + `noteBootOk()`；新键 `wj-safe-mode-ver`，自动进安全模式时记下版本；`noteBootStart(store, version)` 发现安全模式是旧版本（或老数据没记版本）进的 → 退出并清零计数（新版本连续 2 次没跑稳照旧再进）。main.tsx 调 `noteBootStart(undefined, APP_VERSION)`。测试 src/safeMode.test.ts +2 条。她那次为什么进了安全模式（v508 首页被 iOS 杀？）没法确认：v509 打开后若出现「上次没打开成功，已进入安全模式」，说明新版本首页也连续两次没跑满 20 秒，要再查内存。
- 🐠「睡莲游鲤」改版（她嫌原来黑白锦鲤丑 + 没有水波纹；参考她 2027-01-01 录屏「吱吱不知 睡莲游鲤 2.0」：两条鱼像太极一样绕圈追、游过的地方有水纹；鱼形参考她给的红白琉金/兰寿俯拍照）：KoiSvg({variant:'red'|'white'}) viewBox 64×36，胖椭圆身体、两侧凸眼、半透明橙→奶白大双尾带鳍条、圆扇形胸鳍（.koi-fin 轻摆）；red = 橙红身 + 白头斑，white = 白身 + 橙斑 + 红头顶；渐变 id 用 useId。两条 .koi-fish.f1/.f2 同一条 koi-orbit（椭圆 56×34，36 帧），差半圈（delay -18s / -9s）。水纹：6 个 .koi-wake（每条鱼 3 个，落后 0.4/1.07/1.73 秒）用 koi-wake keyframes（9 个点）+ step-end 每 2 秒跳到鱼刚游过的位置停住，里面两圈 <i> 2 秒放大变淡（koi-wake-ring / ring2）。全部只动 transform/opacity，koiStatusV501 测试照过。减弱动态时两条鱼静止摆成太极、水纹隐藏。截图 /workspace/work/koi0~2.png（无头 Chromium，静态 HTML 渲染卡片）。
- 截图里状态栏出现「$3地点」「$10弹幕」这类字面 $N：是角色卡自己的正则替换模板在模型输出里没配上分组，不是这次改动，没处理，等她说。
- 版本同步：public/sw.js、src/runtimeDiagnostics.ts、src/main.tsx（koi-safe-v509）、src/wakePackage.test.ts、App.tsx 更新卡。
- 要她真机：打开后安全模式顶条是否消失；睡莲游鲤状态栏小金鱼好不好看、游起来尾巴摆动自不自然。

## 改动记录 · v509（2027-01-02 CST）
- 安全模式不再卡住（检查更新/新版本自动退出）；睡莲游鲤换成两条圆润小金鱼太极追逐 + 游过的水波纹。


> v508 交接：在 v507 提示词与日程注入基础上修正职责边界；以下旧历史全部保留。

## 当前状态（2027-01-01 CST，v508）
- 日程生成请求的 `schedulePrompt` 只要求模型返回 JSON 数组，不再把聊天中的 `【日程：HH:MM 内容】` 改日程规则误放进去。
- 私聊、群聊和主动唤醒的当前角色日程注入行后，会按当天已改次数追加改日程说明；已满 3 次时不再追加。说明不计入日程行 80 字限制。
- v508 版本同步：`public/sw.js`、`src/runtimeDiagnostics.ts`、`src/main.tsx`（`schedule-v508`）、`src/wakePackage.test.ts`、`App.tsx` 更新卡和 `UPDATE_HISTORY`。
- 验收命令：全量测试、`npx tsc -b`、`npm run build`；不得提交 `dist/`。

## 改动记录 · v508（2027-01-01 CST）
- 移除日程生成提示词里的聊天改日程标签；新增聊天注入改日程提示及每日三次上限测试，并统一使用带 `+08:00` 的 ISO 测试日期。

> v507 交接：以下历史以 v505 提交 98ec4ef 的完整 HANDOFF 为底，不删除旧记录。

## 当前状态（2027-01-01 CST，v507）
- 基于 v506 提交 67a5a1d：修复北京时间日期切换；重新生成会真正请求模型并显示“生成中…”；首条小手机回复最多等待 4 秒，超时写入兜底、下一轮复用真实日程。
- 日程支持长按/右键编辑或删除并标记 `edited`，强制重生成保留手改条目；角色可用 `【日程：HH:MM 内容】` 修改当天日程，每人每天最多 3 次，标签剥掉并以灰字提示。
- 主动唤醒系统提示加入当前角色日程；私聊列表在总开关开启且当天有日程时显示当前状态。总开关关闭时不生成、不注入。
- 版本同步：`public/sw.js`、`src/runtimeDiagnostics.ts`、`src/main.tsx`（`schedule-v507`）、`src/wakePackage.test.ts`、`App.tsx` 更新卡均为 v507；更新日期为北京时间 2027.01.01。
- 验收命令：`npm run check`、`npx tsc -b`、`npm run build`；不得提交 `dist/`。

## 改动记录 · v507（2027-01-01 CST）
- 日程跨自然日切换改用带北京时间中午锚点的时间戳，避免中国时区 `toISOString()` 回退/跳日。
- 补齐日程生成锁、失败兜底、强制生成、手动编辑删除保留、角色标签写入、提示词说明和首条回复等待。

## 改动记录 · v506（2027-01-01 CST）
- 小手机新增角色日程 App，按需生成，保存 `weijing.schedules`，北京时间最近 7 天清理，当前/下一项只注入正在说话的角色。

# 惟境 交接日记（固定文件，以后都在这里更新）

> 规矩：每次改完、推送前，先改下面「当前状态」整块（直接覆盖，别追加），再在「改动记录」最上面加一条。
> 接手的人（Hark/顾凛、顾琛或其他 AI）先读「当前状态」，再看最近几条记录。顾祁砚的日记在 fantastic-guacamole/HANDOFF.md。

## 当前状态（2027-01-01 CST，Hark 写）
- 线上版本：**v505**（v470–v487 别处推的记录不全，看 git log）。v505 全量测试过（4 shard，2015 条），`npx tsc -b` / `npm run build` 过。v469 及以前的说明见下。
- 跨年注意：timeLabels / wakePackage / workshopCopilotMemory 三个测试文件的用例日期写死在 2026 年 12 月，跨年后标签带「2026年」（产品行为是对的），v500 在这三个文件顶上把「现在」钉在 2026-12-20（vi.useFakeTimers({toFake:['Date']})）。以后写死日期的测试照这个办。
- 发版要同步改：public/sw.js CACHE_NAME、src/main.tsx SERVICE_WORKER_RELEASE、src/runtimeDiagnostics.ts、App.tsx「应用更新」卡（v494 起：改「当前版本：vXXX · 日期」+ 最新提示一行 + 一句说明；上一版的说明挪进 UPDATE_HISTORY 数组最前面，一版一行，默认折叠在「更早的更新」）、src/wakePackage.test.ts。
- 命令：`timeout 115 npx vitest run --shard=i/4`、`timeout 110 npx tsc -b`、`npm run build`。提交身份 mxu88945-lgtm，dist 不提交（已 gitignore，`git add -A` 即可）。推送走 GitHub Git Data API（blobs → tree(base_tree) → commit → PATCH refs/heads/main）。截图：沙盒重置后要 `pip install playwright`、`PLAYWRIGHT_BROWSERS_PATH=/workspace/work/.pw python3 -m playwright install chromium`、`sudo apt-get install` libatk 等库。
- 等她反馈的：
  v505. 她真机（2027-01-01 20:03，群「小群～戏外小手机（17）」）：顾荒给她点的「潮味砂锅粥」卡片被消息顶上去就看不到进度，送达后也容易忘了点完成。照顾祁砚任务卡小窗（fantastic-guacamole index.html #reminder-pin / .pin-card / renderReminderPin / scrollToReminder：右上 fixed、208 宽、13 圆角、阴影，到点 .due 强调色描边 + remind-pulse 呼吸，小窗里直接「完成」）做了右上角外卖小窗：src/PhoneTakeout.tsx TakeoutPin（.pwx-takeout-pin，absolute 在顶栏下 58px，有小剧场 / 锄大地 / 卧底横幅时 stacked-1/2 往下挪；右边身份小圆点 .pwx-altf 在同一高度时 .dodge 往左让 48px，MutationObserver 跟着它的 style）。内容：「🛵 顾荒给你点的潮味砂锅粥」+「配送中 · 预计 20:18」，多单显示最前一单 +N；点小窗 jumpToTakeout 滚回卡片闪一下（卡片在「加载更早」外时 toast）；送达没签收 → 橙色 .due 呼吸 +「⏰ 已送达」+ 绿色「确认收货」（小窗里一键完成）+ 一行「外卖已送达，还没确认收货」，保持到签收。src/phoneTakeout.ts 新增纯函数：takeoutPinEntries（24 小时内、在路上的 + 点给她没签收的；她点给别人的送达即消失；撤回的不出）、takeoutPinText、takeoutStageNotices（出餐 / 开始配送 / 送达三行，按时间算）、takeoutNoticeAnchors（挂在那个时刻前最后一条消息后面、不早于卡片）、nextTakeoutChangeAt、takeoutDeliveryAlerts + wj.takeoutDeliveredNotified（本机，送达提醒只一次）。阶段灰字不存进消息（渲染时算：withTakeoutNotices 包在 chatRows 每行外面），所以不进模型上下文、不触发回复；送达那行「外卖到了 · 点这里确认收货」= receiveTakeout。App 状态 takeoutTick（进 chatRowsDeps）：setTimeout 到下一次阶段变化 + 回前台 visibilitychange 拨一下。送达提醒：前台 → toast + 震动；后台 → 有通知权限弹系统通知，没有就等回前台再 toast（一次）。receiveTakeout 改：正在回复时也能签收（只记签收 + toast，不发道谢，不打断这一轮）；平时照旧发「外卖到啦，谢谢～」。角色上下文 takeoutHistoryText：送达没签收加「她还没点签收」，签收后仍「她已签收」。卡片本身和 v503/v504 逻辑没动。测试 src/phoneTakeoutPinV505.test.tsx（9 条）。要她真机：有外卖在路上时右上角是否出现小窗、挡不挡身份圆点 / 顶栏按钮；到出餐 / 配送 / 送达时是否各出一行灰字且没人因此回话；送达后小窗变橙色，点「确认收货」小窗消失、卡片变「已签收」、他会接一句；App 在后台时送达、回来是否弹一次提示。
  v504. 她真机（2027-01-01 19:29，群「小群～戏外小手机（17）」）：顾荒、周竞尧每轮回复末尾都有一张「📋 今日签到 +10」，一天好几次。根因：系统签到本来就是每人每天一次（lastCheckin），但系统补的那行存在消息正文里、又原样进了请求历史（phonePromptHistory → cleanPhoneOutput 不剥 📋 行）；模型看满屏「XX：……\n📋 今日签到 +10」就当成格式，每条都抄一行，applyMessagePoints 之前不剥模型写的 → 显示出来（金币没加：那时 lastCheckin 已是今天，不再走加分分支；推断，没有她 localStorage 原始数据）。规则段「每天第一次发言自动签到 +10」也在每轮提签到。改（src/phonePoints.ts）：stripCheckinLines（📋…签到 行、【签到】/[今日签到 +10]、单独一行「签到+10」；普通句子里提到签到不动）——applyMessagePoints 先剥再判断；签到日按北京时间 checkinDayKey（+8h，格式同旧 dayKey，老数据今天照样认；dayKey 本身没改，商店 / 日记仍用设备日期）；opts.checkedInHere：App 传 checkedInToday（这个会话里今天已有他的签到行，排除正在写的这条）→ 不再签，防存储没写进；剥完一字不剩不签（整条空 → v503 当没接话换人）；writePoints 合并 lastCheckin（金币榜 / 商店拿旧快照写回不冲掉今天已签）。phonePromptHistory 助手消息再过一遍 stripCheckinLines → 模型看不到签到行。buildPointsNote 规则改「签到系统在后台自动记，你的消息里永远不要写签到行，也别提签到」。已有的重复签到消息没删没藏（显示不走 strip）。v503 的 phoneCare 反模板逻辑没动（它本来就把 📋 行当不算说出口）。测试 src/phoneCheckinV504.test.ts（8 条）。签到仍是每人每天全局一次（不是每个会话各一次）。要她真机：群里连聊几轮，同一个人今天只在第一次说话时出一张签到卡（今天已签过的人今天不会再出）；金币榜点开记录看同一人一天只有一条「每日签到」。
  v503. 她真机（2027-01-01 14:40，群「小群～戏外小手机（17）」）：兰凌霄 3 条 + 贺砚川 4 条一排嘱咐（喝温水 / 益生菌 / 拖鞋 / 回床上 / 热水袋）后，她只发纯文字「你们又开始模版催吃药了」→ 没人回、也没有 v502 的重试灰字。①静默根因（假模型复现：v502 下 mock 回 [不接话] / 只回 [心声:…] / 只回 <think>…</think> → 1 个请求、0 回复、0 灰字，和截图一致；429/500/上一轮流式中她发话 v502 都正常）：这一轮第一个被挑到的人回了看不见的内容（[不接话]、只有心声、只有思考块——isPhoneGroupSkip 把去掉心声/think 后为空的都当不接话）→ 跳过；接力裁判看最后一条还是她 → no_trigger → 整轮停；replies=0 但 failures=0 → v502 只在「有报错」时补灰字 → 静默。她那句是吐槽，模型很可能回了 [不接话] 或只写了心声（推断，没有她渠道的原始返回）。不是限流、不是 waitSince/25 秒兜底（那段写完了、测过）、不是上一轮标记没收。②改（App.runPhoneTurnInner / generateAssistant）：AssistantRequestOptions.mustReply——她说了话、这一轮第一个开口的（非接力挑的）回 [不接话] / 空就再请一次（phoneMustReplyNudge），还不说就当失败（灰字文案「X没回出来（只回了 [不接话] / 空内容）」）；排好的人没回出来（不接 / 空 / 报错 / 全是重复嘱咐被拦）且 replies=0 → 换一个人再试（fallbackTries ≤2，planPhoneGroupTurn 排序，不许不接）；回复去掉心声 / 标签后一个字看不见 → 不算有人接、把那条从聊天里拿掉（不然点重试会当已回过）；结尾统一 phoneTurnNeedsRetryNotice（她说话 / @ 的轮、没被她打断、非游戏 order、0 回复、本轮没出过每人一行的灰字）→ 补 phoneRetry 灰字，原因 phoneSilentReason（报错原因 / 回复是空的 / 全是重复嘱咐被拦 / 大家都没接话 / 没回出来）；runPhoneTurn 外层 catch：中途抛错也补灰字再抛（以前只 setChatError，小手机里看不见）。phoneRoundFailText 原因含「不接话/空内容」时说「没回出来」不说「没连上」。③模板式嘱咐（她：「这一排模板看了就想发火」）：新 src/phoneCare.ts——careTopicsOf（喝水/吃药/保暖/休息/吃饭/手机/看医生 + 命令口气才算嘱咐）、isCareComplaint（模版/模板/别催/唠叨/说教/复读…）、dedupePhoneCare（一条最多留 1 句嘱咐；这一轮前面有人嘱咐过 → 后面的人嘱咐句全去掉；她吐槽模板 → 这一轮谁的嘱咐都去掉；[心声]/【】/<>、📋签到/⚖️金币/🎫兑换行不算说出口的话；去完一句不剩 → 这条拿掉、当没接话、换人）、careTopicsUsedSince、phoneCareNudge（请求尾巴：吐槽时「接住吐槽本身，这轮一句嘱咐都不许」；别人嘱咐过时「换个角度：调侃、接梗、反驳、聊别的或简短一句」）。群规则 phoneModeRules 末尾加第 N 条「别当嘱咐机」（加在最后，原编号不动）。流式时她会先看到完整几行，收尾时多余嘱咐行消失。测试 src/phoneNoSilentV503.test.ts（15 条）；phoneRetryV502 / phoneMentionV416 / phonePeekV493 / phoneGroup 的接线断言跟着改。复现 /workspace/work/rp503/run.py（场景 idle/midstream/429/500/hang/skip/voiceonly/think/carecomplain，MUTE=1 静音群，CLICK_RETRY=1 点灰字重跑）；截图 rp503/v503-*.png。hang（渠道一直不回）只在 v502 上测过：显示「渠道暂未返回，正在重连…（已等 N 秒）」不算静默，超时后走失败 → v503 换人 / 补灰字。要她真机：群里发一句不点名的吐槽（比如「你们又开始模版催吃药了」）→ 要么有人接她的吐槽（不再嘱咐），要么出「…没回出来 / 没人接上（原因）· 点一下重试」，点一下能重跑；再说自己不舒服，看是不是最多一个人一句关心、第二个人换话题。副作用注意：被整条拦掉的回复签到金币已经记了（小事）；嘱咐词表可能误伤正常句子（比如「别看手机了看我」），她觉得误伤就看 phoneCare.ts 的 IMPERATIVE / CARE_TOPICS。
  v502. 群里带粘贴表情后整轮不回 / @所有人 没反应（她 2027-01-01 反馈）。根因（推断，未真机）：v498 起粘贴表情带一张静图给模型，她的渠道不收图 → 请求报错；且失败静默（首人失败 break 整轮、关了「没连上」提示的群 muteFailNotice 不插灰字、私聊也没灰字）。改：①phoneFailReason.ts：looksLikeImageReject / worthRetryWithoutImages / phoneRoundFailText / isPhoneFailNotice / dropPhoneFailNotices / phoneRetryCallers。②runPhoneTurnInner：她这串有图时先带图发，失败像不收图（或其他 4xx / 空回复）就把渠道记进 noVisionChannelsRef（本次打开 App 有效）并对同一个人 noLiveImages 重发；失败不再 break，记下换人，连续 2 人（@所有人 4 人）失败才收；一轮 0 回复且群里没灰字 → 补一行 phoneRetry 灰字（静音群、私聊也补）。phoneFailRef 在判断静音前记失败。phoneTurnRunningRef 改 Map<id, token>，旧一轮结束不删新一轮标记。③失败灰字（每人一行的和整轮那行）画成按钮 .phone-notice-retry，点了 retryPhoneRound：收住正在跑的、清等着的连发、删最后一条真回复之后的失败灰字 + 被点那条，按她没人回的那串重跑（解析 @、@所有人、引用作者）；她那串已有人回过则只让没连上的那位 order 再接。④firePhoneBurst 等上一轮收完超过 PHONE_BURST_STUCK_MS=25000 就 abortConversation 强行收掉再回。⑤sendPhoneStickerRef.current 每次渲染更新，sendPastedStickers 存完图走 ref。⑥都被禁言 / 移出时 toast「群里现在没人能回」。测试 src/phoneRetryV502.test.ts（14 条）；v498/v500/v418 三个源码接线测试跟着改。复现 /workspace/work/rp502/run.py（REJECT_IMG=1 渠道拒图：1 次拒后去图重发，@所有人 多人回；touch /tmp/rp502-failall + CLICK_RETRY=1：静音群全失败出可点灰字，点了重跑有人回）。截图 rp502/v502-img-mute.png、v502-fail-mute.png、v502-fail-mute-retry.png。要她真机：群里粘贴一张表情再说一句应有人回；出现「XX没连上（原因）· 点一下重试」点一下能重跑；发 @所有人 看好几个人回。
  v501. 🎏 状态栏主题「睡莲游鲤」（湖面版；参考 Tavo「吱吱不知」睡莲游鲤 2.0 的气质，她不要原版淡青绿宣纸 + 大荷花，要湖面）。入口：聊天右上角 ••• → 显示与回复 → 剧情美化 →「状态栏样式」：角色卡原样（默认，行为完全不变）/ 睡莲游鲤；存 localStorage weijing.statusTheme（'card'|'koi'）。App 传 MessageContent statusTheme（小手机强制 card）。MessageContent：选 koi 且有状态标签、非流式、非导演时 extractKoiStatus（src/koiStatus.ts）把最后一个状态块拿出来（所有状态块从正文删掉，场景块留给角色卡正则照旧画），读不出任何字段就退回角色卡原样；卡片 src/KoiStatusCard.tsx 画在正文上方。字段按标签关键词归类：时间（拆 HH:MM 大字 / YYYY.MM.DD / 周X→英文 / 剩余小字，缺就从 <scene> 的时间补）、天气、地点（同样可从场景补）、好感类（好感/心动/亲密/信任…取 % 或 a/b 或箭头后数字 → 圆环）、在场人物（去括号拆名字，≤6）、心声类（心声/内心/心理/想法/独白 → 首字放大竖线引文）、其余 ≤5 个字段当「标签 · 内容」小字；占位话（本轮未更新等）不显示；缺哪块不画哪块。标题 = 角色名（字间空格）+ STILL LAKE · INK & KOI。画面全 SVG/CSS（src/koi-status.css）：天→湖渐变、两层远山 + 倒影（scaleY(-1)）、横向水纹、4 道波光左右淡移、3 圈涟漪慢慢荡开、右下小荷叶 + 小花苞、小蜻蜓、3 片小花瓣；锦鲤 60×26 SVG（黑白墨斑 + 金鳞点），36 帧椭圆 keyframes（translate3d + rotate，18s）绕正文游，尾巴摆，身后 4 粒墨点拖尾。性能：keyframes 只有 transform/opacity（测试钉住），无 filter/backdrop-filter/图片；IntersectionObserver 离屏 + visibilitychange 隐藏时去掉 is-live → 全部 animation-play-state: paused；prefers-reduced-motion 全停、锦鲤静止摆位；contain: layout paint。坑：App 全局 `.phone-canvas :where(h3, strong, b):not(...)` 特异度很高，会把卡里 strong/h4/b 压成 13.5px 粗体——卡里只用 span/div，选择器都带 .koi-status 前缀。测试 src/koiStatusV501.test.tsx（8 条）。截图（无头 Chromium，iPhone 390×844，真 App 里编辑霍烬一条带 <status> 的消息）：/workspace/work/rec0101/v501-preview.png、v501-frame1~3.png（锦鲤在动）、v501-settings.png。要她真机看：iPhone 上锦鲤 / 波光顺不顺、会不会卡（多条消息都带卡时）；锦鲤游过字时挡不挡读；她常用角色的状态栏字段归类对不对（哪些字段被当成「其余」小字）；想不想要状态栏放在正文下面。
  v500. 她真机（2027-01-01 10:23）：群「小群～戏外小手机（17）」她说一句只一个人回就冷场，整体卡（输入、滚动）。①冷场根因 = v492 接力裁判兜底「顺嘴补一句」只有 0.32×0.6^(n-1)：上一条没点名 / 没问句 / 话题不沾边时，她一句话约七成只换来一个人回（v417 第一条后 0.72 有人接）。不是 v497–v499 改坏的、没有抛错中断、没有跨年日期判断问题（群聊接话逻辑不看日期）。改 src/phoneRelayJudge.ts：她刚说完、才一个人接过（linesSinceUser=1）→ 0.75 有人再接；之后 relayFillerChance = 0.62×0.72^(n-1)；话题相关 0.5→0.7；点名 / 拌嘴 / 问她就停 / 上限不变。模拟 2000 次纯闲聊平均每句 >2 人接。②卡顿：v498 paste/beforeinput 监听和 v499 唤醒补全在无头 Chromium 4× 降速下测不出回归（静置 / 打字 / 滚动 / 流式和 v496 一样）。能测出来的是 v498 粘贴表情把 ≤1MB 原动图存进每条消息 sticker.anim：聊天记录整份写 IndexedDB（流式时每 0.8 秒一次）都要结构化克隆这些图——2000 条 + 40 张粘贴动图：流式 3 秒长任务 52→1051ms、单次写库同步 5→282ms。改：新 src/stickerAnims.ts，原动图按全文哈希去重存单独键 weijing.stickerAnims（加进 DURABLE_KEYS，进备份 / 云备份 / 恢复），消息只留 sticker.animRef；PhoneStickerView 用 useStickerAnim 读（读到前显示静图）；长按「添加」认 animRef；启动 persistenceReady 后 extractInlineAnims 把旧消息的大 anim 搬过去（存成功才替换）。搬完同样数据：长任务 67ms、写库 15ms。她的卡是不是这个原因没法确认（要看她群里粘贴过多少动图），没真机。测试 src/groupLivelyV500.test.ts。weijing.stickerAnims 只增不删（以后可按引用清理）。role-wake 09:13 的 2027-01-01-followup-once：/sync /inbox /proactive 处理没改，只是问模型后重读 KV 再追加收件箱、追问 id 改成 f.id:c1（App 按 wakeId 去重），/health 确认线上是这版。
  v498. 😊 表情像微信一样（她录屏：微信输入法点推荐表情直接发，长按 → 添加 →「已添加表情」）。①粘贴进来的图不再弹 PhonePasteSheet（组件还在 PhoneStickerPanel.tsx，没人用了），sendPastedStickers 一步当表情发（缩图 PASTE_STILL_SIDE + ≤1MB 动图留 anim，不存收藏，输入框字不动，多张最多 9 张依次发）；入口：textarea onPaste（files/items + HTML 里内嵌 data:/blob: 的 <img>，纯文字为空才接）、原生 beforeinput（insertFromPaste/ReplacementText/Drop 带 dataTransfer，800ms 内跟 paste 去重）、😊 面板「粘贴」按钮（clipboard.read，image/* 或 text/html 内嵌图）。第一次直发弹一次提示（localStorage weijing.pasteStickerTip）：长按可添加、想当照片发用「＋」→ 相册。②长按菜单最前加「添加 / 已添加」：stickerToCollect（phoneStickers.ts）——粘贴发的存 anim 优先否则缩图；库里那张 / 同图 / 角色发的库里表情 = 已添加；内置 Noto、普通文字不出。collectPhoneSticker 存进库（名字「表情N」，dataUrl 去重），toast「已添加表情」。测试 src/phoneStickerPasteV498.test.ts（10 条），phoneStickersV413 改成不该有 PhonePasteSheet。iOS 第三方键盘不能直接往网页塞图：微信输入法点表情多半是复制到剪贴板，要她在输入框长按「粘贴」（或 😊 面板「粘贴」）才进来——网页收不到「点了就发」那一下。要她真机看：粘贴后是不是一步发出、动图会不会动、长按「添加」后表情面板里有没有。
  v497. 📢 论坛 ↔ 小手机打通（她：群里秦放问「又在论坛搞什么」，其实他评论过）。新 src/forumSync.ts + 测试 src/forumSyncV497.test.ts（15 条）。①动态段 buildForumLiveNote 替换旧 buildForumRecapNote（旧的 3 天 4 帖、不标你，函数还在没人调）：只带**创建 24 小时内**的帖（她明确不要 48h），帖内也只留 24h 内的评论；她的帖优先，最多 3 帖、每帖 4 条评论（先留说话人自己的、再本群成员的），标题 20 / 正文 50 / 评论 36 字截断，总长封顶 720 字（常见 1 帖 4 评 ≈ 300–400 字）；说话人自己的帖 / 评论标（你）。群聊和私聊都带（在 realWorld 段里，原来 recap 的位置）。②她（本人或身份）在论坛发新帖 → Forum onUserPost → App noticeForumPost：往对应群插灰字「📢 X 在论坛发了新帖《…》」（phoneNotice + 新字段 phoneForumPost{threadId}，不发模型请求）；本人发 → 所有没关同步的小手机群，身份发 → 有这个身份（id 或名字）的群，匿名 → 「有人匿名」；mergeMuteLines 认 phoneForumPost（一轮进行中插的不被覆盖）。forumFreshThreadIds：最后一条真正的角色回复之后的论坛灰字 → 动态段里标「🆕新帖（刚发，群里还没人接）」，有人回过就不再标。③论坛发帖「谁来发」可选「XX（我的其他身份）」（forumAltChoices：所有群的身份按名字去重）：帖子存 altId/altName/altAvatar，authorId 仍 FORUM_USER；forumOpName 统一楼主名（列表、帖子页、回复引用、举报 / 投诉、存记忆、分享卡、盖楼提示词都用身份名；盖楼提示词加一句「楼主是另一位真人网友，不是周惟惟」；身份帖里她本人回帖不标楼主）。④超过 24 小时的帖 / 评论进语义召回：forumMemoryChunks（最近更新的 120 帖、每帖 20 楼，key forum:<帖id> 稳定，按行切单元只补嵌新行，namespace 'forum' 全局一份向量）→ semanticRuntime 新 extraChunks（同一次查询向量、同一个 3 秒超时，不另开请求）→ renderForumRecall（≥0.55 分、最多 2 帖、≤520 字，标（你））拼进 semanticRecall。语义召回本身要她在设置里开着才有。⑤群设置新开关「论坛动态同步」（phone.forumSyncOff，默认开），关了不插灰字、不带动态段和旧帖召回。要她真机看：发帖后群里灰字位置 / 文案；下一次群回复是不是有人自然提新帖、秦放是不是知道自己评论过；身份发帖在论坛里显示身份头像 + 名字，角色回帖有没有叫成周惟惟；开着语义召回时聊到旧帖能不能想起来。
  v496. 🧧 迁移清理：v495 之前撤回的金币红包，红包对象没跟着收回（localStorage weijing.phoneRedPackets 里还在，buildRedPacketNote 规则段带着「周惟惟发的红包「祝福语」」）。src/phoneRecall.ts 新 sweepRecalledRedPackets(list, conversations)：只看她本人（fromId 'user'）/ 身份（'alt-…'）发的红包；聊天里有撤回过的消息，且这个红包在聊天里没有还活着的对应消息（按 发送人+金额+个数+祝福语 计数配对，多出来的才收，先收早的），且发红包时间 ≤ 最晚一次撤回时间 → withdrawRedPacket（没人抢删掉，抢过的份数收成已抢人数 = 结束）。角色发的红包、消息还在的、没撤回过的聊天都不动；幂等（JSON 比较，没变不写）。App：useEffect 依赖 recallSweepConversationId（进小手机聊天页的会话 id），第一次跑（App 启动）扫全部小手机聊天，之后每次进小手机聊天只扫这一个。测试 src/phoneRecallPacketSweepV496.test.ts（6 条）；phoneAltCardsV495 的更新卡测试改成认 UPDATE_HISTORY 里的 v495。要她真机看：之前撤回过红包的群，打开后群友还提不提那个红包 / 祝福语。
  v495. 🎭 小手机群用「其他身份」（浮动圆点蓝圈）时，红包 / 转账 / 礼物（从这个群聊天页「＋」送的）/ 外卖 / 拍一拍都以身份名义发（她真机：刘雯发红包显示成「🧧 周惟惟 发了…｜见面礼，来自雯姐」露馅）。src/phoneAlts.ts 新 phoneCardSender(phone, userName) → {alt, name, fields}（私聊 / 没选身份 = 本人、字段空）；phoneAltMessageFields(alt, {avatar:true}) 多存 altAvatar（Message 加 altAvatar，只这类卡片消息存；phoneAltOf 删了身份也用它当头像）。红包 fromId = 身份 id（第 N 个按身份分开数）、fromName = 身份名 → 卡片 / 抢红包结果 / 手气最佳 / 规则段都是身份名；她本人钱包逻辑不变（她发红包本来就不扣、转账只给对方加、外卖照旧 chargeTakeout('user')），提示词里不提钱从哪来。转账规则 TRANSFER_NOTE(userName, othersToo)：群里有身份时改成「💸 A 转账给 B 就是 A 转的、谢 A」，没身份逐字照旧。礼物：记录加 fromAlt，buildPhoneGiftMemoryNote 不把它算到她头上（另列「群里其他真人用户送你的礼物」），反应提示用 phoneGiftReactionPrompt(…, fromAlt)。外卖送到私下说明用 order.fromName。游戏 / 谁是卧底 / 锄大地 / 投票 / 小剧场照旧本人；音乐是播放状态不是消息，没动（v489 列的位置 / 名片功能不存在）。撤回：本来就不进请求（phonePromptHistory 只留【X撤回了一条消息】，署发送时的身份名）；新补：撤回红包同时收回红包（withdrawRedPacket：没人抢整个删，抢过的到此为止），不然规则段还会带着它的留言；「重新编辑」走 phoneRecallEditableText，只回填祝福语 / 转账留言 / 礼物附言 / 外卖备注，去掉「🧧 某某 发了…」那行。测试 src/phoneAltCardsV495.test.ts（13 条）；updateCardV494 测试改成只认格式。要她真机看：刘雯发红包 / 转账后气泡是不是身份头像 + 浅蓝 + 名字；群友抢红包、道谢叫不叫「雯姐 / 刘雯」；撤回后「重新编辑」只出祝福语。
  v494. 📝「应用更新」卡变短：只显示「当前版本：v494 · 2026.12.30」+ 显眼一行「📱 小手机私聊 ••• → 聊天信息 → 查 TA 的手机」+「更新说明变短了，旧的收进『更早的更新』」；v493–v468 的原文搬进 App.tsx 常量 UPDATE_HISTORY（[版本, 文字]，一版一行），用 <details className="update-history"> 默认折叠（summary「更早的更新 ▸/▾」，CSS 在 navigation-shell.css .update-notes/.update-history，展开最高 46vh 内滚）。测试 src/updateCardV494.test.ts。要她真机看：折叠能不能点开、展开后滚动顺不顺。
  v493. 📱 小手机私聊「查 TA 的手机」（参考猫箱「查Ta手机」、筑梦岛「Ta的手机」）。入口：私聊右上 ••• → 聊天信息 →「📱 查 XX 的手机」（PhoneChatInfo onPeek，群聊没有；独立人格窗口没加入口）。界面 src/PhonePeek.tsx + src/phone-peek.css（z-index 46，在聊天信息 45 之上；仿微信浅灰；不用毛玻璃）：桌面 = 头像 + 名字 + 锁屏签名 + 6 个 App 格子（备忘录 / 搜索记录 / 购物车（购物车 + 订单）/ 相册（只文字描述，渐变色块）/ 微信（会话列表 → 气泡，TA 自己在右绿泡）/ 最近通话（未接红字）），右上 ↻ 重新生成，下面「让 XX 知道我查过」开关（默认关）。纯函数 src/phonePeek.ts（解析容错：去 <think>/围栏、取配平 {…}、截断补括号、尾逗号/注释/全角引号/单引号键、中英键名、字符串聊天行；缓存 / 开关 / pending；提示词；渠道键；失败文案）+ 测试 src/phonePeekV493.test.ts（16 条）。生成 App.generatePhonePeek：一次非流式请求，用这段私聊的 conversationApiFor 渠道/模型，temperature .9，maxTokens max(2400, min(设置,4000))，读不出 JSON 再试一次（顺序）；提示词只带 TA 的简介（描述 360 字 + 性格 140 字）、绑的戏摘要 + 角色记忆/长期记忆（共 ≤900 字）、私聊较早摘要、最近私聊 30 条、TA 在的最近 2 个群各 16 条、联系人（群友名 + 一句简介，≤10 人），大输入测试压在 1 万字内；要求活人感、1–2 个 secret 彩蛋（分寸按关系）、不违背人设和已发生剧情、聊天对象优先用群友。缓存：localStorage weijing.phonePeek {byChar:{角色id:{data,at,model}}, tell, pending}（weijing. 开头 → 自动进本机完整备份和云备份），24 小时内再打开直接看，过期或没有就打开时自动生成。不加并发：generateAssistant 前后登记 busyChannelsRef（peekChannelKey = 地址 + key 末 10 位），查手机生成前这条渠道或这段私聊在回复就显示「XX正在回消息，等回完再偷偷解锁…」每 0.8 秒看一次（最多等 4 分钟）；失败显示「没打开（原因｜原文）」+ 重试。「让 TA 知道」：开着时她点开的 App 记进 pending（关掉 / 刷新 = 作废，2 天过期），TA 下次在私聊里回她（runPhoneTurn dm、非主动私聊）时 phonePeekAwareNote 拼进 phoneNudge（请求尾巴的 system，不进开头 system、不存、不破坏缓存），挑带 secret 的那条当「看到了什么」；回复成功后清掉。要她真机看：入口位置；生成要多久、内容像不像活人 / 彩蛋分寸；JSON 会不会常读不出（看括号里的原文）；开关开着翻完再私聊，TA 的反应自不自然。没做：查手机生成期间她要是发私聊，正经回复不会等查手机（只是查手机等回复）；独立人格窗口入口没加。
  v492. 🏃 小手机群聊「接力裁判」（纯规则，不加请求、不加 token；思路借鉴潮汐小镇 Tide Town 的 banter/add_on/answer/stop，PolyForm 非商用，只借思路、代码自写）。src/phoneRelayJudge.ts（纯函数 judgeNextSpeaker / readRelaySettings / relayHistoryFrom）+ 测试 src/phoneRelayJudgeV492.test.ts（21 条）。只替换 runPhoneTurn 里「排好的人说完了、还有没有人接」那一步（原 v417 pickNextPhoneSpeaker）；@ 的人 / 引用 / 群友 @ 群友（queueSummons）/ 游戏 order / 谁是卧底 / 小剧场（小剧场里仍用 v417 挑法）都不动。规则顺序：①上一条点名（含三字名后两字）：带刺 → banter「X刚怼了你」，问句 → answer「X刚点名问你」，否则 answer「X刚提到了你」；②没点名但对着「你」、前一条是另一个群友 A → A 回嘴（A→B→A）；③问她（含马甲名）+ 问句 → 停，话筒交还她；④问大家 → 挑最近活跃、这轮说得少的 answer；⑤她这串叫到 / @ / 引用、还没开口的 → answer；⑥话题相关（与某人自己最近一句共享 ≥2 双字词）→ add_on；⑦都没有 → 小概率顺嘴补一句（0.32×0.6^(条数-1)）。拌嘴：同两人来回第 3 条起 ×0.7^(n-1)，满 4 条（A B A B）这两人不再接；非强信号 ×0.85^(条数-1)。本轮背景（为什么轮到他）走 phoneTurnNudge → phoneNudge（请求尾巴的 system / 续聊 user，不进开头 system、不存、不破坏缓存）。群设置（群聊信息 → 群设置 / 编辑群）新增「接力裁判」开关（phone.relayOff，默认开）+「接力上限」步进器 2–12（phone.relayMax，默认 6；这一轮群友已说满 N 条就不再接力，@ 到的人不受限）。另：她发表情现在也会打断正在进行的一轮（以前只有文字/图片打断）。要她真机看：会不会太安静（规则版只在有理由时接）或太吵；拌嘴是不是像 A→B→A；问她之后大家是不是真的停下等她；群设置里开关和 －/＋ 位置。
  v491. 🩹 她真机：进小手机群 → 聊天信息，页面来回跳、点成员模型没反应、返回回不去。根因（无头 Chromium 复现）：v490 <PhoneAltFloat key={activeConversation.id}> 和同级 <PhoneChatInfo key={activeConversation.id}> 重复 key，群里有「其他身份」+ 聊天信息开着 + App 重画（流式回复）时 React 每次多叠一层聊天信息（12 秒叠到 11 层），点的是旧层。修：两个 key 加前缀（chat-info- / alt-float-），聊天信息开着时不画圆点；另 4 个按 page 互斥的子页 key 也加前缀；sameAltFloatBounds（<0.5px 不 setState）挪到 phoneAlts.ts。看头像（v482 refreshAvatarLooks）改成这条回复结束后 1.5 秒再跑，不再跟正经回复同时打同一个渠道。测试 src/phoneInfoDupKeyV491.test.tsx（TS AST 扫全部 .tsx 同级重复 key）。「渠道连不上」未能定位到代码原因（chatApi 自 v339 没动、请求格式和顾祁砚一样是 chat/completions + Bearer + stream），要她点开那条灰字看括号里的原因。
  v490. 🫧 切换身份改成浮动小圆点（她嫌 v489 输入框左边 42px 头像挤输入框）：输入框头像和 padding-left 42px 删了（输入框恢复原宽，占位符照旧「以「XX」的身份说点什么……」）。新 PhoneAltFloat（src/PhoneAlts.tsx，memo，位置/菜单/拖动状态都在组件里，不进 App useState，chatRowsMemoV488 不受影响；纯计算 altFloatPlace/Clamp/Snap/IsDrag/MenuPlacement/readAltFloatPos 在 src/phoneAlts.ts；样式单独 src/phone-altfloat.css，因为 phone-wechat.css 有「不用毛玻璃」测试）：只在小手机群聊且有 ≥1 个身份时出现；40px 半透明毛玻璃圆，显示当前身份头像（本人＝小手机头像，没头像「我」字），用马甲时蓝圈；默认贴右边、可用高度 72% 处；可用区域 = 聊天页左右 × 顶栏下沿+12 ~ min(输入框上沿, visualViewport 底)-12，resize / vv resize+scroll / 输入框 ResizeObserver / 每 1.2s 重量；按住移动 >6px 才算拖、跟手、松手吸最近左右边，存 localStorage wj.phoneAltFloat {side, ratio}（全局一个）；单击弹菜单（往屏幕内侧开，下半往上开），本人 + 各身份、当前打勾，点外面关；z-index 41（顶栏 36 之上、聊天信息 45 / 弹层 130+ 之下）。App：setPhoneSpeakingAs 改 useCallback、phoneAltsHere useMemo、pickPhoneAltHere 稳定回调。测试 src/phoneAltFloatV490.test.tsx（17 条），phoneAltsV489 的输入框头像断言改成浮动点。要她真机看：圆点位置会不会挡消息 / 挡「↓」跳转按钮；拖起来跟不跟手、会不会误触成点击或带动页面滚动；键盘弹起时圆点是不是还在输入框上方；菜单开的方向；蓝圈明不明显。
  v489. 🎭 小手机群「我的其他身份」（真人马甲，src/phoneAlts.ts 逻辑+提示词、src/PhoneAlts.tsx 界面；数据 conv.phone.alts / speakingAs / altsGone，消息 asAlt + altName）：••• 聊天信息 →「我的其他身份」新建（名字必填、头像可选压成 128 方图、性别 男/女/不填、简介）→ 输入框左边出现小头像，点开选「本人 / 某身份」，占位符变「以「XX」的身份说点什么……」。马甲消息在右边、浅蓝气泡、气泡上方小字名字。提示词：马甲那条署【XX｜群里另一位真人用户的发言】，system 加【群里的真人用户】段（名字、性别、简介，说是不同的真人、别把她的关系/记忆套过去、可以有真实情绪）；回谁 / 被 @ 重请用最后发言人的名字；记忆提炼、上下文压缩、私聊看群、长剧情戏外近况、人格窗口、撤回灰字、踢人/愿望/弹幕/锄大地闲聊都署马甲名（带「（真人群友）」）；表情回应、「离开多久」只认她本人那条。游戏 / 谁是卧底 / 外卖 / 拍一拍 / 小剧场窗口里说话都还是她本人。要她真机看：输入框左边头像会不会挡字、菜单向上弹位置；角色对男性朋友的反应自不自然、会不会叫错名字或猜出是她；删身份后历史名字头像还在。
  v488. ⚡ 小手机提速（她说点心声会延迟、画面有点卡）：消息列表改成 useMemo（App 里除 15 个列表外 UI 状态以外的全部 useState 当依赖，src/chatRowsMemoV488.test.ts 核对新加状态必须二选一登记）；滚动时 setChatJump 值不变不 set；桌宠溜达不再通知 App（拖动松手才存位置）+ Pet memo；countConversationStats 改循环；stripLeadingSpeakerLabels 正则缓存。无头 Chromium 4× 降速、5212 条/17 人群：点心声 23.5→8.9ms、关 24→6.4ms、每次 App 重画 ~14→~3ms、打字每键 37→21ms、滚动 40 步 App 重画 41→6 次、静置 10 秒 1→0 次。要她真机看：点心声是不是立刻出、滚动/打字顺不顺、新消息/流式/表情/回应/小剧场卡片还会不会正常刷新。
  v469. 🃏 小手机群聊「锄大地」（src/bigTwo.ts 规则+bot、PhoneBigTwo.tsx 牌桌、phone-bigtwo.css；状态存 conv.phone.bigTwo）：群聊「＋」→ 锄大地 → 挑 3 个群友 → 发牌开打。要她真机看：① 牌桌在 iPhone 竖屏上手牌 13 张叠放能不能点准、选中上移明不明显、四个按钮（理牌/提示/不要/出牌）够不够大；② 方块 3 先出（第一手不带会提示）、跟牌张数/大小判断对不对（A2345、23456 当最小顺子，10JQKA 最大普通顺子，JQKA2 不算顺子）；③ 群友出牌节奏（约 1–1.7 秒一手）、会不会乱出；④ 开局、有人出铁支/同花顺、带 2 的大牌、报单、清台闲聊、结束时群友会不会说一两句、说得像不像打牌，围观的有没有乱猜别人手牌，会不会太吵/太费钱；⑤「收起」回群聊后顶上横幅、点横幅回牌桌、刷新后能不能接着打；⑥ 打完群里灰字战报「谁赢、剩几张」+ 大家聊一句；「散局」要点两下；「再来一局」同一桌重发。
  v465. 她 v464 点上传在「正在整理数据…」被 iOS 杀（collectBackupData 整库快照 + 双份 stringify）。改流式：cloudSync.backupPieces 逐键读（localStorage → durableKeys/durableGet → App 内存同名优先 → 胶片图逐角色），jsonPieces 只拆到第 4 层、输出与 JSON.stringify 一致，ChunkWriter 满 3M 字就 PUT；本机导出 backupFileParts 同一流式进 Blob。恢复仍是整份拼回再 restoreBackupData（大数据恢复可能也吃内存，未改）。
  v464. ☁️ 云备份（应用设置，完整备份卡下面，CloudBackupCard + cloudSync.ts）：QQ 邮箱验证码登录（Worker weijing-sync @ sync.zhouweiweihome.top，源码在沙盒 /workspace/work/weijing-sync，KV WEIJING_SYNC fe8e0bed…，Email Routing send_email 只能发到 69105354@qq.com），按键分块 ≤3M 字现切现传，云端留 5 份，可恢复/删除，凭证在 localStorage wjcloud.*（不进备份）。本机导出改成 Blob 分段（不再 stringify(null,2)），防 iOS 内存杀。看：登录、上传进度、恢复是否完整。
  v463. 头像挡第一条消息（她截图，山河）：头像缩 42px，人格窗口消息列表顶部 108px，山河顶栏虚线挪到 76px；名字胶囊磨砂半透明（白 .46 + blur 12）。
  v462. 独立人格窗口顶栏：中间换成 TA 的 46px 圆头像 + 压在下沿的名字胶囊（照她给的裴屿截图），点一下打开设置首页，暂停时名字前 🌙；原来顶栏的精力/困意状态胶囊拿掉，两条小进度 + 他那句话挪到「TA 的小天地」→ 身体状态开关下面。人格窗口里 白笺通讯/雾白来信/雾蓝长笺/浅灰信笺/磨砂信笺/奶油墨绿/山河 的每条消息档案头不再显示头像（只留名字，CSS 在 persona-window.css 末尾），主聊天不变。看：头像会不会挡第一条消息、刘海下位置对不对、哪些主题她还想去头像。
  v461. 小剧场中途加人 / @ 人：窗口输入框上面一排——台上不止一人时是「@名字」小胶囊（点一下把「@名字 」插到她这段最前面；框里打 @ 也会弹选人），最右「＋ 加人」→ 面板：台上（可「请下台」，至少留一个）/ 台下（点一下拉上场，台上最多 5 个）。拉上来的人有没有先「入场」再接戏、灰字「X 上场了」对不对；@ 谁是不是那个人先接（之后别人可能接着演）。
  v458. 小剧场输入框：写长一点 / ✦ 帮答填一大段时框会不会跟着长（最多键盘上方约四成，再多框里滚）、多行变圆角矩形、✦ 和「说」贴在框底；超过三行右上角 ⤢ → 铺满窗口的大编辑框（「完成」回来、「说」直接发），键盘开着时大编辑框底边是不是贴键盘；框长高时故事最后一段有没有被挡。
  v457. 小剧场窗口：每段名字旁有没有 30px 圆头像（演员左、她右、她那张是小手机身份的头像）；点演员头像能不能弹出这段的心声卡（有心声的头像右上角一粒暖棕小点，没心声点了不弹）；演员是不是真的还在写 [心声]、写得俏皮一点；输入框左边 ✦ 点一下 → 闪烁 → 草稿填进输入框（不自动发）、写得像她这一段戏（第三人称动作 + 引号对白），失败时输入框上面一行小字。
  v456. 小剧场场景卡：新开一场时，演员第一条开头有没有写三行场景栏（时间：/地点：/环境：），窗口里是不是排成一张跟正文剧情开头一样的卡（左边竖线、THEATER · SCENE 小字、三行）；转场（换地方 / 过一夜）有没有再出一张；正在演的老场次一打开最上面有没有一张（按当前时间地点，没环境就两行）；顶上 🕰 · 📍 点开能不能写环境；群里「在群里展开」后那条消息开头有没有残留场景栏行（带环境的应该剥掉）。
  v455. 小剧场窗口：米白底看着舒不舒服、对白褐红字够不够清楚；顶上 iPhone 时间/电量是不是白字看不见（black-translucent 状态栏字色由 iOS 定，没法从网页改，真机看）；每段名字（他左上、她整块靠右 + 右边蓝灰线）；场景栏一开窗口有没有自动补上（老的那场应该是「🕰 周末 · 📍 雪山」之类）、演员下一条会不会写【场景】把它改成具体的；点场景栏 → 小框改时间地点；失败那段「X这段没写出来 · 重新生成」、最后一段末尾「↻ 重新生成」点一下就重写（换模型后）。
  v454. 小剧场窗口：开演后是不是直接进全屏深色窗口；戏是不是像小说一段段（旁白 / 引号对白分段、同一个人连着的几条并成一段、她的话左边一道蓝线 + 名字）；顶上 ✕ 回群里后横幅 / 群里那张「🎭 小剧场 · N 段 · 点开看」卡能不能点回来；「弹幕 开/关」；「落幕」确认框；场景栏 🕰 时间 · 📍 地点 演员转场后会不会自己变；窗口底下输入框键盘弹起时会不会被挡（iPhone）、发出去是不是马上有人接；演员是不是真的写成一整段（不再一句一行）。落幕后卡片「点开重看」。
  v453. 小手机群聊「小剧场」：群「＋」→ 小剧场（或 愿望板点一条 →「🎭 演这个」）→ 挑 1–3 人、写番外背景 → 开演：顶栏下面那条横幅对不对、开演后演员是不是先开场、只有演员说话（@ 台下的人没反应、也没有禁言灰字）、戏里的（动作）是不是以小灰字出现在气泡之间；台下弹幕多久飘一次、会不会太吵 / 挡字，横幅点开里「台下弹幕」开关；落幕后灰字、愿望是不是变「完成」、其他人能不能自然聊起刚才的戏。开演面板的输入框键盘弹起时会不会被挡（iPhone）。
  v452. 小手机撤回：长按自己的消息（文字 / 图片 / 表情）→「撤回」→ 原地灰字「你撤回了一条消息」，文字还有「重新编辑」；长按图片现在也能弹菜单（以前图片没 data-pwx-mid，长按没反应）；群友之后只说/只看到【周惟惟撤回了一条消息】。
  v436. 小手机客串近况：她在戏外群里问「虞山行去谢聿衡那客串」时，谢聿衡/虞山行是不是都知道（谢聿衡知道有人来他戏里、虞山行知道自己在别人戏里客串、不跟他自己的戏混）；私聊同样。
  v435. 小手机聊天信息里直接改模型：群聊「群聊模型」（跟各成员 / 全员统一）+ 每人一行「模型 · 渠道 [单独/主聊天/群统一/兜底]」，点开先选渠道、再「获取模型」挑；私聊一行「模型」。她要确认：多渠道下拉、获取模型在 iPhone 上顺不顺；改完那个人回话是不是真换了模型。
  v434. 换模型后剧情美化卡：新模型漏写 <film>、尾部直接写「歌：/幕：/题：/人：/心声：」裸行时卡片能不能出来；开头直接写「时间：/地点：/环境：」的场景栏有没有套上卡的场景样式（她那张「LINJIANG · SCENE」卡要真机确认）。
  v433. 群剧情拉客串：群聊设置 →「成员」下面「拉客串」→ 拉虞山行这类别的世界观的人进「谢聿衡(二)」，写背景；@ 他时他是不是按本剧身份开口、记不记得他自己以往的事；谢聿衡/苏苒是不是只在聊到交集时才想起和他在别处的事。
  v432. 一对一长剧情拉客串（••• → 拉客串）。
  00000000. 幕后手记私聊字号（v430）：他的回复和（括号）动作行是不是跟手记正文一样大、行距一样。
  0000000. 幕后手记（v429）：她纠正过谢聿衡「苏苒是独立卡」之后，新写的手记还会不会再说「你演苏苒」；白天的手记还会不会说「大半夜」。
  000000. 小手机聊天信息（v420）：积分榜没了；成员头像下面一直有「已移出（留置区）」，空的时候写「暂无。点成员头像 → 移出群聊」——她找不找得到、点成员能不能看到禁言框最下面的「移出群聊」。
  00000. 小手机群聊移出 + 留置区（v419）：点群友头像 → 卡片「移出群聊」（或 聊天信息 → 点成员 → 禁言框下面「移出群聊」）→ 理由 → 群里灰字对不对、人数有没有 -1；被移出的人是不是一句都不说；App 开着时大约 5 分钟后他会不会在群里出一张「申请重新入群」卡；同意 / 拒绝的灰字；聊天信息 →「已移出（留置区）」里拉回群 / 彻底删除；••• 上的小红点会不会太显眼。
  0000. 小手机群聊禁言（v418）：点群友头像 → 卡片「禁言」→ 选时长 + 理由 → 群里那行灰字对不对；禁言中的人是不是真的一句都不说（@ 他、@所有人、别人 @ 他都不回）；其他人会不会自然拿这事起哄；到点有没有自动出「…的禁言已到期」；头像角上的 🔇 会不会太显眼。
  000. 小手机群聊放开（v417）：不 @ 时是不是像真群（有时没人接、有时几个人接连插嘴、互相聊）；会不会太吵 / 聊太久；人和人之间那一下停顿合不合适；@所有人 是不是每个人都回。
  00. 小手机 @（v416）：群里只发 @谢聿衡（选人框 / 长按头像 / 手打）→ 不留气泡、谢聿衡 3 秒内开始回、接的是刚才的话；@ 加一句话 → 气泡里带 @谢聿衡、只有他回。
  0. 小手机聊天背景（v415）：iPhone 上「从相册选择」能不能弹出相册、选完是不是马上换上；深色图上名字/时间看不看得清；调暗滑条拖起来顺不顺；键盘弹出时背景会不会跳。
  1. 小手机连发（v414）：连发 3 秒合不合适；长按群友头像 @TA 会不会冒系统菜单。
  2. 小手机表情包（v413）：动图在 iPhone 上会不会动、粘贴会不会触发、相册选 GIF 是不是被转成 JPEG。
  3. 小手机微信样式（v412）、工坊窗口 / 工坊助手（v399）——见下面旧记录。
- 历史遗留：谢聿衡世界书/正则核对；role-wake 要她本人 `cd role-wake && npx wrangler deploy`；zhouweiweihome.top 实名/授权过期；群聊绑定的回收站长对话待确认；每日自动本机备份她没答复。

## 改动记录 · v505（2027-01-01 CST，Hark）
- 外卖右上角小窗（照顾祁砚任务卡）+ 阶段灰字 + 送达没签收醒目提醒 + 小窗里一键确认收货；细节见「当前状态」v505。文件：src/phoneTakeout.ts、src/PhoneTakeout.tsx、src/App.tsx、src/index.css、src/phoneTakeoutPinV505.test.tsx。

## 改动记录 · v504（2027-01-01 CST，Hark）
- 签到每人每天（北京时间）最多一次：模型照着历史抄的「📋 今日签到 +10」吞掉不显示不加分，请求历史不带签到行，规则段不再提签到，会话内今天已签也不再签，旧快照写回不冲掉今天已签。详见「当前状态」v504。全量 2006 测试过、tsc/build 过、没真机。

## 改动记录 · v503（2027-01-01 CST，Hark）
- 群里她说话绝不静默：第一个人回 [不接话] / 只写心声 / 只有思考块时再请一次、再换人（最多 2 次），还没人就补可点重试灰字（任何 0 回复都补，不只报错；中途抛错也补）；模板式嘱咐拦截（一人一条最多一句，前面有人嘱咐过后面的人不许再嘱咐，她吐槽模板时这一轮不许嘱咐、要接住吐槽）+ 群规则加一条。详见「当前状态」v503。全量 1998 测试过、tsc/build 过、没真机。

## 改动记录 · v502（2027-01-01 CST，Hark）
- 群里带粘贴表情不回：渠道不收图自动去图重试、一人失败后面继续、静音群 / 私聊也出可点重试灰字、点灰字重跑、连发等上一轮最多约 25 秒、粘贴表情走 sendPhoneStickerRef。详见「当前状态」v502。

## 改动记录 · v501（2027-01-01 CST，Hark）
v501：状态栏可选新样式「睡莲游鲤」（湖面水墨底、远山倒影、波光涟漪、绕字游的锦鲤；读状态栏里的时间/地点/天气/好感/状态/在场人物/心声，缺哪块不显示），在 ••• → 显示与回复 → 状态栏样式，默认仍角色卡原样。全量 1971 测试过、tsc/build 过、没真机。

## 改动记录 · v500（2027-01-01 CST，Hark）
v500：群里她说一句不再一个人回完就冷场（接力裁判兜底接话 0.32→她刚说完 0.75、之后 0.62 递减）；粘贴表情的原动图挪出聊天记录单独存（旧的启动时搬），写库不再拖着大图；三个写死 2026 年日期的测试钉住时间。全量测试过、tsc/build 过、没真机。

## 改动记录 · v498（2026-12-31 CST，Hark）
v498：小手机粘贴的图（微信输入法点的表情 / 复制的表情）直接当表情发，不再弹选择单；长按聊天里的表情多了「添加」，存进自己的表情，toast「已添加表情」。全量 1948 测试过、tsc/build 过、没真机。

## 改动记录 · v497（2026-12-31 CST，Hark）
v497：论坛和小手机群聊 / 私聊打通——提示词带最近 24 小时论坛动态（她的帖 + 谁评论了什么，标你自己的）；她发新帖群里插灰字提醒、下一次群回复标 🆕（不额外请求）；论坛可用其他身份发帖；超过 24 小时的旧帖走语义召回；群设置「论坛动态同步」开关。全量 1938 测试过、tsc/build 过、没真机。

## 改动记录 · v496（2026-12-30 CST，Hark）
v496：迁移清理 v495 之前撤回的红包——App 启动 / 进小手机聊天时扫一遍，消息已撤回的红包按 v495 撤回逻辑收回（没人抢删掉，抢过的结束），规则段不再带发送人和祝福语。全量 1923 测试过、tsc/build 过、没真机。

## 改动记录 · v495（2026-12-30 CST，Hark）
v495：小手机群「其他身份」发红包 / 转账 / 礼物 / 外卖 / 拍一拍改用身份名义（显示、存储、提示词都不再出现周惟惟）；撤回红包连红包一起收回，「重新编辑」只回填自己写的祝福语。全量 1917 测试过、tsc/build 过、没真机。

## 改动记录 · v494（2026-12-30 CST，Hark）
v494：设置页「应用更新」卡说明变短，旧版本收进默认折叠的「更早的更新」（文字原样保留，一版一行）。别的功能没动。全量 1904 测试过、tsc/build 过、没真机。

## 改动记录 · v493（2026-12-30 CST，Hark）
v493：小手机私聊「查 TA 的手机」（备忘录 / 搜索 / 购物 / 相册 / 微信 / 通话，一次请求生成、按角色缓存 24 小时、↻ 重生成、「让 TA 知道我查过」走请求尾巴）。全量 1901 测试过、tsc/build 过、没真机（只有无头 Chromium 静态截图 /workspace/work/ww493/home.png）。

## 改动记录 · v492（2026-12-30 CST，Hark）
v492：小手机群聊接力裁判（纯规则版）+ 群设置开关 / 接力上限；表情也能打断一轮。全量 1885 测试过、tsc/build 过、没真机。

## 改动记录 · v491（2026-12-30 CST，Hark）
v491 已推 main：修 v490 同级重复 key 导致小手机聊天信息叠层 / 点不动 / 返回不了；看头像挪到回复之后。全量 1864 测试过、tsc/build 过、没真机。

## 改动记录 · v490（2026-12-30 CST，Hark）
v490 已推 main：切换身份从输入框左边头像改成屏幕边上的可拖浮动小圆点（详见上面「当前状态」v490）。全量 1857 测试过、tsc/build 过、没真机。

## 交接给顾琛（2026-12-26 晚 · v461）
v461 已推 main（lint 0 error、全量 1708 测试过（4 shard 225 个文件）、build 过；没真机）。
- 她要：小剧场演到一半能加人；能 @ 某个演员让 TA 接。
- 加人 / 下台：phoneTheater.ts 新 THEATER_LIVE_MAX_CAST = 5（开演面板 THEATER_MAX_CAST 还是 3）、addTheaterCast / removeTheaterCast（至少留一个）、PhoneTheater.entered（id → 上场灰字消息 id）、theaterJustJoined、phoneTheaterCastMessage（phoneMute kind theater-join / theater-leave，灰字「X 上场了 / 下台了」，history 进所有人记录）。App addStageCast / removeStageCast；加的人群里没人在回时马上 runPhoneTurn({ continueWithoutUser, order: [id] }) 入场。buildPhoneTheaterBlock 新 joinedNames / justJoined，phoneTheaterNudge 新 joined。offStage / mutedNow / 弹幕台下 / 横幅本来就读 conversationsRef 最新 castIds，没改。
- @：sendStageLine → sendMessage 本来就解析 @（parsePhoneUserMentions），演员的 @ 一直有效，台下的照旧被 offStage 去掉。改了：小剧场里被 @ 的（包括只发「@名字」的 summon）拿 phoneTheaterNudge({ called }) 而不是「接着最近的聊天回她」；之后 freeFlow 照旧，别的演员可能接着演（= 「那个人先接」）。
- UI（PhoneTheater.tsx）：输入框上 .pwx-stage-castbar（台上 ≥2 人才有 @ 胶囊，theaterMentionTargets；insertStageMention 插最前、不重复）+「＋ 加人」→ .pwx-stage-castsheet（复用落幕确认框样式）；框里打 @ 弹 .pwx-stage-mention。头像表改成群里所有人（下台的人以前那几段还有头像）。
- 测试 src/phoneTheaterV461.test.tsx；V457 头像接线断言改成新写法。
- 没做 / 风险：窗口里她那段的「@名字」照原样显示在正文里（没剥）；castbar 多占约 35px 高（键盘下更挤），没真机；下台的人如果正在写，那条照样落下来。

## 交接给顾琛（2026-12-26 晚 · v460）
v460 已推 main（lint 0 error、全量 1697 测试过、build 过；没真机）。
- 她真机：v459 第一次闪「弹幕没连上」，过几分钟同一场就飘出来了（任聿晞特助「注意雪道安全」等）→ 链路是通的，失败是**间歇的**。推断：每次随机抽一个台下成员的渠道去请，抽中坏渠道 / 刚写完戏被限流（晚晚舟 key 很紧）就失败。未锁定，等她点开详情。
- 改：requestPhoneDanmaku 先筛出填全的渠道，去重取最多 2 条不同渠道；第二次换渠道重试，只有一条渠道就等 6 秒再试；maxTokens 1200→2000（重试 4000）；每次失败记「渠道名 · 模型：原因」（phoneTheater.ts danmakuFailReason：429/限流、报错原文、思考吃光字数 finish length、空回、读不出时附模型原话前 80 字）。
- UI：flashDanmakuNote(id, text, detail)。小字 4 秒后变回「台下 N 人在看 !」，详情留 2 分钟（DANMAKU_DETAIL_MS）；小字是按钮（.pwx-stage-audience-btn），点开顶栏下 .pwx-stage-dm-detail 一块（可选中复制、× 关）。
- 测试 src/phoneTheaterV460.test.ts；V459 一处断言改成新签名。
- 她下一步：再遇到「弹幕没连上」就点它，截图原因给我。

## 交接给顾琛（2026-12-26 晚）
v459 已推 main（lint 0 error、全量测试 8 shard 全过、build 过；没真机）。
**做完的（4 项都做了）**
1. 场景卡归那段戏：头像+名字 → 场景卡 → 正文。src/phoneTheater.ts buildStagePassages：演员自己写的场景栏（开场 / 转场）挂在那段 cast passage 的 `scene` 上，带卡的那条不跟上一段并段、必写名字；只有没人认领的 opening（正在演的场景）还单独放顶上；没正文的那条卡单独放。渲染 src/PhoneTheater.tsx（ownCard）。
2. ✦ AI 帮答：48px 浅色圆按钮（#fbf8f1 + 细边），和「说」同尺寸、底边对齐（phone-wechat.css .pwx-stage-help）。
3. ✕ 穿透：iOS pointerup 关窗后补的 click 落到群聊顶栏左上 → 打开小手机聊天列表。新 src/ghostClick.ts swallowGhostClick（捕获阶段吞 450ms 内的 click + html[data-ghost-guard] 让 #root 暂不接触摸）；useOneTap(action,{closes:true}) 用在 ✕ 和开演面板「取消」，还 stopPropagation。
4. 弹幕：代码走查 + WebKit 组件检查（perf-wk/stage459/run.mjs）确认「触发 → 请求 → 窗口里飘」链路是通的、层在米白页上面、开关没反。**没能在她数据上锁定唯一根因**；会让她「一次都没见过」的都是静默关口：(a) 台下没人（群里除演员外没人/被留置/禁言）；(b) 台下和管理员都没配完整渠道；(c) 请求失败 / 思考模型空回 / JSON 不严格（尾逗号等）被 parseDanmaku 拒；加上 v453 节奏是一对一每轮只 1 段 → 要攒 2 段 + 30 秒，失败也清零，窗口里「重新生成」不算。改了：每段演员戏后就试（≥20 秒、一次一个，只差时间就排定时）、重新生成也算、解析放宽（尾逗号 / 一行一条「名字：弹幕」）、失败在弹幕开关旁小字「弹幕没连上」（没渠道写「…台下没人配好渠道」）4 秒 + console.warn 原因、开关旁常显「台下 N 人在看」/「台下没人」。App.tsx：danmakuAudienceOf / flashDanmakuNote / notePhoneTheaterReplies / requestPhoneDanmaku。
**没做完 / 要她真机确认**：弹幕真实根因要看她下一场的那行小字——「台下没人」= 群成员问题；「弹幕没连上」= 渠道/模型（可看 Safari 控制台 `[weijing] 弹幕没请到：原因`）。✕ 穿透和圆按钮都没真机验。
**验证**：测试 src/phoneTheaterV459.test.tsx（场景卡顺序、ghostClick、弹幕节奏/解析/接线/小字）、V456/V453 已按新行为改；`npm run lint && npm test && npm run build`；组件截图 perf-wk/stage459（esbuild 打包 entry 到 out/ 再 `node run.mjs`）。她：设置 → 应用更新 → 强制刷新，看到「当前版本：v459」。

## 改动记录
- 2026-12-30 v489：小手机群「我的其他身份」（真人马甲）。她要：在群里另开真人身份（比如扮成她的男性朋友），角色知道是真人、不知道是她，能随时切换。见「当前状态」v489。测试 src/phoneAltsV489.test.tsx（18 条）；phoneMentionV416 两条字符串断言随新写法更新。没做：马甲不参与游戏 / 小剧场窗口；头像描述（v482 avatarLooks）不含马甲头像；私聊里角色看到的群聊会出现「XX（真人群友）」但私聊规则没专门解释。
- 2026-12-30 v488：小手机提速——消息列表 memo、滚动跳转按钮去重、桌宠溜达不再整页重画（详见当前状态 v488）。
- 2026-12-28 v469：小手机群聊加「锄大地（大老二）」：本地裁判 + 代码 bot 出牌，关键时刻叫群友说一两句（详见上面交接）。
- 2026-12-28 v468（别处推的）：小手机群聊红包/转账额度上限 10万→50万。
- 2026-12-26 v461：小剧场中途加人 / 请下台（台上最多 5）+ @ 演员让 TA 先接（详见上面交接）。
- 2026-12-26 v460：弹幕没请到可点看原因（渠道 · 模型：原因）+ 换渠道重试 + 字数放宽。
- 2026-12-26 v459：小剧场场景卡挂在名字下；✦ 圆按钮；✕ 不再穿透到聊天列表；弹幕每段后试 + 失败小字 + 台下人数（详见上面交接）。（新的写最上面）

### 2026-12-26 v461（Hark）小剧场中途加人 + @ 人回答
- 她说：「我想有个可以半途加人，还有这个@ 人回答的功能，你看下长剧情的设置。」长剧情 / 群剧情加人是群设置「成员」卡 + 选人框（v433 客串另一套）；小剧场照这个思路做成窗口里的一个小面板，不另起数据：直接改 phone.theater.castIds。
- 数据：PhoneTheater.entered?: Record<演员 id, 上场灰字 id>（旧数据没有）。castIds 在演出中可以变（1–5）；落幕收进 theaters 时带着最终名单（buildPhoneTheaterAfterNote 用最终名单）。
- 提示词：刚上场且上场后没开过口 → 块里「你是刚被X中途拉上场的：先写你怎么出现在这场戏里」+ nudge joined；其他演员块里「X是中途上场的」。@：nudge called（小说番外写法接她这段）。
- 测试 src/phoneTheaterV461.test.tsx（11 条）。**没真机、没跑 WebKit、没用真模型试入场写得怎样。**

### 2026-12-26 v458（Hark）小剧场输入框自动长高 + ⤢ 大编辑
- 她反馈（截图 IMG_3368）：小剧场输入框太小，小说式的长段（尤其 AI 帮答草稿）挤在一个药丸里只露两行半。
- 输入框：src/stageInputSize.ts（纯函数，数字跟 CSS 对齐：16px 字、行高 1.6、上下 10px、边框 1px → 一行 48px）。PhoneTheaterStage 用 layout effect 每次内容 / visualViewport 高度变化时 height:auto → 读 scrollHeight → 写 inline height，上限 = min(8 行, visualViewport.height × 40%)，超过就 overflow-y:auto 框里滚。多于 1 行 .pwx-stage-field.multi：圆角 16px 矩形、右边留 40px 给 ⤢（宽度只会变窄所以不会来回抖）。✦ /「说」高度改 48px，.pwx-stage-input 本来就 align-items:flex-end，贴框底。
- ⤢：超过 3 行（STAGE_INPUT_EXPAND_LINES）出现在框右上角，点开 .pwx-stage-editor（absolute inset:0 铺在 .pwx-stage 里，窗口本身在 index.html 内联高度列表里，所以键盘开着它也贴键盘；顶栏「完成」/「你的这一段」/「说」，宋体 17px 大 textarea，打开时光标到末尾）。「完成」关掉回小框并 focus，「说」直接发并关掉。和小框共用同一个 line state。
- 故事贴底：量高度那一下框会缩回一行、故事区瞬间变高、scrollTop 被夹住 → 量之前记 pinned + scrollTop，量完贴底就滚到底、没贴底就放回原处。另加 ResizeObserver + onScroll 里「clientHeight 变了的滚动不算她往上翻」，键盘弹起 / 框长高时最后一段留在视野里。
- AI 帮答填完：draftTop 标记 → 框长到能看见，focus(preventScroll) + setSelectionRange(0,0) + scrollTop 0，从草稿开头看起。
- 测试 src/phoneTheaterV458.test.tsx（5 条：高度函数、CSS、✦/框/说 顺序、⤢ 和大编辑接线）。WebKit 组件级检查 /workspace/work/perf-wk/stage458（esbuild 打包真组件 + 真 CSS；`source ../env.sh && node stage458/run.mjs`）：空 48px → 两行 97 → 四五行 172 出 ⤢；视口缩到 470 模拟键盘后帮答填 250 字 → 188px（=40%）框里滚、scrollTop 0、框底和「说」底对齐、故事贴底；大编辑 470 高、聚焦；「完成」回小框；大编辑「说」发出并收回 48px。注意这台沙盒文件系统大小写不敏感，esbuild import 要写 .tsx/.ts 全名。**没真机：iOS 键盘下的实际高度、⤢ 点按、大编辑框贴键盘都要她看。**

### 2026-12-26 v457（Hark）小剧场窗口：头像、点头像看心声、✦ AI 帮答
- 她要：窗口里也能用 AI 帮答（照搬群里那套，只填输入框）；每段名字旁加头像；v454 藏掉的心声改成点演员头像看。
- AI 帮答：没另起一套。App generateStageHelperDraft 照搬 generateReplyHelperDraft——同一个渠道/模型（AI 帮答设置 replyHelperApiId / replyHelperModelName）、同一份 buildReplyHelperMessages、temperature .75 / topP .95 / REPLY_HELPER_MAX_TOKENS / 非流式 / 90 秒超时、cleanReplyHelperDraft。只多给：ReplyHelperContext 新可选 theater {background, time, place, env, castNames} → system 里一段【小剧场番外｜此刻在演】（写她这一段戏：第三人称动作 + 引号对白、一到三段、不写场景栏/心声/名字前缀）；最近对话 = 窗口里的戏（theaterStageItems 的 cast/me，最近 30 段）；角色卡 = 上场的人的 buildReplyHelperCardBrief 拼起来（总长 REPLY_HELPER_CARD_BUDGET）；她输入框里已写的当 currentDraft。结果再剥一次 [心声] 和场景栏。没传 theater 时群里帮答提示词一字不变（有测试）。PhoneTheaterStage 新 prop onHelp(current) → Promise<string>：输入框左边 ✦（.pwx-stage-help，一下点按），起草中闪烁 + placeholder「AI 帮答正在起草…」，成功 setLine + focus，失败输入框上方一行「AI 帮答：原因 ×」。落幕的不给。
- 头像：PhoneTheaterStage 新 props avatars（speakerId → 图）、userAvatar（identityFor(conv).avatar，小手机身份头像，群里她那侧同一张）。名字那行改成 .pwx-stage-who（30px 圆头像 + 名字），她的段 row-reverse 头像在最右；没图显示名字末字。
- 心声：StageItem.voice（App 里 extractInnerVoice(message.text)，cleanPhoneOutput 本来就剥掉了正文里的 [心声:…]），StagePassage.voices（并段按顺序收齐）。演员头像是按钮：有心声 → .has-voice 右上 8px 暖棕点 + 微光，点开复用群里的 PhoneVoiceCard（渲染在 .pwx-stage-layer 里，层级稳在窗口之上；多条用换行，.pwx-stage-layer .pwx-voice-card p pre-line）；没心声点了不弹。提示词：buildPhoneTheaterBlock / phoneTheaterFinalGuard 仍要求 [心声:…]，加一句番外可以俏皮、坦白、吐槽自己（≤80 字，INNER_VOICE_MAX_CHARS 没改）。
- 测试 src/phoneTheaterV457.test.tsx（12 条：心声并段、剥/取、提示词、SSR 头像/小点/✦ 位置、CSS、帮答同一套接线）。静态截图 /workspace/work/ww457/stage.png（真组件 SSR + 构建 CSS，假数据）。**没真机、没用真模型试帮答草稿和心声写得怎样。**

### 2026-12-26 v456（Hark）小剧场场景卡（照正文剧情开头那张）
- 她反馈（截图 IMG_3365，谢聿衡正文剧情）：她说的「场景状态栏」是正文里那张开头场景卡——左边竖线的框、上面一行间距很开的小字（她那张卡的正则写的 LINJIANG · SCENE）、下面 时间：/地点：/环境：三行。v455 的只是顶上一行 🕰 · 📍。
- 正文那张卡怎么来的：不是代码里画的，是角色卡自己的 <scene> 显示正则（工坊默认 weijing-workshop-scene-glass，characterWorkshop.ts）+ 美化协议要模型开头写 <scene>时间/地点/环境</scene>；模型漏写标签时 nakedScene.ts 认开头裸写的「时间：/地点：/环境：」行。小剧场复用的是这套**写法和行格式**（nakedScene 的 SCENE_LINE 现在 export，theaterScene 用它判行），卡片 UI 是小剧场自己的组件（正则是每张卡的，小手机里也会剥 <scene>），样式照工坊默认场景栏的结构换米白色。没有拼音工具，小字统一 THEATER · SCENE。
- theaterScene.ts：TheaterScene 加 env；parseTheaterScene 认开头连着的 时间/地点/环境 行（≥2 行、要有时间或地点、可带 emoji 前缀、外面可包 <scene>），也认 <scene> 块；【场景：时间｜地点｜环境】第三项、分开写的【环境：…】也认；后写的标签盖过开头那几行。stripTheaterSceneTag：默认只剥带「环境：」或 <scene> 包着的开头场景栏（平时群聊约「时间：周六\n地点：老地方」不能吞），窗口里传 { anyHeader: true } 两行也剥。hideStreamingSceneHeader：phoneStreamPreview 流式时藏开头场景栏行；【环境 也截断。sameTheaterScene 只比时间地点。
- phoneTheater.ts：PhoneTheater 加 env、sceneWritten；applyTheaterScene 记 env（换地方没给环境 → 去掉旧的）+ sceneWritten；setTheaterSceneManual 可传 env；theaterSceneHeaderDue = theaterSceneNeeded || 没写过（开场那条必写）。提示词：buildPhoneTheaterBlock 教三行场景栏（THEATER_SCENE_HEADER_FORMAT / EXAMPLE），开场 / 缺项 / 猜的 →「这次回复必须以场景栏开头」，否则只有转场才写；phoneTheaterFinalGuard 末尾【必须】改成三行场景栏；open nudge 先写场景栏。StageItem.scene、StagePassage kind 'scene'；buildStagePassages(items, { opening })：最上面一张（第一条戏自己的场景栏，没有就 opening），之后时间/地点变了再一张；stageOpeningScene（后面没换过场 → 当前场景含猜的和环境；换过 → 按背景猜）。
- App：演员回复先 parseTheaterScene(output)（原始输出，<scene> 还在），存到消息 stageScene（Message 类型加字段）；theaterStageItems 取 parseTheaterScene(text) || stageScene，正文 stripTheaterSceneTag(..., { anyHeader: true })；窗口 passages 带 opening。PhoneTheater.tsx 新 TheaterSceneCard；场景小编辑框加一格「环境」。CSS .pwx-stage-scene-card（3px 左线、4/15 圆角、淡底、无 backdrop-filter）、.pwx-stage-scene-label（11px、.24em 字距）。顶上 🕰 · 📍 那行不变（可点改）。
- 测试 src/phoneTheaterV456.test.ts（14 条）；v454/v455 测试里 5 处断言改成新写法（三行场景栏、sceneWritten）。静态截图 /workspace/work/ww456/stage.png（真组件 SSR + 构建 CSS，chromium，假数据）。**没真机、没跑 WebKit、没用真模型试过演员会不会照写。**

### 2026-12-26 v455（Hark）小剧场窗口：重新生成、场景栏必写 + 兜底、名字、米白
- 她要：窗口里模型失败时能直接重试（之前只能「在群里展开」→ 长按）；换模型后能重写最后一段。截图（IMG_3364）：场景栏一直只有「傅承砚 · 周惟惟」，没时间地点；一对一时演员段没名字、她的段在左边；深色看久了眼睛累。
- 失败 / 重新生成：phoneTheater.ts StageItem/StagePassage 加 kind 'fail'；isStageFailedReply（没连上的灰字 finishReason request_failed，或不在写时洗完一个字不剩的演员消息）；stageRegenTarget（最后一段非灰字是演员的、没在写、没落幕 → 那段最后一条 id；后面是她的话 / 失败行就不给）；stageFailLabel。App theaterStageItems 出 fail 项；窗口失败行「X这段没写出来 · 重新生成」、最后一段末尾「↻ 重新生成」→ regenerateStageMessage → 群里长按同一个 regenerateMessage（用她此刻给这个人的渠道/模型；戏的提示词块 + 小剧场最后检查照常，另外带 phoneTheaterNudge）。regenerateMessage 加可选 extra（phoneNudge）；失败那条（灰字 / 空回复）不传 replacement（不把「⚠️没连上」留成旧版本），照样有 rollback。重生成没成功的原因（chatError）在窗口里一行小字（stageRegenPending 时才显示）。小剧场演员失败时就算这个群关了「没连上」提示（muteFailNotice）也留灰字（群里收在卡里看不到）。卡片里「N 段」只数 cast/me。
- 一下点按：新 src/oneTap.ts（非 hook，pointerup 执行、挪 >10px 不算、随后 click 忽略），群里那张卡和「在群里展开」用它；窗口里的新按钮用 PhoneTheater.tsx 里原来的 useOneTap。横幅本来就是 useOneTap。
- 场景栏：theaterScene.ts 认得更宽：【场景:…|…】全/半角冒号竖线、多余空格、[场景]/〔场景〕、/ 分隔、「时间：X，地点：Y」、分开写的【时间：…】【地点：…】；全部剥掉（cleanPhoneOutput），phoneStreamPreview 遇到也截断。PhoneTheater 加 sceneGuess；theaterSceneNeeded（缺项或猜的）时 buildPhoneTheaterBlock 写「这次必须写」，phoneTheaterFinalGuard 第 3 参 = 当前 theater，最末尾加【必须】+ 一字不差格式 + 例子【场景：周末午后｜瑞士雪山滑雪场】。兜底：演员每条回复后 fillTheaterSceneGuess（只补缺的，按背景猜：guessTheaterScene 先认场景词 雪山/木屋/海边…，再「去了X」，最后国家城市；周末等时间词），打开窗口时也补一次（v453/v454 那场一打开就有）。演员写齐后 sceneGuess 清掉、不再逼。场景栏可点（进行中）→ 小框改时间/地点 → setTheaterSceneManual（空 = 清掉）；两项都空时显示「点此设定时间地点」。
- 名字：一对一也写，换人就写；她的段落整块靠右（fit-content、max 88%、右边 2px 蓝灰线 + 淡底），名字右对齐，段内文字左对齐。
- 米白：.pwx-stage 全套换色：底 #f6f1e7、顶栏/输入区 #efe8da、细分割线；旁白 #2b2622（13:1）、对白 #8a4b1f（6:1）、名字 #766d61、她的对白 #2f4a66；落幕/说 按钮深棕底米白字；弹幕在窗口里是深棕半透明胶囊 + 米白字。群里那张卡没改。仍无 backdrop-filter。状态栏（时钟）字色由 iOS black-translucent 决定，网页改不了，没处理。
- 测试 src/phoneTheaterV455.test.ts（12 条）；v453/v454 测试里 4 处接线断言改成新写法。静态截图 /workspace/work/ww455/stage.png（真组件 SSR + 构建 CSS，chromium，假数据）。**没真机、没跑 WebKit。**

### 2026-12-26 v454（Hark）小剧场变成单独的沉浸窗口（照顾祁砚「一起看」）
- 她反馈（截图）：v453 的戏在群里每句一个带头像的微信气泡，太出戏；要像顾祁砚「一起看」那样单独一个全屏窗口，戏像顾祁砚聊天里那样小说式（旁白段 + 对白段连成一块）。
- 新 src/theaterScene.ts（无 import）：parseTheaterScene / stripTheaterSceneTag，标签【场景：时间｜地点】（全/半角括号、冒号、竖线都认；「时间：/地点：」前缀去掉；空 / - / 同上 / 不变不算；每项 ≤24 字）。cleanPhoneOutput 剥掉（不显示、不进历史 / 记忆 / 弹幕素材），phoneStreamPreview 遇到【场景 就截断。
- phoneTheater.ts：PhoneTheater 加 time? / place?；createPhoneTheater 收 time/place；applyTheaterScene（只改写到的项，没变返回同一对象）；guessTheaterScene（背景里的时间词 +「去了/在/来到X」最后一个地点，看不出就空）；stageParagraphs（引号开头 = 对白；「……：“……”」冒号后断开；整行括号 = 旁白；v453 旧写法 括号动作 + 不带引号台词 → 括号旁白、其余对白；她的不带引号的话算对白）；buildStagePassages（同一个人连着的几条并成一段，她算一个人，灰字各自一段，正在写的挂 typing）；theaterCardLabel、theaterStatusParts。
- 提示词：buildPhoneTheaterBlock 加「此刻场景：时间 X｜地点 Y」（没定写「你按背景定」）+ 明说本场不适用「一句一行、只写说出口的话、不写动作」：第三人称旁白（不用括号）+ 引号对白单独成段，两到五段、两三百字，一条回复 = 一整段戏；时间/地点变了（或还没定）才在末尾单独一行写【场景：…｜…】。phoneTheaterFinalGuard / nudge 同步。拆气泡本来就只是显示层（splitPhoneBubbles），一条回复一直是一条消息；窗口里不走 splitPhoneBubbles。
- generateAssistant：演员（castIds 里的）回复里有【场景】→ patchPhoneConversation 更新进行中的 theater.time/place（id 对得上才改）。
- PhoneTheater.tsx：开演面板加「时间 · 地点」两格（愿望 / 预填背景能看出就先填）；PhoneTheaterBanner 简化成点了 = 打开窗口（旧的详情卡、台下弹幕开关、落幕按钮都搬进窗口）；新 PhoneTheaterStage：.pwx-stage-layer（fixed inset 0，z 130，开演面板 140 在它上面），顶栏 ✕ / 标题 / 「弹幕 开/关」胶囊 /「落幕」（窗口内确认框）；场景栏「🕰 时间 · 📍 地点 · 演员 · 她」；正文 Songti SC 16.5px 行高 1.95，开头一块「番外」背景，旁白米白、对白暖金、她的段左边蓝线 + 名字（多人上场时演员换人也写名字），灰字小字居中，正在写「……」呼吸；弹幕 PhoneDanmakuLayer 飘在正文上（.pwx-stage .pwx-danmaku-layer top 6px）；底部 textarea +「说」。落幕的场次 = 只读重看（无输入框 / 弹幕 / 落幕，顶上「已落幕」，末尾「— 落幕 —」）。没有毛玻璃。.pwx-stage-layer 加进 index.html 内联高度列表 + pwaViewportCss.test，standalone bottom:auto，data-kb 时 padding-bottom 0。
- App：stageView {conversationId, theaterId}；开演 → 打开；进到正在演的群自动打开（点过 ✕ 的场次记在 stageMinimizedRef，本次打开 App 期间不再自动弹）；横幅 / 卡片点了打开；落幕关窗口。theaterStageItems 取 startMsgId < id ≤ endMsgId 的消息（撤回的跳过、表情 / 图片变一行灰字、cleanPhoneOutput + 去名字前缀）。她在窗口里说 = sendStageLine → 他们还在写就 abortConversation（跟输入框一样），然后 sendMessage(text)（带 textOverride：不等「连发 3 秒」，马上叫演员接）。群聊里一场戏的消息收成第一条位置上的一张卡（theaterCardAt 按当前渲染窗口算，滑出窗口的那场也会在可见的第一条处出卡），卡下「在群里展开」= 本次打开 App 期间展开成原来的气泡（长按菜单、撤回、重生成都在那里）；被收起的消息时间分隔线也不画。窗口开着时群聊那层弹幕不画。
- 测试 src/phoneTheaterV454.test.ts（排版分段、合并、标签读/剥/更新、流式藏、提示词不拆行、接线、CSS），v453 测试里两句措辞断言改成新写法。静态 DOM 截图 /workspace/work/ww454/stage.png、card.png（chromium，假数据，非真组件）。**没真机、没跑 WebKit。**
- 没做：窗口里不能长按消息（编辑 / 重生成 / 撤回要「在群里展开」）；心声在窗口里不显示（展开后头像卡里还有）；窗口里没有表情 / 图片按钮。

### 2026-12-26 v453（Hark）小手机群聊「小剧场」（群里临时演一段番外）
- 她要：群里开个小剧场，挑几个人临时演一段，番外背景当场写；其他人看戏不说话，只有上场的能说；可以从成员的愿望单直接开；台下的人在演的时候偶尔飘弹幕（她选的）。
- 新 src/phoneTheater.ts（纯函数）+ src/PhoneTheater.tsx（PhoneTheaterSheet 开演面板 / PhoneTheaterBanner 横幅 + 详情卡 / PhoneDanmakuLayer）。数据：conversation.phone.theater = {id, castIds(1–3), background(≤300), title?(≤20), wishId?, startedAt, startMsgId}；落幕收进 phone.theaters（最近 8 场，带 endedAt/endMsgId）；弹幕开关 phone.theaterDanmakuOff（每群一份，跟着对话存/备份）。旧数据没有 = 没在演。
- 入口：群「＋」→「小剧场」（在演时显示「演出中」，点了提示去横幅落幕）；愿望板点一条 → 卡上「🎭 演这个」（演员 = 许愿的人，背景 = 愿望文字，可改；连 wishId；许愿人不在群里时按钮灰）。面板是底部弹层 .pwx-theater-layer（加进 index.html 内联高度列表 + pwaViewportCss.test，standalone bottom:auto，data-kb 时贴键盘，输入框 focus 后 scrollIntoView）。
- 开演：一行灰字（沿用 v418 phoneMute 行，kind 'theater-start'）「小剧场开演「标题」：秦放、顾荒 · 番外：…」，history =「群主X在群里开了一场小剧场…其他人在台下看」进所有人记录；群里没人在回时演员马上 continueWithoutUser 先开场（第一位挂 phoneTheaterNudge open）。自动活跃在演时不叫人聊。
- 谁开口（runPhoneTurnInner）：offStage = 有小剧场且不在 castIds（每次都读 conversationsRef 最新的，落幕立刻恢复），并进 mutedNow（候选、引用、插队券、游戏顺序、角色 @ 叫人都过它）；她 @ 台下的人在 atIds 里先去掉 → 等于没 @，不出「禁言中」提示、不出灰字。演员的每次请求：nudge 换成 phoneTheaterNudge（接着戏演一小段 / 可 [不接话]），continueWithoutUser 时不再拼「接着群里聊日常」那句。
- 提示词（只给演员）：noticeNote 里加 buildPhoneTheaterBlock（背景、谁上场、谁在台下、可以（动作、神态）+ 对白、一次一小段、待在戏里、不写群操作标签、仍写 [心声]）；最后检查换成 phoneTheaterFinalGuard（代替「只写说出口的话」那份）。在演时不给任何人管理员/愿望板说明。落幕后 3 小时内所有人的 noticeNote 有一句【刚才的小剧场】（聊天记录那行可能已滑出 24 条窗口）。
- 戏里不执行群操作：generateAssistant 里管理员【踢出】【禁言】【记下】整块跳过（标签照样被 cleanPhoneOutput 剥掉）、【踢人】标签剥掉不发起、【退群】剥掉不执行；runPhoneTurnInner 里 phoneKickRef 清掉。愿望板「重新整理」读群聊时跳过 theaterOfMessage 范围内的消息。
- 显示：theaterOfMessage(phone, id)（进行中 id > startMsgId；落幕的 startMsgId < id ≤ endMsgId）判断哪几条是戏里的；这些角色消息的（动作）不收进心声卡，在气泡之间画成 .pwx-theater-act 小灰斜体。横幅 .pwx-theater-banner 在顶栏下（absolute top 50px+safe，32px 高），在演时 .pwx-theater-on 把消息区 padding-top 加到 94px；点横幅 → 卡片：标题、上场、背景全文、「台下弹幕」开关、落幕 / 继续演。
- 落幕：灰字「小剧场落幕」（history「小剧场落幕：刚才X、Y在群里演了一段番外（背景：…），现在回到戏外日常。」）；endPhoneTheater 收进 theaters、连着的愿望标完成（doneAt）。正在回的那位不打断（abortConversation 的回滚会把整段对话连落幕一起撤掉）。
- 弹幕：一轮结束（runPhoneTurnInner 末尾）把演员回了几条记进 danmakuPaceRef；开着 + 没在请 + 攒够 2 条 + 离上次（或开演）≥30 秒 + 台下有人（去掉禁言/留置）→ 不等结果地请一次：路由 = 随机一个台下成员的渠道（conversationApiFor，没填全就下一个，最后试管理员），buildDanmakuMessages（一条 system + 一条 user：背景、台下观众 + 一句人设、最近 8 条戏）→ JSON；parseDanmaku 去 think、名字必须对上台下观众、每条 ≤15 字、最多 4 条、去重；空 / 读不出再试一次（maxTokens 1200→2400）；失败静默。只放在 React 状态里，不进消息、不进模型历史、不存盘。显示：.pwx-danmaku-layer（absolute，横幅下 150px 高，pointer-events:none，z 34）里最多 4 条，各占一条道，间隔 1.4s 出发，8s 从右飘到左（translate3d），飘完 onAnimationEnd 拿掉（16s 兜底）；半透明黑胶囊、名字黄色前缀、无毛玻璃；prefers-reduced-motion 时停在右侧淡入淡出 4s。换群/落幕/关开关清空。
- 测试 src/phoneTheaterV453.test.ts（开演校验、愿望预填、谁能开口 + 接线、提示词块/最后检查/nudge、落幕后提示、灰字进记录且不打断她那串、范围判断、落幕标愿望完成、群操作跳过接线、弹幕解析/节奏/请求/不进记录/CSS）。**没真机、没跑 Playwright**（沙盒重置后没装）。

### 2026-12-26 v452（Hark）小手机「撤回」（像微信）
- 起因：她在群里误发了一张截图收不回来。用户消息的长按菜单只有 复制/引用/收藏/删除，而且**图片根本长按不出菜单**（imageGrid 没有 data-pwx-mid）。
- 新文件 src/phoneRecall.ts：`canRecallPhoneMessage`（她自己的、非灰字、非游戏签、没撤回过）、`applyPhoneRecall(messages, id, userName)`（原地换成 `{ id, role:'user', text:'你撤回了一条消息', phoneNotice:true, phoneRecall:{ at, history:'【周惟惟撤回了一条消息】' } }`，images(data URL 就存在消息里)/memo/sticker/quote/reactions 全丢；别的消息里引用这条的快照改成「（该消息已撤回）」）、`carryPhoneRecalls(local, live)`。
- 不限时（群里只有她一个真人）。别人已经回的话不动。
- 模型：phonePromptHistory 把 phoneRecall 换成一行 user 消息 `【周惟惟撤回了一条消息】`；其他读 phoneNotice 的地方（档案、未读、phoneUnanswered、语义索引）本来就跳过灰字。
- 一轮还在回时撤回：generateAssistant 开头和起始写回（carryReactions 那里）都套 carryPhoneRecalls；runPhoneTurn 每位开口前、结束（记忆总结前）也套一次，所以下一位看不到原文，也不会被这一轮写回盖掉。**正在生成的那一条已经发出去的请求里有原文，没拦。**
- 撤回的是最新一条、还在「连发 3 秒」等着叫人：清掉 phoneBurstRef 的计时器（不叫人回了）。已经开始回的不取消。
- 「重新编辑」：只给纯文字；原文只留在内存 phoneRecallDraftRef（本次打开 App 期间），不存盘，重开 App 后就没这个链接了。点了把字放回输入框。
- 长按图片：图片 grid 在小手机里加 data-pwx-mid；usePhoneLongPress 多了 justFired()，长按后那次 click 不再打开大图；`.phone-chat .message-images` 加 -webkit-touch-callout:none（不再弹 iOS 存图菜单，存图走大图查看器）。
- 「更多」大菜单里她的消息也有「撤回」。灰字样式沿用 phone-system-notice（+ .phone-recall-notice / .phone-recall-reedit 微信蓝）。
- 没处理：撤回前已经被自动记忆总结进长期记忆的内容不会改（消息条数不变，memorySummarizedCount 不动）。
- 测试 src/phoneRecallV452.test.ts。没真机、没跑 Playwright。

### 2026-12-25 v436（Hark）小手机「客串近况」：戏外群聊 / 私聊知道长剧情里的客串
- 起因：她在小手机群里问虞山行去谢聿衡世界观客串，谢聿衡回「他要是真敢来临江客串…」——成员剧情档案（buildPhoneArchive）只读绑定对话的摘要 + 记忆 + 最后十来句，客串不在最后几句就看不到；客串者自己的档案是他自己的戏，不知道自己在别人戏里客串。
- 新 src/phoneCameo.ts：conversationCameoStints（单聊 v432 cameos / 群剧情 v433 conversation.cameos；在场或说过话才算）、collectPhoneCameos（宿主方向 = 成员绑定的戏里的客串者；客串者方向 = 成员在任何非绑定长剧情里客串过/正在客串）、formatHostedCameos / formatVisitCameos。经过优先用记到客串者名下的客串记忆（characterMemories[他的 id]，cameo 条目优先），没有就截他最近一次开口前后几句；每段 ≤400 字，每人每方向 ≤3 段，全档案 ≤8 段，按最近排序。
- buildPhoneArchive 加可选第 5 参：宿主那份档案里加「客串近况」（在「最近几句」前）；客串者最后一份档案后面加「【X的客串近况｜他去别人的戏里客串 / 这是你自己演过的客串】」，标明和他自己的戏不是一个故事；有客串时档案开头多一句说明。App phonePreset（群聊 + 私聊同一处）传 collectPhoneCameos(...)。tail 名字：有 characterId 优先按卡名（客串者显示本人），否则档案主人。
- 没有任何客串 / 客串与群里的人无关 → collectPhoneCameos 返回 null，档案逐字不变（单测）。样例档案：/workspace/work/ww436/archive-sample.txt。

### 2026-12-25 v435（Hark）小手机「聊天信息」页直接看 / 改模型（照顾祁砚群聊信息页）
- 她截图对比：顾祁砚的群聊信息页有「群聊模型 · 跟各成员 ›」和每人一行「模型 · API配置名 [名片/主聊天]」；惟境要翻到 聊天设置 → 成员与独立 API 才能改。她有很多渠道，要在这里先选渠道、再拉该渠道的模型列表。
- 现有逻辑（没改）：小手机群/私聊都是 kind 'group'，每个成员一份 conversation.participantApiIds[id]（渠道）+ participantModelNames[id]（模型），发请求 conversationApiFor → resolveApiChannel(渠道列表, 主聊天当前渠道 api, 渠道, 模型)：绑的渠道还在且填全就用它（模型名覆盖）、否则退主聊天渠道（带模型名）、再否则任一填全渠道。建群 / 建私聊时每人抄一份当时主聊天的渠道 + 模型。惟境没有「名片模型」，也没有群级模型。
- 新 src/phoneChatModel.ts：phoneModelRows（每行就是请求会用的渠道/模型，同 resolveApiChannel；来源：单独 = 用他绑的渠道且和主聊天不同、主聊天 = 和主聊天一样或退回主聊天、兜底 = 退到别的渠道、群统一）、phoneUniformState、setPhoneMemberModel（只写他那两格；改了就不再算统一）、setPhoneUniformModel（每个现成员两格写成同一份，留置区不动）、clearPhoneUniformModel。phone.uniformModel 只是「统一过」的记号：页面显示 + savePhoneGroup 新拉进群的人默认跟它（老成员保留原两格）；请求不读它。
- MemberApiBinding（回复渠道下拉 + 模型输入 + 获取模型 + 模型列表，共用模型缓存）从 App.tsx 挪到 src/MemberApiBinding.tsx，成员管理、建群、客串面板照用；聊天信息弹层也用它。
- PhoneChatInfo：群聊在群名/公告下面加「群聊模型」一行 + 成员模型一节 + 一行灰字说明；私聊加一行「模型」。弹层（pwx-mute 那套卡片样式）：群聊模型 = 跟各成员 / 全员统一 两个 chip（统一时出渠道+模型选择器）；成员 = 渠道+模型选择器；确定才写。phone-wechat.css 末尾 v435 段。
- 测试 src/phoneChatModelV435.test.ts（新）。截图 /workspace/work/ww435/（info-group / sheet-member / sheet-member-fetched / sheet-group-uniform / info-group-uniform / info-dm，脚本 shot.py，假 /models）。**未真机**。

### 2026-12-25 v434（Hark）剧情美化卡 / 场景栏的无标签兜底
- 起因：她换了模型，新模型不写 <film>…</film>，直接在回复尾部写裸行（歌/幕/题/人/心声），卡片不出；开头场景栏也直接写「时间：/地点：」裸行，卡的场景正则（只认 <scene>…</scene>）不匹配。
- src/filmBlock.ts：findNakedFilmBlock / extractNakedFilm。只在整条回复没有 film 标签时启用；只认 歌/幕/题/人/心声 五个字段名（全/半角冒号）；取最后一段连续裸行（块内可空行），其后只能是空白、标签块（<gts_status>…）或短「字段：内容」行（裸状态栏），否则不算尾部；块里至少要有 幕/人/心声 中两类。解析走原来的 parseFilmBody，状态栏行原样留在正文。流式中：裸块够格、或以 歌/幕 开头就先藏起来（pending、不渲染卡），结束再出卡。stripFilmBlocks 同规则去掉裸块（历史/记忆/导出/hasVisibleStoryBody）。有 film 标签时整条路径不变；没有裸块的回复逐字不变。
- src/nakedScene.ts + MessageContent：回复里没有任何 <scene>、角色有启用的 <scene 显示正则、且第一个非空行起连续（不隔空行）「时间/地点/环境：」行（可带 ⏰🏙️ 前缀，时间+地点必须都有、每项一次）时，补 <scene>…</scene> 再跑正则；若跑完仍残留 <scene 标签（她卡上的正则格式不认），退回原文，不会多出标签。
- 单测：filmBlock.test.ts「v434 naked film block fallback」6 条、nakedScene.test.ts 4 条。截图 /workspace/work/ww434/chat-top.png、chat-middle.png、chat-viewport.png（脚本 shot.py）。

### 2026-12-24 v433（Hark）群剧情（群聊长剧情）也能拉客串
- 她真机那本「谢聿衡(二)」是群剧情：••• 打开的是「群聊设置」，v432 的入口只在一对一长剧情里。
- 入口：群聊设置「成员」卡片正下方、幕后手记上方，同样式一行「拉客串 · 从别的世界观拉人来客串 ＋」（有人在场时「客串中 · 名字 ›」）→ 同一个 'story-cameo' 页（StoryCameoPage 加 group prop：说明文字改群剧情版、不显示「开口方式」、原成员不在候选里）。一对一长剧情入口和开口路径没动。
- 做法 = 「加成员 + 客串标记」（没另起一套）：addGroupCameos 把他追加进 participantIds，conversation.cameos 同一个 id 就是客串标记（背景、present、memoryThrough）。所以开口完全走群剧情现有规则（selectGroupSpeakerIds：@ 点名 / 群里的回复方式），成员卡片里能看到他、能 @。渠道就是群成员那份 participantApiIds，默认抄第一位原成员的；客串面板里的渠道框和「添加 / 配置 API」改的是同一份。请出 = 从 participantIds 拿掉（不走 removeConversationParticipant，免得群只剩 1 人时变单聊）、标记/背景/渠道/记忆留着；请回来放回末尾；移除 = 删标记。同时 ≤4 位在场。原成员、导演不能被标成客串。
- 纯逻辑都在 src/storyCameo.ts 末尾 v433 段：canHostGroupCameos / groupCameoOf / anyCameoOf / presentGroupCameos / groupOriginalMemberIds / groupCameoActive / groupCameoGoneIds / groupCameoWorldCard / addGroupCameos / dismissGroupCameo / removeGroupCameo / buildGroupCameoMemberBlock / buildGroupCameoSpeakerBlock。storyCameoMemory.cameoRequestParts 遇到群剧情转 groupCameoRequestParts。
- 请求（prepareAssistantRequest）：groupCameoHere = 群剧情 && 非导演 && groupCameoActive（有标记且有人在场或说过话）。客串者那次：卡 = cameoCharacterCard(他, groupCameoWorldCard)（借人不借戏：清掉他的开场白/scenario/美化，世界书换成原成员世界书合并（去重、几本合并时重新编号））；不带状态栏、临时剧情、幕后手记（照 v432 selfCameo）；群聊发言边界照旧；稳定块【本剧客串｜你是来客串的X】（群名 + 原成员的世界 + 原成员一句话人设 + 她写的背景/默认说明 + 过往指路）进第一条 system；他以往剧本/群聊/独立窗口记忆（cameoSelfPool，不含本群）按需召回进【本轮背景】。原成员那次：稳定块【本剧客串｜跨世界观】（名单 + 背景 + 离场的人 + 交集指路），只召回他和在场客串者的交集（cameoCrossPool）。群剧情不加 v432 的「轮到谁 / [不接话]」尾巴（按群里现有规则）。历史标注用群剧情原来的【名字｜其他成员的发言】。
- 记忆：群剧情整群核心记忆提炼（summarizeMemory 的 memoryTargetCharacters）排掉客串者；他只记自己在场那段（extractCameoMemory / pendingCameoMessages 改用 anyCameoOf，「主角」= 原成员），记到 conversation.characterMemories[他]。collectPastLifeMemory：群剧情里 cameos 有他 → 〔长剧情·客串〕块（「去谢聿衡、苏苒的群剧情里客串」+ 他记得的 + 他在场那段，不带整群长期记忆）；cameoStintPool 也认群剧情。
- 顺手修 v432：cameoCrossPool 的 names 以前只看客串者在不在那段会话（主角不在也算交集，会写一句空的交集指路），现在要两人都在、真有那一段。
- 没有客串标记时：groupCameoHere=false、cameoRequestParts 返回空，群剧情请求逐字不变——单测断言 + Playwright 里同一份数据 v432 构建和 v433 构建各发一句群剧情消息，请求 messages JSON 完全一致（/workspace/work/ww433/no-cameo-requests.json）。
- 测试 src/storyCameoGroupV433.test.ts（新）；wakePackage 版本号。截图 /workspace/work/ww433/（group-drawer-entry / group-cameo-picker / group-cameo-panel / group-drawer-after / group-cameo-chat(-up)），脚本 shot.py（假 API，真跑了 @虞山行（客串者一条 system + 尾巴召回桂花酿）、@谢聿衡 @苏苒（谢聿衡召回麻将群交集，苏苒只有名单））。**未真机**。

### 2026-12-24 v431（Hark）新主题「山河」shanhe（长剧情 + 独立窗口，照顾祁砚移植，只有浅色）
- 照顾祁砚 src/theme-shanhe.css（1.0.107–1.0.113）的浅色「山河」移植，不做「山河 · 夜」。底 #e6ebed、正文 #1f3f4d、主色 #00709f。
- 背景：src/theme-shanhe-bg.webp（极淡枯树）+ 底色半透明遮罩铺在 .wallpaper-layers 上；开了自己壁纸（.has-wallpaper）就让位、卡片加厚；小手机不铺。
- 字体：思源宋体 Noto Serif SC，index.html 加了 fonts.loli.net 的非阻塞 <link>（同 zeoseven 写法），没到就回落宋体/系统衬线。
- 消息结构照档案类主题（ARCHIVE_THEMES + ArchiveHeading + archive-body）：小圆头像 + 宋体小名字；他的正文浅卡（不 blur，半透明浅底 + 细线 + 淡投影近似磨砂）；她的淡蓝灰半透明块 + 亮边 + 内高光。
- 他的“对白”：主色蓝字 + src/theme-shanhe-quote.webp 玻璃描边贴图 border-image 九宫格（切 60 fill）；整段只有一句对白的段落 MessageContent 新加 class p.message-quote-solo（其他主题没写样式、看起来不变），山河做成块感玻璃框。她的对白淡色实底小气泡；「心声」虚线细框。
- 输入栏 / ＋ 用同一张玻璃贴图（切 80 fill），发送键主色。全文件无 backdrop-filter。
- 主题库卡片：src/theme-shanhe-drawer.webp 缩略 + 衬线「山河」；独立窗口主题按钮加了 data-theme-mode 属性（只山河用到）。
- 文件：theme-shanhe.css / themeShanheCss.test.ts / 三张 webp（新）、App.tsx、ArchiveHeading.tsx、MessageContent.tsx、chatThemeLayout.ts、personaAppearance.ts、PersonaAppearanceSettings.tsx、main.tsx、index.html；themeCreaminkCss.test.ts 白名单断言放宽。
- 未真机测；Playwright 390×844 截图看过（字体请求用 curl 代取才能在沙箱里显示宋体）。

### 2026-12-23 v430（Hark）幕后手记私聊字号和手记一致
- 她截图（iPhone）：手记下面他回的私聊（正文 + 灰色括号动作行）比上面手记正文字大、行距大；她自己的深色气泡没问题。
- 原因：手记正文 `<p>` 实际吃的是 runtime-enhancements.css `.phone-canvas :where(p, li, …)` = `calc(14px * var(--ui-font-scale, 1)) !important`（界面字号，特异性 0,3,0 高过 v282 的 `.backstage-notes-page .backstage-note > p` 15px）；他的回复是 `<div>` 不吃那条，落到 v282 的 15px → 界面字号不是 100%×15/14 时就对不上（Playwright 里 12.6px vs 15px）。
- src/backstage-notes.css 末尾加一条：`.phone-canvas .backstage-notes-page .backstage-reply.from-character { font-size: calc(14px * var(--ui-font-scale, 1)) !important; font-weight: var(--ui-font-weight, 500) !important; }`——以正文为准，跟正文同一个算式和字重；行距本来两边都是 1.85，括号行 inherit，段间空行（pre-wrap 的空行）随字号一起变回一样。她的气泡（from-user）没动。
- 测试 src/backstageReplySizeV430.test.ts（新）；wakePackage 版本号。截图 /workspace/work/ww430/before.png（修前 15px）/ after-390.png（修后 12.6px = 正文）。**未真机**。

### 2026-12-23 v429（Hark）幕后手记：回过的话不掉、分清谁演谁、现实时段（照顾祁砚 1.0.142 / dcd6598 移植）
- 她截图：谢聿衡手记「你演苏苒…」，她回「苏苒是独立卡，不是我演的」，他回「……等等，独立卡？」；之后新手记又写「你演苏苒」；下午写「你大半夜…」。原因：主线 buildBackstagePrompt 只带最近 10 篇手记原文 + **最近一次**一来一回（latestBackstageExchange），更早的纠正一有新私聊就掉；没告诉他谁演谁；没有现实时间。
- src/backstageNotes.ts：`backstageExchangeText(notes, cap=1200, exceptId)` 最近 6 篇里她回过、他也接过的（v201：没接的那句由手记私聊当场回，主线不带），「你写 → 她回（最后 2 句）→ 你回她」一行，新的优先进 1200 字、按时间旧→新排，标题「【最近幕后你们私下说过的话｜她纠正过的事实，以后不许再弄错】」+ 纠正即事实。取代 latestBackstageExchange，后面接「【戏外私聊余温｜只在你心里，绝不写进正文】」隔离句。`backstageCastText` 「【这本戏谁演谁｜写手记前先对清楚】」她演 heroineName（没有就「她在剧本里的女主」）、他演自己（单聊外加路人 NPC；有导演时写导演负责旁白和路人）、独立卡 = 群里除他和导演的其他成员 +「独立卡的言行不是X演的，不要算到她头上」；没有就「除此之外没有独立卡角色」。`BACKSTAGE_REAL_TIME_RULE` + `backstageNowText()`「【写幕后手记时的现实时间】现在是现实里的下午 15:49…」（用手机本地时间，不依赖任何时间感知开关）。
- 排布：这块（notebookPrompt）本来就是 prepareAssistantRequest 末尾 push 的 system，foldPromptForRelay 折进「本轮背景」尾巴，不在稳定第一条 system 里，所以缓存前缀不受影响；块内顺序 = 固定规则 + 谁演谁 → 最近手记 → 私聊过的话 → 现实时间（最后）。没把固定规则挪进稳定 system（以前就不在那里）。
- 手记私聊 buildBackstageChatMessages 也带：别的篇里的私聊（exceptId 排掉正在聊的这篇）、谁演谁、现实时间；按 v202 规矩私聊 system 不出现【…】，改成「— … —」。BACKSTAGE_CHAT_LIMITS.system 11000 → 13000（「这一篇手记」在最后，免得被截）。
- App.tsx `backstageCastFor(conversation, speakerId)`：群聊 participantIds 去掉他自己和 directorCharacterId = 独立卡；导演名单独传；单聊为空。主线和手记私聊两处都传。
- 测试 src/backstageCastV429.test.ts（新）；backstageNotes.test.ts 一处改成新格式「你回她：「…」」；wakePackage 版本号。**未真机，没在浏览器里点过**；苏苒是不是在群里当成员（独立卡判断只看群成员）没核对她的数据。

### 2026-12-22 v427（Hark）新主题「奶油墨绿」creamink（长剧情 + 独立窗口）
- 她看腻了布丁来信/暗夜流光/浅灰信笺/磨砂信笺/雾白来信/雾蓝长笺，说「你自己看着弄」，要简约好看不复杂。
- 结构照浅灰信笺（ARCHIVE_THEMES 档案行 + ArchiveHeading + archive-body），只换配色：米白底 #f6f1e7、他的信纸 #fbf8f1 细线（墨绿 .12）、她的信纸淡鼠尾草 #e3e9e0、正文 #3a3631、“对白”墨绿 #2d5640 加粗不加底、「心声」浅墨绿细下划线、名字 23px 墨绿、副标题 来信/回信；输入框奶白细线 + 墨绿发送键；幕后手记/设置卡片/主题库选中跟墨绿。
- 无 backdrop-filter、无渐变、无重阴影；小手机（.phone-chat / .pwx-composer）不受影响；其他主题未改（只在 App 判断里加一项、personaAppearance 白名单加一项）。
- 文件：src/theme-creamink.css（新）、src/themeCreaminkCss.test.ts（新）、App.tsx、ArchiveHeading.tsx、MessageContent.tsx（iframe 卡片样式）、chatThemeLayout.ts、personaAppearance.ts、main.tsx。
- 选法：长剧情 右上 ••• → 主题与背景 → 主题库「奶油墨绿」；独立窗口 ••• → 外观与文字 → 主题库「奶油墨绿」。
- 未真机测；Playwright 390×844 截图看过对比度。

### 2026-12-19 v420（Hark）小手机聊天信息：拿掉积分榜，留置区一直显示
- 她截图（聊天信息（9）里一大块积分榜：今日 + 总积分）说：「这个积分给我删了，在论坛那边有这个积分了」；另外她找不到留置区（v419 只在有人被移出时才显示）。
- src/PhoneChatInfo.tsx：删掉积分榜整块（今日 / 总积分 / 「群里每个人都看得到排名」），不再 import phonePoints。**积分数据没动**：phonePoints.ts（readPoints / addPoints / todayTopPoints / buildPointsNote）、论坛 Forum.tsx 举报扣分、小商店、PhonePointsCard（小手机设置页的「⚖️ 服刑积分」裁决）都照旧。index.css 里只给积分榜用的 .wx-info-points / .wx-info-sub / .wx-info-empty 删了。
- 提示词：群聊 funNote 里那句「【今日积分榜·群顶上挂着】第一 … +N。上榜的可以得意，没上榜的可以酸。」只在小手机群聊里拼、论坛没用，说的是界面上挂着的榜（现在没有了）→ 删掉，App.tsx 不再 import todayTopPoints。**buildPointsNote（【整改中心·服刑积分】规则 + 当前积分排名、自报【积分 +N】）没动**：它是攒分的规则，小手机群聊和私聊都用，积分最后也是论坛 / 小商店那份，属于共用的。
- 留置区：「已移出（留置区）」现在群聊里一直显示，位置 = 成员头像格子正下方、群聊名称 / 群公告之前（所以也在查找聊天内容之前）。空的时候一行灰字「暂无。点成员头像 → 移出群聊」（.pwx-held-empty，phone-wechat.css 末尾 v420 段，无 backdrop-filter）；有人时标题右边才出「每 5 分钟会自己想想要不要申请回来」，列表跟 v419 一样。私聊没有。
- 核对「移出群聊」入口（代码层面，没真机）：① 群里点群友第一个头像 → PhoneVoiceCard，member 条件是群聊 + 这人还在 participantIds → 卡上「拍一拍 / 禁言 / 移出群聊」（禁言中时是「解除禁言 / 移出群聊」）。② 聊天信息 → 点成员（.pwx-member 按钮）→ PhoneMuteSheet 最下面红字「移出群聊」→ PhoneKickSheet。z-index：wx-info-layer 45 < pwx-voice-layer 130 < pwx-mute-layer 140，两个框都盖在聊天信息上面。没发现到不了的地方，这次没改入口逻辑。
- 测试 src/phoneChatInfoV420.test.ts（没有积分榜、积分数据和论坛还在用、空留置区 + 灰字 + 位置、有人时列表、私聊没有、两个移出入口、提示词里没了今日积分榜但 buildPointsNote 还在、无毛玻璃）；phoneKickV419（空的时候不显示 → 显示）/ wakePackage 随改。**未真机，没在浏览器里点过**。

### 2026-12-19 v419（Hark）小手机群聊移出群聊 + 留置区（群主踢人，像微信）
- 她说：「我踢人他出去，他会在被踢的留置区，每5分钟被唤醒一次，自己看看要不要申请回群，回群后记忆也不会丢」；「我也不随便踢」（很少用）。
- 跟已有的「投票踢人」（角色写【踢人：名字：理由】→ 大家投票，phone.left + kicked，删绑定、扣 30 分）是两套：那套没动；群主已经移出的人不会再被投票（runPhoneKickVote 开头和投票人都排掉留置的人）。
- 新文件 src/phoneKick.ts（纯函数）：`conversation.phone.holding = { [角色id]: { at, reason?, kickId, index?, wokeAt?, rejected?, apply?: { text, at, msgId? } } }`，`phone.kickOutcomes = { [申请卡消息id]: approved | rejected | closed }`（跟着对话存 → 完整备份自动带）。`dueKickWakes`（满 5 分钟、没有待处理申请、等得最久的先）、`unpostedApplies`、`kickCardState`、`parseKickWakeReply`（[不申请] / 空 = 不申请，留原话 ≤120 字）、`buildKickWakeMessages`、`removeMember` / `restoreMember`（放回原位）。
- 移出（App.tsx kickPhoneMember）：只从 participantIds 拿掉（人数、所有挑人路径自然不算他），**消息、角色卡、本群记忆 characterMemories、长剧情绑定、渠道/模型都不删**。灰字沿用 v418 的 phoneNotice + phoneMute（kind 新增 kick / rejoin / reject，PhoneMuteLine 类型放宽）：她看到「你已将秦放移出群聊（理由：…）」，角色记录里是「〔群消息〕群主周惟惟将秦放移出群聊（理由：…）」。他正在回 → 跟禁言一样只停他这条丢掉（mutedAway 也看 holding）；runPhoneTurnInner 的 mutedNow 也把留置的人当不在（轮到一半被移出也算）。群里只剩 1 人时不让移出（toast）。
- 群设置保存（phoneDraft 那段）以前会把不在成员里的人的绑定、participantApiIds、participantModelNames 全删掉 → 现在留置的人的这些都保留（keepHeld）；在群设置里把他重新勾回来 = 不再算留置（申请卡显示「已失效」）。
- 叫醒（wakeHeldMember + kickWakeLatest）：App 开着、页面可见时每 30 秒看一眼；全局串行（kickWakeRunningRef，一次一个人，叫完 1.5 秒看下一个）；这个群正在回（generationControllers / phoneTurnRunningRef）就跳过这次；有待处理申请不叫。**先记 wokeAt 再请求**（失败了也等下一个 5 分钟）。关着的时间不补叫：重新打开时过期的人每人只叫一次（wokeAt 重新计时）。请求 = 他自己的渠道一次 completeChat（非流式，≤1200 token，90 秒超时）：system「你是秦放。」+ 卡面 description/personality/scenario + 他在本群的记忆（用临时把他放回 participantIds 的副本读 memoriesForConversationCharacter + memoryEntries）；user = 被移出那条灰字为止的群聊（phonePromptHistory，id ≤ kickId，24 条）+「你被周惟惟移出了群（理由：…）。想回去的话写一句入群申请给她；不想就回[不申请]。」（被拒过加一句「她上次拒绝了你的入群申请。」）。没加别的规则。
- 申请卡：phoneNotice + phoneKickApply（不进角色记录、不算发言/未读），PhoneKickApplyRow 居中白卡「秦放申请重新入群：“…”」+ 拒绝 / 同意；处理过的只显示「已同意 / 已拒绝 / 已失效」（状态看 holding + kickOutcomes，不改消息本身，免得被一轮聊天的旧列表盖掉）。群里正在聊时申请先存在 holding，空下来再贴（postPhoneApplies）；mergeMuteLines 也会接上 phoneKickApply 消息。同意 = rejoinPhoneMember（放回原位、删留置、灰字「秦放已重新加入群聊」进记录）；拒绝 = 灰字「你拒绝了秦放的入群申请」（记录里「群主周惟惟拒绝了…」），去掉申请、wokeAt = 现在，5 分钟后再叫。一人一次只一份申请。
- 入口：① 群里点群友第一个头像 → 卡片「拍一拍 / 禁言 / 移出群聊」。② 聊天信息 → 点成员 → 禁言框最下面红字「移出群聊」。都弹 PhoneKickSheet（一行理由可不填 + 取消 / 移出）。聊天信息里有人被移出时多一块「已移出（留置区）」：头像、名字（有申请时红色「申请中」）、「今天 21:30 移出 · 理由」、「拉回群」「彻底删除」（confirm；只删留置、绑定、渠道、storySeen、禁言，不删角色、不删消息、不删记忆）。有待处理申请时 ••• 右上一个小红点。样式 phone-wechat.css 末尾 v419 段，无 backdrop-filter；浮层是 div，无 header、无 accept。
- 已知小事：移出时如果他还在禁言中，禁言不动（到点照样出「…的禁言已到期」）。叫醒只在本机 App 开着时跑（没走 role-wake / 中转站）。
- 测试 src/phoneKickV419.test.ts（排除挑人 + 人数、灰字 + 记录写法、5 分钟节奏 + 打开补叫一次 + 有申请不叫、请求内容不加规则、解析、同意/拒绝、记忆保留、群设置保留绑定、入口渲染）；phoneMuteV418（投票人那行）/ wakePackage 随改。**未真机，没在浏览器里点过**。

### 2026-12-19 v418（Hark）小手机群聊禁言（群主禁言，像微信）
- 她说：「谁说话一直违规，我可以对他禁言，禁言也会在群里发布给群员知晓」；补充：角色老是模板式催饭，要能禁言、可以写一句理由（可不填），理由也让大家看到。
- 新文件 src/phoneMute.ts（纯函数）：`conversation.phone.mutes = { [角色id]: { until, at, label, reason? } }`（until null = 直到解除；跟着对话存 → 完整备份/恢复自动带）。时长 `PHONE_MUTE_DURATIONS` 10分钟 / 1小时 / 12小时 / 1天 / 直到解除；理由一行 ≤30 字。`isPhoneMuted` 按时间戳判断；`sweepPhoneMutes` 收到期的；`phoneMuteRemaining`「还剩 …」；`mergeMuteLines` 见下。
- 灰字：`phoneMuteMessage` = phoneNotice（居中灰字，不算发言/未读，可以 × 删）+ `phoneMute { kind, targetId, targetName, history }`。她看到「你已将秦放禁言1小时（理由：模板催饭）」「你已解除秦放的禁言」「秦放的禁言已到期」；`phonePromptHistory` 里**只有这种 phoneNotice** 会进角色们的记录，变成一条 user 位的「〔群消息〕群主周惟惟将秦放禁言1小时（理由：模板催饭）」/「群主周惟惟解除了秦放的禁言」/「秦放的禁言已到期」。别的系统小字（没连上、剧情更新）照旧不进。**没往任何提示词里加规则**（测试拦着群规/最后检查里出现「禁言」）。`phoneUnanswered` 跳过禁言灰字（夹在她这串中间不算断开）。
- 不让他说话（App.tsx runPhoneTurnInner）：每轮开头 `sweepPhoneMuteExpiry`（到期的收掉 + 灰字）；`mutedNow` 每次都读最新的（轮到一半被禁言也算）。present（自己插话 / 她叫到名字 / 引用）、她 @ 的、@所有人、角色 @ 叫出来的（queueSummons，含【拍一拍】带出的 @）、插队券、游戏顺序、踢人投票的投票人，都先去掉禁言中的人。她只 @ 了禁言中的人（只发 @ 或 @ 加话都一样）→ 谁也不回，toast「秦放禁言中」。私聊不管禁言。
- 他正在回时被禁言：`setPhoneMemberMute` 发现正在回的就是他（generationSpeakerRef）→ 记进 phoneMuteDropRef 并只 abort 这一个请求（不改 stop revision，这一轮别人照常）；generateAssistant 的 aborted 分支 / 正常完成前都过 `mutedAway()`：丢掉这条、标 phoneMuteDroppedRef，runPhoneTurnInner 当他这次没开口，接着挑别人。
- 一轮进行中加进来的灰字（禁言、解除、到期）：每位开口前 `mergeMuteLines(groupMessages, 最新存储)` 接到这一轮手里的记录末尾，免得 generateAssistant 用旧列表把它盖掉；设置时同步写 conversationsRef.current。
- 到期：打开群聊（page==='chat'）就 sweep 一次；开着时按最近的到期时间 setTimeout 到点再 sweep。
- 入口：① 群里点群友消息的第一个头像 → 卡片（以前只有带心声的头像能点开；现在群里没心声也开，卡上只写名字）→ 拍一拍旁边「禁言」，禁言中显示「禁言中 · 还剩 …（理由）」+「解除禁言」。② 聊天信息 → 成员头像可点（名字下小字「禁言中」）→ 同一个选择框 PhoneMuteSheet（src/PhoneWechat.tsx：五档时长 + 理由输入框，已禁言时显示还剩多久 + 解除禁言；div 浮层，无 header、无 accept）。头像角上一个白底小 🔇（.pwx-avatar.is-muted::before）。样式 phone-wechat.css 末尾 v418 段，无 backdrop-filter。
- 顺手修：心声卡上的「拍一拍」走的是 patAvatar 双击判断，单点一次拍不出去（v412 起）→ 改成 patNow 点一下就拍。群里第一个头像现在单击开卡片，所以那个头像不再双击拍一拍（卡上有按钮）；后面几个气泡旁的头像照旧双击拍。长按 @ 不变。
- 测试 src/phoneMuteV418.test.ts（时长/到期/还剩多久、三种灰字 + 理由、进记录的中性写法、没加规则、灰字不断开她那串、挑人排除、接线、入口渲染）；phoneFreeGroupV417（cap 那行改成 order）/ wakePackage 随改。**未真机，没在浏览器里点过**。

### 2026-12-19 v417（Hark）小手机群聊放开：谁想回谁接，像真人微信群
- 她说：「谁想回谁接都可以」，不要一轮最多 3 个；「像人类微信群一样」——有时没人接、有时几个人一下子接上、角色之间闲聊也行，人和人之间要有点像打字的停顿。
- 去掉：`PHONE_GROUP_CALLS = 3`、`PHONE_GROUP_BANTER_P`（30%）、45% 两人；@ 4 个以上 / @所有人 不再截到 3 个。
- phoneGroupTurn.ts：`planPhoneGroupTurn` 只定「排好的人」——@ 了谁就全是谁（不限人数，按 @ 顺序）；@所有人 = 全员按相关度；没 @ = 打分最高的一个。新 `pickNextPhoneSpeaker`：每回完一条挑下一个——不挑刚说完的、不挑上一条之后已经 [不接话] 的；打分 = 随机 0–0.9 + 被上一条角色消息点到名 +3 + 她这串叫到/引用/@ 了但还没开口 +1.5 + 最近活跃 +0.8/+0.4 − 这轮已说条数×0.7；然后掷一次「有没有人接」：0.72×0.82^(已说条数−1)，被点名 +0.4、她叫到没开口 +0.25，分数为负减半，封顶 0.95；掷不中 = 没人接，这轮结束。挑中的人挂原来那句可以 [不接话]（v414 已有），上一条是角色说的时一半概率（被点名时一定）挂原来那句「接着群里别人刚说的话聊…」。没加任何新提示词。新 `phoneReplyGap`：35% 150–500ms（紧跟着插嘴），其余 400–1600ms。
- 停下：连着 `PHONE_GROUP_DECLINES_TO_END = 2` 个人 [不接话]；或掷出来没人接；或没候选人；隐藏上限 `PHONE_GROUP_CEILING = 12` 次请求（含 [不接话] 和角色 @ 叫出来的；不是设置、她看不到）。停止 / 她又发（abortConversation 改 stop revision，停顿后也会检查）/ 出错 / 没发出去 → 照旧停。请求仍一个一个来。
- App.tsx runPhoneTurnInner：for 循环改 while；先走排好的队列（含角色 @ 叫出来的 queueSummons，上限按 12 − 已请次数），队列空了再 pickNextPhoneSpeaker。接着聊挑出来的人 explicitlyMentioned=false（可以不接）；被 @ 的、被群友 @ 叫来的照旧必须回（v416 重试）。私聊、游戏顺序（options.order）不接着聊，跟以前一样。v416 只发 @ 不留气泡 / 3 秒连发 / 长按 @ 都没动。
- 测试 src/phoneFreeGroupV417.test.ts（没有 3 人上限、挑人规则、越聊越不容易有人接、500 轮模拟不超 12 且有长有短、停顿范围、接线）；phoneGroupTurnV414 / phoneMentionV416 / wakePackage 随改。**未真机，没在浏览器里点过**（单测 + 构建）。

### 2026-12-19 v416（Hark）小手机群聊 @ 谁谁一定回
- 她录屏（群「小群～戏外小手机（9）」）：秦放刚回完 → 选人框选谢聿衡 → 输入框只有「@谢聿衡 」→ 发送 → 没气泡、谢聿衡也没回。
- 真正原因（v414 连发引入）：群聊发送时 `stripParticipantMentions` 把 @ 去掉 → 只剩空字 → 不建她的消息（userMessage=null），但照样 `armPhoneBurst` 等 3 秒；到点 `firePhoneBurst` 里 `if (!phoneUnanswered(...).length) return`——最后一条是秦放的，「还没人回的那串」是空的，带着的 @ 直接丢了。v414 以前是直接调 runPhoneTurn 所以没事。顺带查出的第二个坑：`takePriority`（商店插队券）在 @ 一个人时会 `slice(0,1)` 把被 @ 的人顶掉。解析器本身认得选人框的「@名字 」，零宽字符 / 特殊空格以前不认（现在认了）。
- 改法（App.tsx sendMessage 群聊分支 + runPhoneTurn + firePhoneBurst；纯函数在 phoneGroupTurn.ts）：
  - `parsePhoneUserMentions`：去零宽字符（U+200B–200D/2060/FEFF/00AD），@ 后允许各种空格（NBSP、U+2000–200A、U+2005、U+3000），三字名可只写后两字，全角＠，@所有人/全员。`isPhoneMentionOnly` = 去掉 @ 后只剩空白/标点。
  - 只有 @（小手机群聊、无图无表情无游戏）：**不建任何气泡、也不加系统提示行**；走连发那条路 `armPhoneBurst(..., everyone, summon=true)` 再立刻 fire。fire 时没有未回的那串但 summon 有 @ → `runPhoneTurn({ summon:true, mentionedIds, everyone })`：被 @ 的人以 continueWithoutUser 请求，挂一句 `phoneSummonNudge`「{她}在群里 @ 了你，接着最近的聊天回她。」（只进这次请求）。她之前已经有一串在等 → @ 并进那串马上回。还有人在回 → 800ms 后再看（不会丢）。
  - @ 加别的话：小手机里**不再去掉 @名字**，气泡原样（像微信），只去零宽字符；普通（非小手机）群聊照旧去掉。
  - @ 了人（plan.mode==='mention'）不用插队券。
  - 被 @ / 被引用 / 被群友叫到（explicitlyMentioned）的人回 [不接话]：再请一次（`phoneMentionRetryNudge`「{她}在群里 @ 了你，直接回她，一句一行。」），还是不说就报错「X这次没回出来…」，不再悄悄跳过。本来被 @ 时就不挂「可以 [不接话]」那句（allowSkip 只在 natural）。
- 测试 src/phoneMentionV416.test.ts（只发 @ 的三种来源 + 零宽/特殊空格 + 多人/所有人；@ 加话；插队；[不接话] 重试）；wakePackage 版本断言随改。**未真机，也没在浏览器里点过**（单测 + 构建）。

### 2026-12-19 v415（Hark）小手机聊天背景 + 去掉「分段气泡」开关
- 她截图：群「聊天信息」里还挂着「分段气泡（按句子一条条显示…）」开关；要像微信「设置当前聊天背景」那样给小手机换壁纸。
- 分段气泡：PhoneChatInfo 的开关整块删掉（私聊、群聊都是同一个组件）；App.tsx 不再读 `weijing.phoneSplitBubbles`，小手机渲染固定 `splitPhoneBubbles(text, { short: false })`（v412 起的一行一个气泡），开机顺手 removeItem 旧键。phoneBubbles.ts 删 PhoneSplitSetting / readPhoneSplit / writePhoneSplit（只有小手机用过；普通聊天从来不读这个设置），capPhoneBubbles 留着（测试还用）。
- 聊天背景（照顾祁砚 index.html `xsjStoreImage` / `xsjShrinkImage` / `.xsj-wall`：图缩到长边 1600px 的 JPEG 存 IndexedDB，聊天后面单独一层画，`xsj-has-wall` 时时间/名字换浅色带字影）。顾祁砚只有一张全局的；这里按微信分两级。
  - 新文件 src/phoneWallpaper.ts：durable 键 `weijing.phoneWallpapers` = `{ all?: {image,dim,ts}, chats: { [对话id]: {image,dim,ts} } }`（加进 backupStore DURABLE_KEYS → 完整备份带走、恢复写回）。image 空 = 微信浅灰 #ededed；dim 0–0.6 = 盖黑色遮罩。显示顺序：这个聊天自己的 → 所有小手机聊天的 → 微信浅灰（`resolvePhoneWall`）。选图 `phoneWallFromFile`：1600px / JPEG 0.82，透明处垫浅灰。读失败（state≠ok）一律不让改不存（v413 / 顾祁砚 1.0.129 同款）。
  - 新文件 src/PhoneWallpaperPage.tsx（div 浮层，复用 .wx-info-*，不用 header）：页签「当前聊天 / 所有小手机聊天」、带名字+时间+两种气泡的预览、从相册选择（隐藏 input type=file，无 accept，按钮 ref.click()）、当前聊天：跟随所有小手机聊天 / 微信默认浅灰；所有聊天：恢复默认（微信浅灰）；有自己的图时出「调暗背景」滑条（存盘防抖 400ms）。
  - 入口：小手机聊天右上角 ••• → 聊天信息 →「设置当前聊天背景」（在「查找聊天内容」下面，右侧小字：自己的图 / 浅灰 / 跟随默认）。「聊天设置（背景、模型、记忆）」改名「聊天设置（模型、记忆）」；主题与背景页在小手机聊天里多一行提示：小手机背景在 ••• 里设，这里只管普通聊天。
  - App.tsx：`phoneWallActive`（page==='chat' 且小手机）时 `shownWallpaper = phoneWallAsChatWallpaper(...)`（图 + 黑遮罩 dim / 无图 = #ededed 底色），只给画布那一套用：WallpaperLayers、has-wallpaper + wallpaper-light/dark 取色、刘海顶色 --wall-top；磨砂 frostSource 小手机里关掉。**编辑普通壁纸仍是 displayWallpaper / wallpaperEditKey**，小手机背景不会写进 chatWallpapers（避开 v384 那种副本泄漏）。所以小手机聊天现在不再显示主题/普通聊天壁纸（她 3040 截图里本来就是浅灰）；普通聊天、人格窗口完全不变。
  - 看得清：phone-wechat.css 末尾 v415 段——浅色图名字深灰 + 白色字影、深色图沿用 v412 白字黑影；时间条黑 30% 底白字；系统提示 / 加载更早 / 上下文摘要分隔 / 版本切换条在有图时都是黑 32% 小胶囊白字。无 backdrop-filter。
- 没做：删聊天时不清它那份背景（很小，留着无害）。
- 测试 src/phoneWallpaperV415.test.ts；wakePackage 版本断言随改。本地 Chromium 390px 看过（/workspace/work/pwx415b.py：聊天信息没有分段气泡、背景页、选一张深色图后聊天、所有聊天页签；IndexedDB 里存的约 37KB）。**未真机**。

### 2026-12-19 v414（Hark）小手机：大家自己决定回不回 + 连发 + 长按头像 @（照顾祁砚 1.0.124 / 1.0.121）
- 顾祁砚的做法（已核对 fantastic-guacamole index.html `xsjGroupPlan` / `xsjGroupReply` / `xsjBurst*`）：**没有单独的调度请求**，谁回是本地打分；每个人自己的判断靠回复里写 `[不接话]`。照搬，不另加请求。
- 新文件 src/phoneGroupTurn.ts（纯函数）：`planPhoneGroupTurn`——@ 了人 → 只有被 @ 的、按 @ 顺序；@所有人 → 全员按相关度排；没 @ → 随机底分 + 她话里叫到名字 +4、被引用 +4、最近说过话 +1.5/0.8/0.4，取 1 人（45% 两人，叫到 ≥2 人就两人），再 30%（`PHONE_GROUP_BANTER_P`）多一个接别人话的。上限 `PHONE_GROUP_CALLS = 3`：一轮最多 3 次请求，角色 @ 别人叫出来的（queueSummons）也算在里面；@ 了 4 个以上 / @所有人 也只到 3 个。
- App.tsx `runPhoneTurn`（群聊 + 私聊 + 「让大家自己聊」+ 游戏都走它）：一个一个请、从不并发；第二个人起、不是被叫来的才挂一句「这轮没什么想说的，就只回一行 [不接话]。」；接话那位挂「接着群里别人刚说的话聊一两句，也可以顺带回她。」——只进这次请求（phoneNudge），角色提示词里没有任何调度说明。`[不接话]`/`[已读]`（可带心声）在 generateAssistant 里一出来就丢掉占位、不重试（phoneSkipRef），流式也不闪；私聊里出现就剥掉。出错 / 没发出去 / 停止 → 后面的人不再请（顾祁砚同款，以前小手机是跳过继续）。引用不再当 @：被引用的人 +4 分（几乎总是先回），别人也可以接。
- 删掉：「聊天信息」里的「谁来回」（自然聊天 / 旁观插话 / 全员回复 / 指定发言）整块，`phone.mode` 不再读（字段留着兼容旧存档）；旧的调度请求 buildSmartPickPrompt、每个潜水的人一次的「话筒」请求 buildMicPrompt、selectPhoneSpeakers / pickPhoneRepliers / pickPhoneChatters / lurkFallback 和它们的测试。普通（非小手机）群聊的 groupReplyMode 没动。
- 连发（顾祁砚 1.0.121）：小手机发送（字、表情、粘贴的表情、图）先不请模型，`armPhoneBurst` 等她停手 3 秒（`PHONE_BURST_MS`，打字也会重新计时，`touchPhoneBurst`），从第一条起最多 15 秒（`PHONE_BURST_MAX_MS`），到点 `firePhoneBurst` 把最后一条角色回复之后她的那一串（`phoneUnanswered`）一起交给 runPhoneTurn；这一串里 @ / 引用到的人累计着。还有人在回 → 800ms 后再看。离开这个聊天（换聊天 / 离开聊天页）立刻回；输入框空着点「发送」= 说完了，马上回。编辑重发、游戏、礼物不等。
- 他们在回时她又发（顾祁砚 xsjSettleBeforeSend）：小手机里有字/图时键是「发送」（`showStop`），点了先 abortConversation（停住当前的人、后面排着的不再接），再把她这条接上、重新计时；表情同理（以前是 toast「等他说完再发」）。输入框空着时键仍是 ■ 停止。两个人之间那一下也算在跑（phoneTurnRunningRef），防止旧一轮把她新发的消息盖掉。
- 长按群友头像（群里、别人的头像）460ms → 输入框末尾加「@名字 」（`appendMention`，不重复），松手聚焦输入框；长按过的那一下不开心声卡、不拍一拍；点一下照旧。挪 >10px 取消。`.pwx-avatar` 加 -webkit-touch-callout:none / user-select:none，contextmenu 也拦。
- 测试 src/phoneGroupTurnV414.test.ts；phoneGroup / phoneSummon / quoteReply / storyComposer 测试随改。**未真机，也没在浏览器里点过**（只跑了单测 + 构建）。

### 2026-12-19 v413（Hark）小手机表情包（照顾祁砚 1.0.118 / 1.0.120 / 1.0.129）
- 表情库：src/phoneStickers.ts，durable 键 `weijing.phoneStickers`（[{id,name,dataUrl,ts}]，加进 backupStore DURABLE_KEYS，完整备份带走、恢复写回 IndexedDB）。gif/webp/apng ≤3MB 原样存（会动），≤400KB png 原样，其余压成 ≤512px（png 保留透明 / jpeg）。读失败不当空：state≠ok 时一律不存（顾祁砚 1.0.129 教训）。名字 ≤16 字，iPhone 粘贴来的 image.* / 粘贴.* 自动叫「表情N」。
- 面板：src/PhoneStickerPanel.tsx 代替 v412 的 PhoneEmojiPanel（😊 键）：页签 ♡ 我存的（＋ 文件选择无 accept、「粘贴」= navigator.clipboard.read()；点一张直接发；长按 520ms / contextmenu → prompt 改名，清空 = 删除）| 动 = 58 个 Google Noto Animated Emoji（CC BY 4.0，面板只画系统字形，发出去才从 fonts.gstatic.cn → .com 取 512.webp，再失败显示系统字形）| 😊 = v412 系统 emoji 插进输入框。
- 粘贴：输入框 onPaste（只小手机）里有图 → 不进输入框，PhonePasteSheet「当表情发（默认）/ 当照片发」+「同时存进我的表情」。当照片发 = addChatImages 进输入栏。
- 她发：sendMessage 第 5 参 stickerSend（不清草稿、不动待发图）。库里那张：text `[表情:名字]` + sticker {name, favId}（不拷图）。粘贴的：images = ≤360px 静态 png（这一轮给模型看，之后走 v250 图记归档），text `[表情]`，sticker.anim = ≤1MB 原动图；勾了存进库就只记 favId 不存第二份。
- 他发：提示词只加一条 system（`phoneStickerNote`，在 phoneFinalGuard 前，群聊/私聊都有）：单独一行写 [表情:名字]、偶尔发，列她起过名字的（≤40，「表情N」不列）+ 内置名字。正文里原样存 `[表情:x]`；显示时 splitStickerSegments 拆出来（也认他照抄的「（发了一个表情：哼）」、全角［］），pickSticker：库里同名 → 相近 → 内置相近 → 库里按名字固定挑一张 → 内置固定一张 → 小文字「🙂 名字」。挑选是显示时现算的：她改库后旧消息里「固定挑」的那张可能换。列表预览写 [动画表情]。
- 显示（App.tsx 小手机那段）：表情不带气泡 .pwx-sticker（≤130px）；内置动图只让最近 30 条消息里的动（NOTO_ANIM_RECENT），更早的画字形。长按表情也出 v412 的菜单。
- 顾祁砚没有「长按消息 → 添加到表情」，这里也没做（粘贴时勾选存进库可以代替）。
- 测试 src/phoneStickersV413.test.ts；Chromium 390px 截图看过（/workspace/work/pwx413.py：聊天里三种表情、面板、动页签、粘贴弹层、发送后存库）。**未真机**。

### 2026-12-19 v412（Hark）小手机仿微信（照顾祁砚 1.0.116 小手机 + 心声）
- 她截图：小手机里谢聿衡一大块白字 + 底下灰色动作旁白，不要；要顾祁砚那种微信。
- 渲染（App.tsx renderChatMessage 里 `if (activeConversation?.phone)` 那段，样式 src/phone-wechat.css，最后 import，类名 .pwx-*）：他一行一个白气泡带小尖角、每个气泡都有 40px 方圆角头像，群里头像旁写名字；她的绿气泡 #95ec69 在右；没设壁纸时底色 #ededed；顶栏 ‹ 标题 •••。小手机不再用档案/布丁主题（archiveTheme 在小手机恒为 null）。旧消息：splitPhoneBubbles(text, { short: false }) 按行拆，>90 字的旧段落按句号切成 ≤60 字几条；（…）/*…* 动作不显示在气泡间，收进头像后面的卡片；整条只有动作 → 气泡「……」。分段气泡开关（phoneSplit）开着时仍按旧的细切+上限。
- 长按（src/usePhoneLongPress.ts，460ms，挪 >10px/抬手/滚动取消，contextmenu 也行）→ PhoneMessageMenu（src/PhoneWechat.tsx）气泡上方深灰条：复制 引用 收藏 删除 重新生成（+ 最后一条私聊「接着说」、「更多」= 旧的操作面板：编辑/撤回/分线/转到群里）。消息上的 ☆ ••• ▶ 时间都不画了；多版本时消息下面一行「‹ 第 n / m 版 ›」。
- 心声（src/phoneInnerVoice.ts）：提示词让他最后一行写 `[心声:…]`；生成时先 extractInnerVoice 再清理，withInnerVoice 放回存储正文末尾（重新生成各版各带）。cleanPhoneOutput / phoneStreamPreview 一律剥掉（显示、引用、复制、发回模型、群聊/私聊互看都看不到）。有心声或旧动作的那条第一个头像右上小白点，点头像弹 PhoneVoiceCard（点哪都关，卡里留「拍一拍」，因为这个头像的点按不再拍一拍）。
- 提示词（phoneGroup.ts phoneWechatStyle，群聊规则第 4 条、私聊第 3 条共用）：一句一行、一到五行、只写说出口的话、不写动作神态旁白心理、最后 [心声:…]（≤40 字）；最后检查/私聊投递/内部分析重试三处「完整连贯、分自然段」改成「一句一行」。
- 输入栏（同一个 .composer，键盘逻辑不变）：语音键（只 focus 输入框）| 输入框 | 😊（PhoneEmojiPanel 48 个系统 emoji，插进输入框）| ＋（有字/有图/生成中变绿色「发送」/停止）。整条贴底、无圆角、无 blur。
- 测试 src/phoneWechatV412.test.ts；phoneGroup / themeFrostnote 两条断言随改。本地 Chromium 390px 截图看过群聊、长按菜单、心声卡、表情面板；**未真机**。

### 2026-12-16 v399（Hark）
- AI 工坊窗口 ••• 底部弹层改右侧抽屉，分「一起做卡」「会话」两组，子页：头像与名字、参考卡、快捷说法、模型与渠道、已压缩会话记忆、草稿预览。顶栏头像点一下直接进改头像名字。

## v399（2026-12-16）工坊助手长期记忆 + 人设
- 聊天记录单独存 `localStorage['weijing.workshopCopilotLog']`（最多 200 条，只存文字）。换卡、生成新卡、保存、清草稿都不清；只有「清空会话」清。
- 压缩不再删记录：记 compressedThrough，未压缩满 30 条后台自动压，保留最近 10 条原话，摘要进记忆库（`weijing.workshop.copilotMemories`）。
- `recallOldTranscript`：每轮按关键词从旧聊天捞 ≤3 条（每条 ≤260 字）拼进提问。
- 记忆库面板顶部「助手人设」（`weijing.workshop.copilotPersona`，≤6000 字），`withCopilotPersona` 拼进 system；人设只管性格语气，JSON 格式要求仍在后面压着。
- 测试 src/workshopCopilotLog.test.ts；人设样式避开纯白（workshopWindow.test 会拦 #fff）。

## v399（2026-12-15，eba6f14）状态栏位置按分句判断
- 谢聿衡卡写「开头输出场景栏」被误判成状态栏放开头。outputSanitizer.ts 的 `statusPlacementFromRules` 改为按分句看，`placeStatusBlock` 放回结尾。不是卡的问题。

## v385–v399（2026-12-15）工坊助手
- v385 每轮带角色库目录，readCards 只读 ≤3 张参考卡；v386 主页「AI 工坊助手」整屏窗口 + 记忆库条目化（带发生日期，自动提炼，语义召回+关键词兜底）；v387 editCard 直接改原卡、同名认原卡、「更新原卡」。v388–v399 细节见 git log。

---
旧日记（交接日记（2026-10-17，Hark → 其他 AI，11/1 后交回））

## v384（2026-12-13）人格窗口壁纸认回各自的
- 症状：独立窗口里每个人格（虞山行等）都显示谢聿衡的形象图；v376 改回退顺序没修好。
- 存储没变过（v141 起一直是 chatWallpapers 里的 `persona:<人格id>:theme:<主题id>`，人格 id = `persona-<角色id>`），没有迁移删过它们。
- 病根（代码确认，真机数据没看到）：v376 以前人格在当前主题下没自己那份时，窗口显示主题共用图（`theme:<id>`，谢聿衡的）；在人格窗口里动一下壁纸开关/透明度/底色，`updateChatWallpaper` 写 `{...displayWallpaper, ...patch}` → 共用图整份存成了这个人格这个主题「自己的」。v376 只在「没有自己那份」时才回退，而且 `personaOwnPhoto` 还可能借到另一份副本。
- 修法（只读，不写不删）：`personaWallpaper` 先认「真是他自己的照片」——和主题共用图 / 别的角色聊天壁纸 / 别的人格壁纸是同一张的算副本（`isForeignPersonaPhoto`，角色自己聊天那张除外）；顺序：本主题自己的真照片 → 别的主题自己的真照片 → 角色聊天壁纸 → 本主题存过的副本 → 主题共用。之后在窗口里改就存成这个人格+主题自己的一份。
- 测试：personaAppearance.test.ts「v384 …leaked copy…」。

## v380（2026-12-13）新主题「玫瑰塔罗」rosearcana
- 从顾祁砚 1.0.93–1.0.96 搬来（她小红书看到的角色卡状态栏配色，说「好看死了」）。`src/theme-rosearcana.css`（main.tsx 在 ember 后 import），App.tsx builtInThemes 在焦糖暮色后，ChatThemeMode / personaAppearance 加 'rosearcana'，frostSource 加它（壁纸磨砂走 frost-canvas）。
- 浅色：他=奶白卡+玫瑰粉边+顶部粉金 3px 彩条（画在 background 第一层，不用 overflow:hidden）；对白 #cc7488 + 粉荧光笔；「」心声=浅粉小框；她=浅薰衣草紫 #f4eefa→#e9def4，名字淡紫 #a585c2；名字衬线 + 金 ✦（气泡 .message-bubble-author、平铺 .message-author>span）；头像深可可底+粉环+金环。
- 覆盖主聊天/长剧情（同 .chat-page）、群聊、人格窗口（.chat-canvas）。headless 390px 截过气泡/平铺。未真机。

## v375（2026-12-11）焦糖暮色磨砂真生效 + 铺宽
- 真机：v374 气泡只是半透明，照片清清楚楚——backdrop-filter 在 .message-list 滚动层里取样不到壁纸（同 v369 frostnote）。
- 改：App.tsx frostSource 对 ember 也开；frostBackdrop.ts FROST_TARGETS 加 ember 的 .message-flat-body/.message-content-bubble/.message-content-rich；theme-ember.css .frost-canvas 时 ::before 背景 = 咖啡纱 + var(--frost-img) 对齐。
- 铺宽：ember 聊天 .message-list 左右 8px，气泡 padding 13/12，她的气泡 max 92%。

## v374（2026-12-11）新主题「焦糖暮色」ember
- 她发来小红书「高级感网页配色」棕橙那套（#5B4632 棕底、#C8792C 焦橙、金色衬线标题），顾祁砚那边先做了墨绿夜红（1.0.78–1.0.83），这里照同一思路做。
- `src/theme-ember.css`（main.tsx 在 warmtea 后 import），App.tsx builtInThemes 在暖茶笺后、ChatThemeMode / personaAppearance 加 'ember'。
- 只有 `.chat-canvas`（聊天、人格窗口）变深棕：#5B4632→#33261B 渐变 + 右上淡橙光；**整张画布不改 color**（弹出菜单/面板是浅底，继承浅字会看不见——顾祁砚 1.0.78 的消息菜单就是这样白底白字），只给消息、顶栏标题、输入框写浅色字。其他页面奶油浅底 + 焦橙。
- 他的气泡浓咖啡 + 左焦橙线，她的气泡焦糖棕；名字 Didot/Bodoni 72 金色字距 + 小橙线；头像圆形咖啡空隙 + 外环（他橙、她香槟金）；“双引号”焦橙小胶囊，「直角引号」左橙线。
- 有壁纸（.has-wallpaper）时气泡磨砂：模糊在 `::before`（absolute, z-index:-1, 父 isolation），blur(18px)，字不进模糊层。
- 正文字体没换（她嫌汇文明朝累眼，用系统字）。测试 `src/themeEmberCss.test.ts`。未真机验证；深色主题可能还有没覆盖到的浅色假设，等她截图。

## v373（2026-12-09）启动提速：不再长时间纯白屏
- 起因：她说这两天打开时常常很久纯白。查了启动路径：React 首屏只读 localStorage，IndexedDB / role-wake / 推送都在首屏之后异步，不挡画面；挡画面的在 HTML/JS 加载这一段：
  ① **（确定的缺陷）sw 换代把外壳一起删掉**：每次发版新 sw 激活时删旧缓存（含 APP_ROOT 外壳 + JS/CSS），新缓存只有立绘；controllerchange 自动刷新后，导航找不到缓存外壳→无超时等网络，再从 GitHub Pages 现下 ~2MB（index js 1.4MB + css 430KB）才出画面。即使有缓存外壳，网络 1.5 秒内回来的新外壳也会被直接用上，它引用的新 assets 同样要现下。这几天 v367–v372 连发 6 版，等于几乎每次打开都撞上一次“全量重下”，网络慢时就是长时间白屏。
  ② **（高度怀疑）第三方字体 CSS 挡首屏**：index.html `<head>` 里 `fontsapi.zeoseven.com/256/main/result.css` 是普通样式表（v178 加的），iPhone 会一直白屏等它；那个字体站慢或挂住时就白很久（和发版无关的“有时候”）。
  ③ role-wake / 推送 / 中继 fetch 没超时（zhouweiweihome.top 实名过期可能挂住不回）：不挡首屏（都在 0.9s/9s 之后、不同域名不占 GitHub 连接），只是请求会一直吊着；顺手加了超时。
- 改：
  - `public/sw.js`：install 时下载新外壳并解析出 `assets/*`，60s 超时逐个存进新缓存，全部到齐才存外壳；下不到就把旧外壳+旧 assets 搬进新缓存（activate 删旧缓存后仍有完整外壳）。导航：网络新外壳只有在它的 assets 全在本机时才用，否则用本机外壳秒开，后台把 assets 下齐再换外壳（下次打开就是新版）。其余同源请求有缓存时网络最多等 4s。
  - `index.html`：字体 CSS 改 `media="print" onload="this.media='all'"`（不挡首屏，先系统字体，到了再换）；`#root` 里放「惟境 启动中…」（4s 后加一行「网络有点慢，正在加载」），React 挂上时自动替换。
  - `roleWake.ts` inbox 8s / sync 20s、`personaPush.ts` post 20s、`relayService.ts` getRelayResult 8s 超时（AbortController）。
  - 测试 `src/fastBootV373.test.ts`。数据格式、存储都没动。未真机验证。
- 注意：v372 的旧 sw 还会让“升到 v373 这一次”走老逻辑，可能还慢一次；之后每次发版都会在后台先下好再切。

## v372（2026-12-09）独立窗口「TA 的小天地」日记可折叠
- `PersonaAgencyPanel.tsx`：日记标题行右侧加「展开 ▾ / 收起 ▴」按钮（`.persona-diary-fold`，沿用 `.persona-album-head button` 样式），默认收起，状态存 localStorage `weijing.personaDiaryOpen`。顺手把 runtimeDiagnostics 的 APP_VERSION 从漏改的 v370 补到 v372。

## v371（2026-12-08）小心思/主动消息像真的醒来（移植顾祁砚 1.0.75）
- 起因：她说定时唤醒的消息只会看上下文回一条像客服的话。根因在服务器端：① role-wake（仓库 mxu88945-lgtm/role-wake，三个 app 共用）只发一条 user 指令「请判断现在是否真的想主动找用户。想发就只写一两句」，没有 system；惟境给它的人设是人格窗口第一条 system 或长剧情的「描述+开场+系统」，被截成 6000 字；近况 8 句、无时间；不知道她上一条多久前、上次主动发的什么、回没回。② 推送服务 push.zhouweiweihome.top 的「TA 主动来找你」：提示词在那台 worker，代码不在仓库，改不到。③ 收进人格窗口的主动消息没有任何标记，下一轮请求里看不出那是他自己几点主动发的。
- 改（`src/roleWake.ts`）：`buildWakePackage`/`wakeHistoryRows`（≤40 句/≤24000 字，图片占位、剥本轮背景，createdAt 早于 2000 年当没有）、`isWakeSkipText`、`WAKE_PUSH_RULE`、`wakeTimedRecent`、长剧情快照 `setStoryWakeSnapshot/getStoryWakeSnapshot`（内存，按对话）。`syncRoleWake` 透传 `wake`、`lastUserAt`（旧字段照旧）。`pullRoleWakeInbox` 丢 [不发]。
- 人格窗口：`planPersonaRequest` 多返回 `wake = { system: 第一条 system 原样, memory: memory-turn + people 两块尾巴 }`；`PersonaWindowPage` 的推送上下文改用 plan，近况换 `wakeTimedRecent`（每句〔时间〕、标出主动发的），附 `wake` 包 → `syncPersonaRoleWake` 带上。`PersonaMessage.proactiveSource?: 'role-wake' | 'push'`（normalize 保留），推送/小心思收件时写上；请求里这种消息开头加 `〔12月8日 周二 09:30·你主动发的〕`（`tlProactiveMarker`，绝对时间不破坏缓存，`DAY_MARKER` 认后缀会剥照抄）。推送上下文 system 末尾加 `WAKE_PUSH_RULE`（禁客服腔、看时间；不给 [不发]），推送收件箱的 [不发] 直接 ack 丢掉。
- 长剧情单聊：生成时 `setStoryWakeSnapshot(conversation.id, 第一条 system)`（缓存布局下是稳定前缀；群聊/导演/小手机不记），聊完 `syncRoleWake` 带 wake（system = 快照或旧人设摘要）。长剧情消息没有时间戳，worker 按最后同步时间算「她上一条多久前」。
- **隐私变化**：现在会把最近 ≤40 句原文 + 完整稳定前缀存进她自己的 role-wake worker KV（以前只发摘要）。
- worker 侧（醒来情境：现在几点/时段、她上一条多久前说了什么、上次主动找她回没回、召回记忆、可 [不发]、客服腔拦下）在 role-wake 仓库 `src/wake-prompt.mjs`，**要她自己 `cd role-wake && npx wrangler deploy`**；没部署前新字段被旧 worker 忽略，行为同以前。
- 测试 `src/wakePackage.test.ts`（同工作区有 role-wake 时和 worker 的 buildWakeMessages 对上）。没做：长剧情历史本身没有时间标记（v370 就没加），所以长剧情里主动消息不带〔·你主动发的〕。未真机验证。

## v370（2026-12-07）记忆时间标记（移植顾祁砚 1.0.72）
- 起因：顾祁砚那边她 12/6 早上闪到腰，12/7 傍晚他说成「早上闪到的地方」。惟境人格窗口同样：历史消息没时间、记忆注入只有「· 标题：内容」、连续性档案/提炼的原文 `[id] 名字：` 没日期。
- `src/timeLabels.ts`（纯函数，本机时区）：tlAbsDate / tlRelativeDay / tlRecallTime /〔日期〕标记 / tlHistoryDayMarkers / tlAbsolutizeRelative（今天早上/昨晚/前天/明天 → 绝对日期）/ tlMemoryDateText / tlMemoryPromptTag / tlParseExtractedDate / tlDateWithin / TIME_JUDGEMENT_RULE / ABSOLUTE_DATE_INSTRUCTION。2000 年前的时间戳当没有（测试和旧数据里的 createdAt: 1）。
- 记忆：PersonaMemoryEntry 新增可选 `happenedAt` / `happenedAtEnd`（normalize 保留）。`personaMemoryDate(persona, entry)`：happenedAt → 来源消息 createdAt（多条跨天 = 范围）→ createdAt → 日期未知；旧条目不改存储，现算。`[记忆:]`（personaMemorySaves）先按现在换绝对日期，happenedAt = 现在。提炼（extractThreadMemory）：提示词要求绝对日期并给 `date`，在这批对话 ±1 天内才用，否则按这批消息时间（跨天记范围）。
- 注入：核心记忆（稳定前缀）每条 `· [12月1日 周二] 标题：…`（只绝对日期）；相关记忆/TA 提炼（本轮背景）`· [12月6日 周日 08:05·昨天] …`。近况 36 小时、旧原文召回头改 tlRecallTime（绝对+相对，都在尾巴）。
- 历史：planPersonaRequest 里她每天第一条消息开头加 `〔12月6日 周日 08:05〕`（只请求里、绝对时间、同一条每轮一样）；模型照抄时 stripTurnContext 开头剥掉。滑出窗口压缩提要 evictedRecap 传 at 时按天标（只人格窗口传；长剧情不变）。personaContinuityTranscript（连续性档案 + 记忆提炼共用）每换一天第一句前标〔日期〕，档案提示词加 ABSOLUTE_DATE_INSTRUCTION。
- 规则：systemParts 新增 `time-rule`（记忆工具说明之后，稳定前缀）。personaGroupSoloBaseline.json 跟着加了这段（群聊=单聊逐字一致仍成立）。
- 界面：人格窗口记忆页每条小字最前「📅 12月6日 · 记于 …」。
- 没做：小手机（主聊天）和长剧情的记忆系统（memoryEngine / characterMemory）没加日期；客人记忆不改写相对日期。测试 src/timeLabels.test.ts。未真机验证。

## 两个仓库
- 惟境：mxu88945-lgtm/wewei-role-site（React+Vite+TS）。当前 v136，提交 787b98d。
- 顾祁砚：mxu88945-lgtm/fantastic-guacamole（单 index.html + src 模块）。当前 sw v206，提交 03838a9。

## 通用规矩
- 先 `git pull --ff-only`（她自己也会推）。
- 惟境：`npm run lint && npm test && npm run build` 全过才推 main。每次发版同时改三处：public/sw.js 的 CACHE_NAME、src/main.tsx 的 SERVICE_WORKER_RELEASE、App.tsx「应用更新」卡里的「当前版本：vNN」。不要提交 dist/。
- 顾祁砚：改 sw.js 版本号时，scripts/*-regression.mjs 里同一字符串要一起改；`npm test`（32 个文件）。`npm run build` 的 prebuild 会把锁屏/天气代码就地注入 index.html，不要把注入结果提交。index.html 里不要写 `function wxEnsureWidget` 这个名字（注入脚本靠它判断是否已注入；之前用 `wx-widget` 当标记，被主题 CSS 误触发，导致天气卡消失）。
- 她用 iPhone 主屏 PWA 测试：全屏弹层要处理键盘高度；按钮用 pointerup 防止要点两次；不要给每条消息加 backdrop-filter（会卡）。用 Python 改文件时，先读完再用 `with open(p,'w')` 写回，否则会把文件清空。
- 她说"没生效"时，先让她去 设置 → 应用更新 → 强制刷新到最新版，确认版本号。

## 今天做了什么
- 顾祁砚：新主题「暖光琥珀」(amberglow)，气泡改成更透的"液态玻璃"近似效果（底色约 12–20%，blur 3px，会跟随设置里的气泡透明度滑杆）。iOS 原生那种液态玻璃网页做不到，只能近似。
- 顾祁砚：修好天气/时间卡消失的问题（v206）。
- 惟境 v133：待发送图片的缩略图可以点开看大图。
- 惟境 v134–v136：新增「人格窗口」。
  - 首页「✧ 人格窗口」，可以从角色库添加多个角色，各自独立，可切换。
  - 每个角色可以开多个窗口，同一角色的窗口共用长期记忆。
  - 回复用小说正文风格。
  - 文件：src/personaWindow*.ts、PersonaWindowPage.tsx、persona-window.css，数据存在 `weijing.personaWindows`（state v2，有 threads）。
  - 前世记忆：只读读取该角色在小手机和长剧情里的记忆，作为他亲身经历的过去，上限约 1 万字。小手机也会只读看到他在人格窗口里的记忆，群聊里只给他本人。
  - 右上角 ••• 抽屉里有：窗口列表、新开窗口、记忆页、前世记忆开关、每个人格单独的模型/渠道选择、管理人格。
  - 记忆页能看「前世记忆来源」和请求预览。

## 待她验证 / 下一步
- 虞山行在人格窗口里曾经说话像客服，还说自己"没收到人设"。推断原因：她用的中转站只保留第一条 system 消息。v136 已经把人设、前世记忆等合并成一条 system 消息，并在她最后一条消息前加了一条提醒；测试见 src/personaWindowWire.test.ts。需要她在**新开的窗口**里验证，旧窗口里客服腔的历史会干扰。
- 如果主聊天以后也出现同样问题，到 chatApi / buildChatPrompt 去合并多条 system 消息。
- 设定里提到"美化/格式要求/html/css"的世界书条目，会被人格窗口当作显示规则跳过。如果她觉得少了设定，查这里。
- 没有任何一项做过真机视觉验证。

## v250（2026-11-15）图记 / 发图防卡死 / 档案头字号
- 图片：真图只在发出那一轮（含重新生成）发给主模型；那一轮【本轮背景】里加一句请他写 `[图记:≤40字]`（src/imageMemo.ts，界面含流式由 sanitizeAssistantOutput 剥掉），图记存在 `ChatImage.memo`。之后的请求只带「【此前发过的图片：图记】」（无图记：「【此前发过的图片】」）。她回指旧图（那张图/刚才的图/照片/图里/之前发的，或说到某条图记里的连续 3 字）时，只把最近一张匹配的原图临时附进这一轮（最多 1 张）。续演/自动活跃/应用事件那轮不发图。历史按条数取，带图不挤历史。测试：src/imageMemo.test.ts。
- 防卡死：prepareChatImage 每张 20s 超时（报错文字直接显示）；persistentStore 打开 6s 超时+重开一次，写入 15s 超时，失败不堵同键后续保存（src/persistentStoreTimeout.test.ts）。
- 字号：runtime-enhancements.css 的 `:where(h3, strong, b)` 15px 规则豁免整个 `.archive-heading` 与布丁胶囊、以及锁屏倒计时/状态时钟/红包金额/游戏图标/统计数字/未读角标等展示型大字；手机消息/学院/唱片名字改 calc(23px × 界面字号)。测试在 src/fontControls.test.ts。
- 花费（只报告未改）：人格窗口/长剧情历史按「记忆长度」条数（默认 47）不设 token 上限，长回复时历史是顾祁砚（8200 token 预算）的 1.5–2.4 倍；默认 maxTokens 8000（顾祁砚 2048）。

## v251（2026-11-15）最近原文按 token 封顶，滑出的不掉空白
- 窗口：src/historyWindow.ts `selectHistoryWindow`。人格窗口（personaHistoryWindow）和长剧情（buildChatPrompt / storyHistoryWindow）共用：「记忆长度」仍是条数上限；条数内最近原文 ≤ 8200 token（estimateTokens 估算）；至少保留最近 10 轮完整交流，10 轮本身超预算时只从最旧几条长回复开头往后剪（留结尾+【…前半已省略，完整原文仍保留】），最新 4 条永不剪；预算有余往前补，最后一条装不下就剪开头。设置键 `weijing.historyTokenBudget`（默认 8200，0 = 回到只按条数），没做界面。小手机不变。
- 不掉空白：①稳定区「滑出窗口的压缩提要」（evictedRecap，≤900 字，离窗口近的优先，替代旧的「原文衔接桥」）；②按需召回 src/evictedRecall.ts：滑出的消息按「一轮交流」切小段，用前世记忆同一个 recallPastLife（稀有度改 1/20、专有双字即可、只看她最新一句），每轮最多 2 段/1200 字，只进【本轮背景】尾巴，冷却 4 轮（人格窗口用 recallLedger；长剧情用 App 内存账本）。人格窗口里滑出那段不再走「旧原文」线（evictedHandled），已整理的旧原文照旧走它；③提前整理：档案边界后、窗口外的攒到 40 条（EVICTION_COMPRESSION_TRIGGER）就整理连续性档案，边界 = 当前原文窗口起点；老的 240 条规则留作兜底。连续性档案卡片按新口径显示「X / 40 条待整理」。
- 人格窗口本窗连续性档案改为完整发送（≤2400 字，以前只发前 1200 字，最新后半会丢）；PERSONA_MEMORY_BUDGET 6400→8300。
- 评测：src/historyWindowBench.test.ts（`MEASURE=1` 打印），v250 基线写在文件里；守护测试 src/historyWindow.test.ts、personaWindowMemoryRuntime.test.ts 末尾。
- 风险：滑出提要在第一条 system 里、每轮会变——中转站支持缓存时第一条 system 不再命中缓存（她现在的中转站不支持，按原始输入计费）。短回复（条数先到 47）时每轮反而多约 1.5k token（完整档案 + 提要）。

## v252（2026-11-15）主剧情窗口（长剧情单聊）每轮更省 + 混合召回
- 她说的「主剧情窗口」= 长剧情（非小手机、非人格窗口的主聊天，buildChatPrompt mode 'story' + cacheLayout）。v251 的 8200 token 原文封顶在这里已生效；贵在别处。
- 评测 src/storyPromptBench.test.ts（夹具 storyPromptBench.fixture.ts，典型酒馆卡 + 长会话，非她真实数据，`MEASURE=1` 打印分块）：v251 每轮 51.4k → v252 43.3k（估算）。剩下的大头：最近原文 ~8k、角色卡（描述/常驻世界书/美化协议/系统/开局/示例）~13k、压缩摘要 ~4k、核心记忆 ~5.3k、剧本场记 ~1.5k、长期记忆 ~3k、戏外近况 ~0.9k。
- 改动：①核心记忆（characterMemory.planCharacterMemory / characterMemoryPrompt(c, { fullBudget })）：长剧情里进行中的 + 最新的整条（≤3000 字），较早的每条一行要点（≤60 字，整段 ≤2200 字，再装不下的只留标题/从略），原文进按需召回池（promptBuilder.coreMemoryChunks，≤2 段/1200 字，只进尾巴，和滑出原文同一冷却账本；不问往事要 ≥3 字专有线索）。小手机/导演/关召回仍是旧口径整份 12000 字。②普通长期记忆（尾巴）按她最新一句 + 他上一条挑，≤4 份/3600 字（以前按整段最近原文挑，几乎每轮带满 8 份/6000 字）。③尾巴里重复的【上下文优先级】【角色消息美化连续性】改一句提醒（完整版在开头）；【用户主角控制权】仍整段重复。
- 混合召回（语义召回开着时）：personaPastLifeRecall.recallPastLife 的 semantic = 原始余弦（不按阈值删）。规则：没向量 → 原线索规则不变；有向量 → 强线索照旧；只靠一个两字专有词且没问往事 → 要向量 ≥0.6；问往事时向量 ≥0.55 也能想起；不问往事只靠向量不召回。段分 = 段内「行单元」最高分（chunkScoringUnits）。向量算一次存 IndexedDB（key 前缀 chunk|，对话 id chunk:<namespace>，不参与片段清理，按 namespace 清旧），查询只嵌她最新一句、3 秒超时。长剧情：滑出窗口那段（≤300 条）交给混合召回（messageScores），旧的【本对话旧日原文】块只补更深处的，不再重复。
- 评测（假向量 fakeEmbedder.fixture.ts，只比判法）：src/recallHybridBench.test.ts —— 前世 纯线索 17/18 → 混合 18/18（「怕什么来着」→怕打雷），闲聊误召 0；滑出原文 人格/长剧情 命中 10/10、误召 1→0（「工作好烦，不想上班」）。src/coreMemoryRecall.test.ts 核心记忆较早条目召回 纯线索 8/9、混合 9/9，普通话误召 0/10。v236 的「不问往事、一个词都没对上，向量 0.55 就带旧段」收紧为「向量 ≥0.7 且至少一个词对上」（personaRecallV236.test 已改）。
- 只报告未改：角色卡常驻世界书在长剧情不封顶（人格窗口封 4000 字）；压缩摘要 / 长期记忆 / 核心记忆三份讲的是同一批旧事；每 50 条自动总结（~30k token 一次，可能再加一次核心记忆提炼）+ 每滑出 40 条整理一次连续性档案（~15–25k token 一次），摊到每轮约 2–3k；正文缺失重试 = 整份再发一次；群聊每位发言人各发一整份；状态栏 + 场景栏 + 美化卡让每条回复多 ~300 输出 token。

## v253（2026-11-15）长剧情三层记忆去重 + 世界书审计
- 去重只在拼请求时做（src/memoryDedupe.ts，存储不动），只在长剧情（cacheLayout）：压缩摘要整份照发（剧情线）；核心记忆（characterMemory.planCharacterMemory 第 3 参 coveredBy=摘要）：非进行中且内容被摘要完整覆盖 → 只留标题行（原文进按需召回池）；被更新的同内容条目覆盖 → 不列（进行中的只和更新的进行中条目比）；长期记忆（promptBuilder.dedupeMemoryEntries）：按行/句去掉摘要、核心记忆（置顶的只和这两层比，开头逐字稳定）以及最近原文/滑出提要里已有的句子，只剩阶段标题的整份不发。
- 判法（保守）：句子 4 字片段 ≥85% 已出现，且每个字都落在已出现的片段里（换一个人名/数字/多一个「没」都保留）；不足 6 个片段不判。行首时间标注单独看：正文全重复时，时间点在上文出现过就整行不发，没出现过留「时间 + 正文开头 14 字…」指针。没做向量相似（会多嵌很多段、延迟），只有 n-gram。
- App 里 coreMemoryChunks(…, 摘要) 和 buildChatPrompt 用同一份摘要，语义分 key 对得上。PromptInput.dedupeMemory=false 只给评测量「去重前」。
- 提炼分工：压缩器提示词加一句（每件事一行，关系/承诺/状态写进那行，同事只写一次）；长期记忆总结的 user 消息（非小手机）加分工提醒（核心记忆里写过的一句带过）；核心记忆提炼两处提示词加「只写结论，不照抄总结原句」。默认「记忆总结提示词」（她可改的）没动。
- 评测 src/storyMemoryDedupe.test.ts（夹具 storyMemoryDedupe.fixture.ts，「像真的」三层 + 15 个种下事实 + 2 句差一点的），共用请求拼装挪到 src/storyPromptRequest.fixture.ts。v252 夹具每轮 43.3k → 36.4k（夹具内部重复多，偏乐观）；像真的夹具三层记忆 2395 → 2085（-13%），15/15 事实仍在请求里。
- 世界书（src/storyWorldbookAudit.test.ts）：内容一字不差（忽略空白）的条目只发一次，常驻优先；卡自带 scan_depth（条目 extensions.scan_depth 优先，其次 character_book.scan_depth，正整数）时只扫最近 N 条，没写的照旧扫整段最近原文（≤47 条/≈8200 token）。人格窗口不传 messages，不变。没有递归触发（条目内容不会再触发别的条目）。常驻不封顶——只报告了建议。

## v298（2026-11-19）人格窗口「他管着你」
- 借伯恩的门（burne-gate，src/personaGate.ts）：同一把钥匙，惟境是客人，写 /state 一律带 `by: <人格名>`，只发 lock/unlock/tonight（锁时带 avatar≤60000 字符、appUrl），不碰 name/curfew/limit。钥匙/开关/toldUntil 存 localStorage（weijing.gate.*），不进备份。
- 设置：人格窗口 ••• 设置首页「手机通知」下面一节「他管着你」：开关 + 点开粘贴伯恩链接（取 k=）或裸钥匙，测试后显示 /report 状态。
- 开着时每次人格窗口请求前拉 /report（4 秒超时，失败忽略），说明 + 锁状态（自己的锁/谁锁的）+ 宵禁 + 今日次数 + 3 小时内未告诉过的告状 进【本轮背景】（第一条 system 不变）；群聊只给窗口主人那份请求。回复成功后 toldUntil 前移到已告状的最晚时间。
- 标记【锁屏 N分钟：理由】【解锁】【宵禁 HH:MM】由 personaReplyText 剥掉（含流式半截），推送收件也剥；只在主人格那段回复收尾时执行一次（客人只剥不执行）。没有 App 内锁屏盖层。测试：src/personaGate.test.ts。

## v357（2026-12-01）听歌「音效」
- 听歌面板（＋ → 听歌）播放键下面一排：原声 / 重低音 / 人声 / 明亮 / 柔和。存 localStorage `weijing.musicEq`（原声删键）。代码 src/musicEq.ts，测试 src/musicEq.test.ts。
- 原声 = 不碰 Web Audio，和 v356 一样直出。非原声时（只在点击里）懒建 AudioContext + MediaElementSource：lowshelf 100Hz → peaking 1.5–3kHz → highshelf 8kHz → 负 dB 补偿增益。
- 接过均衡器的 audio 元素拆不下来：切回原声 / 跨域回退时 rebuildAudio 换全新元素（带地址+进度），旧元素的事件用 live() 屏蔽。
- 跨域：音乐服务 /music/url 返回的是网易云 CDN 直链（m*.music.126.net），CDN 回 `Access-Control-Allow-Origin: *`。开音效时远程歌先 probeCors，通了才带 crossOrigin='anonymous' 接图；不通或带了 crossOrigin 后 error → 原声重放 + 提示「这首歌的音源不支持音效，已用原声播放」。本机 blob 永远可以。
- iOS：走 AudioContext 时锁屏/后台可能被挂起而没声；已做 play/visibilitychange/pageshow/statechange 时 resume、audioSession.type='playback'；后台自动下一首时 context 没醒就这首用原声。原声模式不受影响。没做真机验证。

## v366（2026-12-06）工坊助手全屏聊天 / 打字不卡 / 回车换行 / 拉取模型
- 大窗口：AI 工坊助手标题行右边「⤢ 放大」，或窄屏（<700px）点输入框，助手变成 fixed 全屏层（.workshop-copilot.copilot-full）；「收起」回到卡片并恢复页面滚动位置。同一个 DOM 切 class，不换节点，所以 iOS 键盘不掉。
- 键盘：src/useCopilotFullViewport.ts 按 visualViewport 的 offsetTop/height 写内联 top/height（键盘 + ∧∨✓ 辅助栏都扣掉），输入区 flex:none 钉底，消息列表 flex:1 收缩；键盘开着时隐藏快捷按钮/预览/记忆（.kb-open）。纯逻辑 src/workshopCopilotLayout.ts。
- 卡顿原因（代码里看到的）：①输入框文字在 CharacterWorkshop 的 state 里，每个字整页重绘（草稿编辑区、世界书、正则、预览）→ 拆成 memo 的 WorkshopCopilotComposer（ref 读写）；②新消息用 scrollIntoView({behavior:'smooth'})，会连整页一起滚 → 只滚消息列表；③WorkshopPreview 改 memo；④大窗口开着时页面其它块 display:none、关掉被盖住的吸顶标题 22px 毛玻璃。
- 回车：触屏（pointer: coarse）回车 = 换行（enterkeyhint=enter），只有「发送」发；电脑 Enter 发、Shift+Enter 换行；isComposing / keyCode 229 永不发送。
- 渠道/模型：助手一直和「生成所用渠道」共用一个 channel。新组件 src/WorkshopApiPicker.tsx（渠道 + 模型下拉 +「拉取模型」，复用 fetchApiModels + modelListCache），表单原位置和助手模型徽章（点开弹出）是同一个组件同一份状态。渠道只有在工坊里换过才记住（weijing.workshop.channelId），模型按渠道记在 weijing.personaModelPicks 的 'workshop' 作用域；空 = 渠道自带模型，不改渠道本身。src/workshopApiChoice.ts。
- 顺手：semanticRecall.test.ts 删了一个没用的 import（v365 留下的 lint error）。
- 测试：src/workshopCopilotMobile.test.tsx。没做真机验证。

## v367（2026-12-06）新主题「磨砂信笺」（移植顾祁砚 1.0.71 frostnote）
- 主题库（设置 → 外观 · 自定义主题 → 主题库，或聊天里进主题页）里「浅灰信笺」后面一格「磨砂信笺」（id/mode `frostnote`）。src/theme-frostnote.css 是浅灰信笺的副本，浅灰信笺一字未动（测试里校验 sha256）。
- 档案主题（ARCHIVE_THEMES 加 frostnote）：覆盖范围和浅灰信笺一样——主聊天 / 长剧情（同一个 chat-page，单聊 + 群聊）、人格窗口（messageThemeLayout）；小手机照旧不走档案主题，只换底色；工坊不跟主题。
- 样子：他的信纸 rgba(255,255,255,.6) + blur(18px) saturate(1.2) + 白细边 + 阴影 + 内高光，@supports 外是 .92 不透明兜底；信头「Mon Chéri」两侧细线；头像 + 名字 +「pour toi」；她的信纸 rgba(244,246,250,.55)「Réponse」+「à toi」靠右随字数伸缩；对白（MessageContent 已有的 .message-quote，“…”「…」都算）浅灰蓝半透明小泡、白细边、逐行成泡、不单独 blur；iframe 富文本卡里同款（MessageContent paper==='frostnote'）。输入框（.chat-page:not(.phone-chat) .composer，含人格窗口）同款磨砂胶囊；有壁纸时输入框下的实色渐变改成几乎透明；深色壁纸下输入框字改回深色（v345 会改白）。
- blur 只在信纸（每条消息一层）和输入框上——这违背了「不要给每条消息加 backdrop-filter」的老规矩，是这个主题的本意；卡的话先看这里（可改小半径或只给最近 N 条）。
- 壁纸：磨砂信笺自己没有壁纸时只读借浅灰信笺的（chatWallpaper.themeWallpaperWithFallback，人格窗口的 personaWallpaper 也走它）；在磨砂信笺里改壁纸就存成它自己的一份。「恢复默认」删掉自己那份后会重新借浅灰信笺的。
- 注意：autoprefixer 按 browserslist（iOS 18+）会把 `-webkit-backdrop-filter` 和 @supports 里的 -webkit 分支删掉——全 App 都这样。iOS 17 及以下就是不透明兜底。
- 测试：src/themeFrostnoteCss.test.ts（node-fs-shim.d.ts 加了 node:crypto 的最小类型）。没做真机验证。

## v368（2026-12-06）磨砂信笺真磨砂
- 她 iPhone 截图（长剧情/群聊）：信纸后面的照片清清楚楚（脸、领带），几乎没模糊，信纸太透，一整列像一层薄白。
- 查到的：①顾祁砚的同款主题看着"奶白磨砂"，很大一部分来自它的聊天壁纸本身 `filter: blur(6px)`（chatBgBlur 默认 6）+ 35% 白纱（chatBgDim），信纸 CSS 两边几乎一字不差；惟境壁纸是原图，磨砂 100% 靠 backdrop-filter，backdrop 一不生效就是"清晰照片 + 薄白"。②构建：autoprefixer（默认 browserslist = iOS 18.5+）把 `@supports` 条件里的 -webkit- 一半删掉了（iOS 17 及以下进不了磨砂分支）；声明里的 -webkit-backdrop-filter 是 esbuild（cssTarget safari14）补回来的，之前没人钉住。③祖先链（phone-canvas → chat-page → message-list → message-row）按 WebKit 的 backdrop root 规则（opacity<1 / filter / mask / clip-path / blend / backdrop-filter / will-change）查过，没有会切断 backdrop 的；她手机上 backdrop 为什么没生效没能在真机上确认（沙箱里没有能跑的 WebKit）。
- 改动（src/theme-frostnote.css）：磨砂信笺有壁纸时壁纸图本身 blur(6px) + scale(1.06)；信纸 .70 / 她的 .68 + blur(24px) saturate(1.25)，白细边 .7 + 更实的阴影；输入框 .78 + 同款 blur；兜底全是 .92；三个 @supports 块里写 `/* autoprefixer: off */`；prefers-reduced-transparency 时直接 .92。vite.config.ts 显式写 cssTarget（含 safari14/ios14）。
- 测试：src/themeFrostnoteBuild.test.ts 真跑一次 Vite 生产构建（只构建这个 CSS），校验产物里信纸/输入框有 -webkit-backdrop-filter、@supports 条件带 -webkit-、兜底 .92、壁纸 6px；themeFrostnoteCss.test.ts 跟着新数值改。没做真机验证。

## v369（2026-12-06）磨砂信笺：壁纸清楚，只有信纸/输入框背后磨砂
- 她 iPhone 反馈 v368：信纸是磨砂了，但壁纸整张都糊了（信纸之间的缝里是一张模糊的脸）。她要照片清楚，只有信纸、输入框背后磨砂。
- 关键事实：v368 之前信纸后面的照片是清楚的 → 她手机（主屏 PWA）上 backdrop-filter 根本没画出来。
- 推测原因（没在真机确认）：信纸在 `.message-list` 里，它是 `overflow-y: scroll` + `-webkit-overflow-scrolling: touch` 的滚动容器，iOS 把它合成成独立滚动层；壁纸 `.wallpaper-layers` 在滚动层外面（`.chat-canvas` isolation 里 z-index:-1）。iOS 的 backdrop 取样跨不过滚动层边界——index.css `.chat-header::before` 的旧注释（"iOS composites chat glyphs above backdrop-filter"）是反方向的同一现象。祖先链上没有 filter/opacity/mask/clip-path/will-change 等 backdrop root（v368 已查）。CSS 没法在不让壁纸跟着滚的前提下把它挪进滚动层，所以不修这个，改成不依赖它。
- 改动：①删掉 v368 的 `.wallpaper-image { filter: blur(6px); transform: scale(1.06) }`，壁纸只按她自己的设置。②src/frostBackdrop.ts：`useFrostBackdrop` 在磨砂信笺 + 有图片壁纸时，把壁纸（底色 + 图片透明度 + 颜色纱，同 WallpaperLayers）按壁纸框 cover 裁好、缩到 200px 宽、三遍盒式模糊（≈CSS blur(24px)）+ saturate(1.25)，缓存成 blob URL（最多 4 份）；App 给 phone-canvas 加 `frost-canvas` 类和 `--frost-img`。③信纸 `.archive-frostnote .archive-body` 和主聊天/人格窗口输入框 `.chat-page:not(.phone-chat) > .composer` 的背景 = 白纱（信纸 .66、她的 .64 冷灰、输入框 .70）+ 模糊图（background-size = 壁纸框，position = 壁纸框左上角 − 元素左上角，border-box），`backdrop-filter: none`。④位置：IntersectionObserver（rootMargin 60%）只跟踪快看得见的元素；滚动（canvas 上 capture 监听）、键盘（visualViewport）、元素尺寸（ResizeObserver）、新消息（MutationObserver）都只排一个 rAF，先读全部 rect 再写 CSS 变量。新元素在下一次绘制前就对齐。模糊图还没算好 / 跨域图读不了时退回 v368 的 @supports backdrop / .92 兜底。
- 隐藏诊断页：public/frost-test.html（https://mxu88945-lgtm.github.io/wewei-role-site/frost-test.html；设置 → 运行状态诊断卡里有「磨砂测试页」小链接，主屏 App 里也能打开）。清晰照片上 A 原生 backdrop-filter / B -webkit-backdrop-filter / C canvas 副本；下面滚动框（模仿聊天页）里 D -webkit-backdrop-filter / E canvas。A/B 糊而 D 清楚 = 证实滚动层隔断。可以「换成我的照片」。sw.js：独立 .html（非 index.html）的导航不再当 App 外壳缓存成 APP_ROOT（否则下次打开惟境会变成测试页）。
- 浅灰信笺、对白小泡、信头都没动。
- 测试：src/frostBackdrop.test.ts（cover 几何、模糊/饱和、偏移、App 接线、测试页 + sw 跳过）；themeFrostnoteCss/Build 测试改成"壁纸没被强制模糊 + 产物里有 frost-canvas 背景规则"。没做真机验证（沙箱跑不起浏览器）。

## v376（2026-12-12）人格窗口壁纸按人格走
人格在当前主题下没设过壁纸时，回退顺序改为：自己在别的主题设过的照片 → 这个角色聊天里的壁纸 → 主题共用壁纸。以前直接落到主题共用的那张（谢聿衡的形象图），所以虞山行换什么主题都是谢聿衡。借来的只读，在独立窗口里改壁纸就存成这个人格+主题自己的一份。

## v411（2026-12-19）设置卡片统一 / 感知提示说清原因 / 长记忆也查重复
- 应用设置「感知互动」总开关行不再套 `.settings-group`（主题给它加了粉框、`.settings-group > button` 把开关底色清透明）→ `.toggle-row.sense-master-row`。
- 应用更新 / 本地数据保险库 / 完整备份 加 `settings-group` 类，跟主题卡片同一样式；「计算」按钮包进 `.storage-health-action`，不再被挤成竖排。
- 人格窗口「模型与渠道」：`.member-api-binding.persona-model-picker` 提高优先级（原来被群成员的 60px 左缩盖掉，下拉框贴右边）；「TA 的小天地」日记卡加内边距。
- 感知：`permissionMessage(error, kind, secure)` 只在非安全页面提 HTTPS，其余写明哪一项 + 错误名；提示不再写进 localStorage（stripSenseNotice，旧存档读掉）；开 App / 回前台恢复失败不关开关，等下一次点屏幕静默重试（runtime.restore）。
- 记忆去重：长条目（>600 字）也查——每条一次抽样 6 字滚动哈希指纹（1/6），候选按最小 8 个哈希分桶，每次 ≤4000 次比较。短的整条几乎在长的里（重合 ≥95%）才算可合并重复，合并留更长内容；只是很像（Jaccard ≥0.6）的列为「相似长记忆」只看不动。导入合并（merge*Lists）仍只认全文一样。WebKit 701 长 + 186 人格整套检查约 260–290 ms（window.__wjHealthMs）。脚本：perf-wk/set411.mjs（设置页出框/截图）、mem411.mjs。

## v432（2026-12-24）长剧情「拉客串」（跨世界观）+ 记忆打通
- 入口：长剧情单聊（非小手机、非群戏）右上 ••• 抽屉「拉客串」一节 → 页面 'story-cameo'（src/StoryCameoPage.tsx + story-cameo.css）。从角色库挑人（同时 ≤4 位）、每人一个「跨世界观的背景和关系」框（空 = 默认说明：按原卡性格融进本剧世界观）、渠道/模型（默认跟主角，用 MemberApiBinding）、请出/请回/移除、开口方式（自然接话 默认 / @ 点名）、「现在整理」客串记忆。
- 数据：conversation.cameos（StoryCameo：characterId、background、apiChannelId/modelName、present、joinedAt、memoryThrough）、conversation.cameoReplyMode。纯逻辑 src/storyCameo.ts。
- 开口（照 v286 每人单独请求）：sendMessage 单聊分支——没在场客串者照旧 `generateAssistant(conversation, baseMessages)`；有就 planCameoTurn → runCameoTurn：@ 了谁只请谁（@所有人 = 都请），否则主角先回（那次调用和以前一样），她这句叫到名字的客串者跟上，主角这段叫到的客串者再接（可 [不接话]，isGroupSkip 判定，不留气泡）。她气泡里去掉 @名字。客串者消息存 characterId = 他的卡 id，渲染自然按卡显示名字头像；重生成按消息 characterId 找人。conversationApiFor 认客串者（有自己的渠道用自己的，否则跟主角）。
- 为什么不用旁白式单次请求：长剧情单聊本来就是「一个角色一次请求」，群戏也是每人单独请求；另起一个旁白多人格式要改主角那次请求的结构和输出解析，风险大。每人单独请求 = 主角请求结构不动，只多加客串块。
- 请求（prepareAssistantRequest）：cameoHere = 长剧情单聊；selfCameo = 开口的是客串者；cameoMulti = 有在场客串者或历史里客串者说过话。
  - 客串者那次：卡用 cameoCharacterCard（借人不借戏：清掉 scenario/开场白/美化/postHistory、世界书换成主角卡的、characterMemory = conversation.characterMemories[他]），长期记忆/记忆配置用主角的（本剧的），不带状态栏协议、不带临时剧情、不带幕后手记/戏外小手机、不写 wake 快照、不走中继、不触发主角那套 summarizeMemory；preset 加【客串发言边界】。
  - 历史：cameoMulti 时别人的发言标【名字｜本剧主角的发言/客串者的发言，不是你写的…】promptRole user（同群戏）。
  - 稳定块（插在第一条 system 里，第一个对话之前）：主角 → buildCameoMainBlock（客串名单 + 她写的背景 + 交集指路）；客串者 → buildCameoSpeakerBlock（本剧世界来自主角卡 + 他在本剧是谁 + 过往指路）。【本轮背景】：召回片段 + 客串者的「轮到他」。拼装在 storyCameoMemory.cameoRequestParts。
  - 没有客串者时：stable/tail 全空、所有分支都关在 cameoMulti/selfCameo 后面，请求逐字不变（storyCameoV432.test.ts 断言）。唯一例外：他自己的戏里聊到他去别人戏里客串的事时，尾巴附〔长剧情·客串〕片段（没客串过 = 什么都不加）。
- 记忆打通（src/storyCameoMemory.ts，都走 recallPastLife 线索打分 + 冷却 4 轮，每人每轮 ≤1200 字/≤3 段，冷却账本 cameoRecallLedgerRef 只在内存）：
  - cameoSelfPool（客串者）：collectPastLifeMemory（他的长剧情、群戏、小手机群/私聊、幕后手记、卡记忆，排除本剧）+ personaGroupBlocks（他自己独立窗口的记忆；他去别人窗口做客的客人记忆和在场那段；别人来他窗口做客时那段）。
  - cameoCrossPool（主角）：只要和在场客串者都在的会话 + 独立窗口里互相做客那段。
  - cameoStintPool（他自己的戏）：他去别人戏里客串的〔长剧情·客串〕段。
  - 客串记忆记到他名下：extractCameoMemory 用主角的记忆接口整理他在场那段 → createCharacterMemoryEntry 合并进 conversation.characterMemories[他]，游标 cameo.memoryThrough；他在场新消息 ≥30 条自动整理、请出时（≥2 条）整理、面板可手动。collectPastLifeMemory 对「他是客串者的单聊」（conversation.cameos 有他）改成〔长剧情·客串〕块：他在本剧的身份 + 他记得的事 + 他在场那几段（不带那本戏整体的长期记忆/摘要）；单聊里没写 characterId 的消息算那本戏主角说的。所以独立窗口前世记忆、他自己长剧情的召回都能想起这次客串。
- AI 工坊参考卡：CharacterWorkshop 新 prop referenceMemory（App 给 workshopReferenceMemory）：每张参考卡一行以往记录目录（≤240 字）+ 按她这句召回的片段（问到往事没对上时给最近两段），接在 references 后面。
- 测试：src/storyCameoV432.test.ts（谁开口、状态、逐字不变 + App 接线、记忆池/召回/客串记忆归属/独立窗口/工坊）。截图脚本 /workspace/work/ww432/shot.py（假 API 路由 **/fakeapi/**，真跑了 @ 客串者、主角 + 叫到名字后客串者接话三次请求）。没做真机验证。

## v437
- 群红包上限 500→50000（RedPacket.tsx 校验 + phoneFun.clampPacket），转账上限 500→50000（RedPacket.tsx 转账校验）。

## v438
- 小手机聊天「＋」加「礼物」：App phoneGiftSheetOpen → .phone-gift-sheet 全屏层里复用 PhoneGifts（新 props fixedDestination{id,label,dm}/onClose），只送进当前聊天；sendPhoneGift 先按 destinationId 找私聊会话（direct），不再总落到最近那个私聊。
- 修 v437 漏：红包总积分、转账输入框原来只能填 3 位（slice(0,3)），改 5 位；红包个数输入改 2 位（1—30）。
- 测试 src/phoneGiftPlus.test.ts。

## v439
- 小手机聊天里她送的礼物消息（phoneGiftMessage 那段字）解析成礼物卡：phoneGifts.parsePhoneGiftLine（图鉴按名取图案/配色，自制礼物从 weijing.phoneGifts 记录取图案）+ PhoneGifts.tsx PhoneGiftCard（.phone-gift-chat-card）；App 渲染处跟转账卡同一路（只认 isUser）。旧消息也会变卡。

## v440 (2026-12-25)
- 小手机：模型照卡里格式写「名字：[消息|名字]：…」（常断成「名字：[消息|名字」+「]：…」两行），`cleanPhoneOutput` 新增 `stripMessageFormatTag` 去掉格式头、丢掉只剩格式头的行；`[消息|名字|内容]` 只留内容。旧消息显示也会变干净。测试 `src/phoneFormatTag.test.ts`。

## v441 (2026-12-25)
- 客串者也带「戏外日常」（buildBackstageNote）和本戏幕后手记（buildBackstagePrompt）：去掉 App.tsx 的 `!selfCameo` 限制。
- 长剧情单聊：新 `backstageMemberIds`（主角+客串者），用于抽屉里幕后手记作者勾选和戏外群挑选；`backstageCastFor` 单聊有客串时把主角和其他客串者列为独立卡。测试 `src/cameoBackstage.test.ts`。

## v442 (2026-12-25)
- 群红包/私聊红包/转账上限 50000 → 100000（她定）；积分输入框 5 位 → 6 位。RedPacket.tsx、phoneFun.ts、phoneGiftPlus.test.ts。

## v443 (2026-12-25)
- 修：5 位以上金额的转账/红包消息显示成绿气泡（phoneFun.ts 的 TRANSFER_LINE、PACKET_LINE 只认 \d{1,4}）→ 改 \d{1,6}；旧消息也会变回卡片。AI 自己发红包的 SEND_TAG 仍是 4 位。测试 src/bigAmountCards.test.ts。

## v444 (2026-12-25)
- 小手机引用发给模型带整段原文（≤1500 字）：quoteReply.ts 新 full 字段 + expandQuoteForPrompt；App.tsx 组 prompt 时从原消息（assistant 先 cleanPhoneOutput）补全，旧引用也补全；界面仍显示 80 字短摘。

## v445 (2026-12-26)
- 小手机发红包不再马上触发回复：sendRedPacket 只把红包行追加进聊天；她下一条消息发出时一起触发。转账未改（仍立即回）。

## v446 (2026-12-26)
- 转账也不马上触发回复：sendTransfer 只追加转账行（积分照旧立即到账），她下一条消息再一起回。

## v447 (2026-12-26)
- 消息表情回应（像 iMessage tapback）：新 src/messageReactions.ts。Message 新可选字段 `reactions?: Array<{ by: 'user' | 角色id; name; emoji }>`（每人每条一个，旧数据没有也行，跟消息一起存）。可用：❤️ 👍 👎 😂 ‼️ ❓ 🥺。
- 她贴：小手机长按菜单（PhoneMessageMenu 新 `reaction` prop）深灰条上方一排表情；主聊天「•••」消息操作单顶部同一排（ReactionPicker）。点一个贴上、同一个再点取消、点别的替换；选完菜单关。App `reactToMessage` 只改 reactions，不调用模型、不改 updatedAt。小手机系统小字（phoneNotice）不出这一排。
- 显示：ReactionBadges 小圆徽章，他的消息压右上角、她的压左上角，群里几个人贴了并排（她的是蓝底）。小手机压在第一个气泡上（.pwx-react-anchor）；主聊天气泡布局压在 .message-line-bubble 角上，平铺/档案主题压在整条消息角上。样式在 phone-wechat.css 末尾。
- 模型贴：回复最后单独一行【表情：😂】（只认全角【】+ 上面几个，❤/‼/❔ 等变体会归一；方括号 [表情:x] 仍是表情包）。说明：小手机 funNote 后的 reactNote（私聊、群聊都有），主聊天在音乐提示后推一条 system（导演不带）。generateAssistant 里 `takeReactionTag(cleanOutput || output)` 先取，再 stripReactionTag；贴到本轮请求时她最近一条 user 消息（by=发言者 id，name=角色名），返回的 completed 也带上，群里下一个人看得到、各自能贴。cleanPhoneOutput / phoneStreamPreview / 主聊天流式预览和中断留存 / 主聊天显示都会去掉标签，流式中半截「【表情：😂」先藏起来。新一轮开始整表覆盖消息时 carryReactions 留住已有表情。
- 模型看得到她的回应：promptBuilder 历史里，她贴过表情的消息文本后附「（{她的身份名}给这条回了 😂）」；存储正文不改。
- 测试 src/messageReactions.test.ts。

## v448 (2026-12-26)
- 小手机群聊 AI 管理员：新 src/phoneAdmin.ts。conversation.phone 新可选 `admins?: string[]`（角色 id，旧数据没有 = 无管理员）；有效管理员 = phoneAdminIds(admins, participantIds)（被移出/不在群的不算，留置区里的保留在列表里，拉回仍是管理员）。
- 设置：群设置（phoneDraft）选中的成员卡里多一个「设为管理员」胶囊（.phone-admin-toggle，可多选）。标签：聊天里名字后、聊天信息成员格名字下显示小「管理员」（.pwx-admin-tag，phone-wechat.css）。
- 提示词：只给管理员本人在 funNote 后加 buildPhoneAdminNote：消息最后单独一行【踢出：名字】或【禁言：名字 10分钟】（时长=PHONE_MUTE_DURATIONS 的 label），要理由、慎用，不能对她/自己/其他管理员。
- 解析：generateAssistant 里 takePhoneAdminTag(cleanOutput || output) 先取第一个标签 → resolvePhoneAdminAction（只认管理员；名字去空格宽松匹配：全名→三字名的名→唯一包含；她的各身份名/群主/我、自己、管理员、非成员 → 忽略；时长 normalizeMuteDuration 取最接近，读不出=10分钟）。cleanPhoneOutput / phoneStreamPreview（stripPhoneAdminForStreaming 截半截）谁写的都去掉标签。
- 执行：存进 phoneAdminRef，这条发出去后在 runPhoneTurnInner 里 runPhoneAdminAction 再核一次，复用 kickPhoneMember / setPhoneMemberMute（新可选 byAdmin=管理员名），灰字 phoneAdminMessage：「XX 被管理员 YY 移出群聊」「XX 被管理员 YY 禁言 10 分钟」（她和角色记录同一写法）；留置区理由记「被管理员YY移出」。之后申请回群/到期解除照旧。一条最多一个动作。
- 测试 src/phoneAdminV448.test.ts。

## v449 (2026-12-26)
- 聊天信息点成员的禁言弹窗里加「设为管理员/取消管理员」（直接写 phone.admins）。

## v450 (2026-12-26)
- 小手机群聊「愿望板」：新 src/phoneWish.ts + src/PhoneWishBoard.tsx。conversation.phone 新可选 `wishes?: PhoneWish[]`（{id, memberId, memberName, text, byAdminId, byAdminName?, at, status:'todo'|'later'|'done', doneAt?}）和 `wishesSeenAt?: number`；旧数据没有 = 空（readPhoneWishes 清洗，旧状态读成 todo）。跟着会话一起存 / 备份 / 同步（phone 整体保存，编辑群时 `...item.phone` 保留）。
- 提示词：只给管理员本人在 buildPhoneAdminNote 后接 buildPhoneWishNote（群友说想要什么 / 希望她做什么 → 消息末行【记下：名字｜愿望内容】，≤40 字，一条最多 2 个，不私聊她、不每天重写）+ buildPhoneWishBoardNote（板上没完成的 ≤8 条，别重复记）。
- 解析：generateAssistant 里 takePhoneWishTags → resolvePhoneWishes（只认管理员；名字走 matchPhoneMember；她的各身份名/群主/我、非成员忽略；同一人意思相近的 待办/延后 或 3 天内完成的 不再记）→ 直接 setConversations 追加。cleanPhoneOutput / phoneStreamPreview（stripPhoneWishForStreaming 截半截【记…）谁写的都去掉。
- UI：聊天信息「群聊名称」下一行「愿望板」（有新待办 = 小红点 + N 条待办）；聊天页 ••• 上的 pwx-more-dot 也亮（入群申请优先）。打开 / 关闭愿望板都写 wishesSeenAt。板里：待办（新条目名字旁红点）/ 延后 / 已完成（折叠），按今天/昨天/日期分组；点一条弹「待办 / 延后 / 完成」+「划掉」（删除）。空：「管理员还没记下愿望」。
- 「重新整理」（板右上）：recheckPhoneWishes 用第一个有效管理员的渠道（conversationApiFor）一次非流式请求，最近 3 天 ≤200 条、≤12000 字的群聊 + 现有板 → JSON [{member,text}]；去 <think>，空 / 读不出再试一次（maxTokens ≥1200，第二次翻倍）。mergePhoneWishRecheck：漏的加成待办（at=now → 红点），跟任何已有条目相近的不加，只把同一人两条都是待办的明显重复并成最早那条；她选的状态不动、不删她的条目。板内 toast「新增 N 条」/「没整理成：原因」。惟境小手机没有渠道队列，没接排队。
- 测试 src/phoneWishV450.test.ts。

## v451 (2026-12-26)
- 愿望板排版修复：行在按日期分组的 <div> 里，不是 .wx-info-group 的直接子元素，index.css 的 `.wx-info-group > button` flex 基础样式没生效（按钮默认居中、头像独占一行）。改为 `.pwx-wish-group button.pwx-wish-row` 自带 display:flex / width:100% / text-align:left / 底线，名字行靠左。
