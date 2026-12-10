# Angus 釣魚日 — ongoing user requirements

- Production account login was approved on 2026/10/30. Keep the existing Site ID, URL, DB binding and player IDs. Old `angus_player` cookies authorize binding only; all game actions require an account session or the existing GM session.
- Account/password length for new credentials is 4–12 characters. Keep username normalization and salted hashes; recovery questions require a hashed answer. Never add demo-account creation, seed balances, test tools or test-site API calls to production.

- Every user-visible game update must also update the startup release notes in `game/index.html` (`releaseDate` and `releaseItems`).
- Use the actual release date in Asia/Taipei, in `YYYY/MM/DD` display format and `YYYY-MM-DD` for the time element's `datetime` attribute. This is the release date, not a date that advances whenever the game is opened.
- List the current update's concrete changes in concise Traditional Chinese. For multiple small releases on the same date, consolidate that day's changes; on a new date replace them with that release's changes. Do not list unchanged features as new.
- First show the player name and 登入 button. Only after successful login, show the version, release date and update list in the same entry dialog, plus actual loading progress and 開始釣魚. Show the notes on every entry; do not use a seen-once flag.
- The GM Token gifting feature must not be listed in public release notes, as explicitly requested by the user.
- GM item gifting and quantity selection must not be listed in public release notes, as explicitly requested by the user.
- The axes and sea goddess are hidden Easter eggs. Do not mention them, their rates, or the GM spawn guarantee in public release notes. Keep undiscovered entries and empty axe inventory out of the UI; preserve discovery, ownership, and story records.
- Include the update date and a short change list in the final user handoff after publishing.

- Capture balls: basic 50,000 Token / 5%, great 100,000 / 8%, ultra 500,000 / 20%. Master is display-only at a provisional 9,999,999 Token; do not enable purchase/use or invent a capture rate without user approval.
- Aquarium specimens belong to the authenticated player in D1. Capture live shared entities with server-owned odds and atomic, idempotent stock/capture updates. Do not convert historical fishing catches into aquarium specimens.

- Capture cinematics use grounded anime-style balls, three rocking/red-light beats and a server-confirmed success or escape. Aquarium inhabitants retain species-specific speed and swimmer/NPC actions; aquarium effects are visual only and must never remove specimens or mutate rewards.

- 2026/10/30: Token balances must never fall below 0. The arcade probability rebalance must not appear in public release notes (explicit user instruction). Keep payout visuals consistent with stored server outcomes and remove stale equal-odds claims from game rules.
- Captured pet individuals start at Lv1 and evolve at Lv20/Lv50/Lv100. One active pet per player; XP, cooldowns, skill rolls and rewards are server-owned and idempotent. Preserve existing aquarium counts and player/account IDs.

- Pet evolution appearances must remain hidden until that individual reaches the stage. Locked cards must not render future artwork or silhouettes. The species catalog may reveal only stages reached by the player’s owned pets of that species.

- 2026/10/30: Evolution is explicit, sequential and requires Lv20 + 1 same-named pet, Lv50 + 2, Lv100 + 4. Preserve XP. Reaching a level alone never evolves or reveals artwork. Material selection requires player confirmation; consumed individual tombstones prevent resurrection, aquarium totals decrease by the same amount, and future captures use fresh ordinals.
- Sticky hands cost 30,000 Token and pull a selected non-GM player to the actor’s current map, including offline players. No consumption on invalid/same-map/incomplete-challenge targets. Resolve stock, movement, leases and helper bindings atomically; retries never repeat movement/consumption.

- 2026/10/31: Journey mythic equipment uses approved detailed raster sprite assets, with 17 outfits, 17 hairstyles/headdresses and 17 rod skins independently owned/equipped. Do not restore the simple full-character canvas costumes or force hairstyle/rod from an outfit. Existing old complete-look purchases receive matching hair/rod once; new purchases remain separate.
- Pet evolution cinematic begins with exactly「咦! 該不會進化了吧?」. Use original GBA-inspired visuals; never reveal next stage before the server confirms it. Persist scene/transaction identity across reload and errors; animation cannot charge materials again.

- Thunder rewards increase spendable Token only, never thunder charge earnings. Reject thunder-origin normal-catch submissions and discard them from the durable catch outbox; preserve legitimate earned totals and spent-use counters.

- 2026/10/31 approved pet art: creatures use mythic creature evolution artwork; swimmers retain chibi proportions, horizontal swim pose, rings and form hair colors, with modest clothing changes and increasingly fierce faces. Morris/Hamilton retain boats; special characters retain original poses. GM may preview every stage in the pet catalog; ordinary individual cards show only their own reached stages, while species catalog retains server-owned historical unlocks, including consumed pets. This release must NOT be added to public releaseItems (explicit user exception).

- 2026/11/03: 晴日海灣為安全區：不生成狂暴生物，伺服器禁止寵物 PvP（仍可捕獵普通魚）。其他地圖每次魚群補位以 0.5% 機率產生兩種指定當地生物之一的狂暴型；共享伺服器冷卻與傷害，不能因觀看人數增加而重複傷害。
- 人物生命條同場可見，基礎 100、每級 +10。人物倒下時依使用者選擇送回晴日海灣補滿生命，不扣 Token 或道具，清除釣魚租約及奴役綁定。
- 喪屍進化每個寵物身分須保留自己的外形並有各自的腐敗、傷口及骨紋；像素處理結果需快取。出戰名稱顯示實際進化階級及 LV，不能由等級自動推斷進化。

- 2026/11/03 狂暴戰鬥：22 種獨立異化素材，狂暴怪共用 HP、單次傷害最高 40% 最大 HP。只受人物魚叉／爆破魚鉤／深海大絕與寵物傷害；雷雲、連鎖閃電、炸彈、撒網、直接捕捉都不能移除狂暴怪。狂暴怪可攻擊人物或寵物，死亡寵物套用既有復活規則。
- 每張地圖最多一隻離線機器人，奴役綁定期間保留該隻，不再追加第二隻。晴日海灣人物與存活寵物每 5 秒恢復 5% 最大 HP，不復活死亡寵物。
- 自動釣魚縮小視窗後由伺服器時間結算：每 20 秒一尾、單次最多 8 小時，切回補上漁獲。與一般離線收益互斥；用游標 CAS 防止重複結算。

- 2026/11/03 大師球已核准：GM 無限持有與贈送、一般玩家持有即可使用，成功率 100%，仍限制可捕捉目標並保留交易防重放。商城不開放購買。本次不得加入公開 releaseItems。

- 2026/11/03 大師球捕捉動畫只搖一次，等待伺服器確認後顯示成功；其他球維持三次。此次不更新公開 list。

- 2026/11/03 商店不得顯示大師球卡片或說明；保留 GM 贈送與持有者使用。此次不更新公開 list。

- 2026/11/03 枯樹枝售價 50,000 Token，從商城道具使用，成功消耗一個召喚當地兩種狂暴生物之一，共享留場 90 秒，每地圖最多 3 隻額外召喚，使用冷卻 5 秒。晴日海灣不可用，重試不重複消耗。

- 2026/11/03 畫面四格技能列，Q/W/E/R 對應四個自選主動技能；配置按玩家與裝置保存，不重複裝備、被動維持生效。對話框、文字輸入、按住重複及修飾鍵不觸發，沿用冷卻與伺服器判定。

- 2026/11/03 四格技能與道具共用右下對齊容器，保留半尺寸；遊戲畫面增加枯樹枝與庫存按鈕，與商城共用同一防重複使用交易。

- 2026/11/03 枯樹枝同地圖額外召喚上限由 3 提高到 20（slots 200–219）；保留 90 秒、5 秒冷卻及安全區規則。戰鬥處理需涵蓋全部召喚與自然狂暴生物。

- 2026/11/03 枯樹枝取消使用冷卻與召喚期限；最多 20 隻額外召喚，不占自然魚群。生物持久保存直到擊敗，受擊不可新增到期時間，擊敗後立即釋放召喚名額。

- 2026/11/03 人物有效攻擊技能及寵物對主動怪依傷害扣 HP，歸零才死。出戰寵物的血條必須公開顯示目前／最大 HP 數字，自己與其他玩家均可見。

- 2026/11/03 點擊畫面狂暴怪鎖定並施放四格內已學會且就緒的攻擊技能，優先深海大絕、連鎖雷擊、爆破魚鉤、魚叉；無技能就緒仍鎖定。連鎖雷擊可對狂暴怪造成數值傷害，保留每擊 40% 上限、冷卻與一次獎勵；召喚雷雲仍不影響狂暴怪。

- 2026/11/03 寵物販賣卡 500,000 Token，指定非 GM 玩家的存活寵物上架累計 24 小時開放競標；500 起標，僅可加 100/1000/10000，先保留款、超標退款。成交款歸用卡者，得標寵物保留 XP/階段/喪屍/傷勢，新主人取得新個體 ID；原主人保留消耗墓碑與外觀解鎖。無人投標返還原主人。伺服器時間截止不接受遲到標，競標頁或登入自動結算且僅交付一次。

- 2026/11/03 寵物成功上架競標時原主人收到持久私人通知；全服跑馬燈顯示匿名者、前主人與寵物名並邀請競標。上架與通知同一交易、防重複；GM 維持匿名，跑馬燈不宣傳已截止競標。

- 2026/11/03 自己的寵物可選野放或永久移除，均需確認並原子移除個體/收藏/出戰槽。野放保留 XP、進化、喪屍與傷勢，作為 released-pet 獨立共享實體，保留 24 小時、不參戰、不受技能/雷雲/炸彈/清場影響，成功捕捉或滿 24 小時才消失，名稱為「被 XXX 拋棄的可憐寵物」並附種類、等級與倒數；再捕獲取得新個體，原身分保留墓碑防重複。

- 2026/11/04 野放寵物公開名稱統一「被野放的可憐寵物」，畫面與捕捉列表均不顯示前主人名字；保留種類、等級和 24 小時倒數。

- 2026/11/04 寵物分頁的死亡個體詳情頂端提供復活區塊，消耗一張死者甦醒恢復全部生命，再由「帶牠出海」出戰；保留交易防重複。

- 2026/11/04 野放寵物的捕獲率加 50 個百分點、最高 100%，前後端共用規則。GM 可零實體卡復活，普通玩家仍消耗一張；復活連線重試沿用交易 ID。

- 2026/11/05 七職業轉職：人物 Lv.50 才能在任務欄接取。海底任務物件屬玩家私有、指定海域保證出現，材料持久保存，最終試煉由伺服器節拍驗證，失敗保留材料。完成後 base fishing_xp 保留且停止成長，job_xp 從 0/Lv.1 開始，升級需求 10000+500*L^2，職業上限 70；已轉職可使用職業轉換卡更換職業。職業 Lv.1/10/15/20/30 解鎖各五招，四格 QWER 自選。原主動技能轉職後不能施放，被動與歷史資料保留。
- 七套共 21 件職業衣服/頭髮/釣竿均屬純外觀，僅自己的職業可購買及裝備，GM 也不跨職業，不列入贈送清單。場上標籤顯示職業、名稱、職業等級，帳號原名不變。
- 召喚雷雲所有結算與重試均不增加 fishing_xp、job_xp；帶雷擊標記的普通 catch 必須拒絕。職業經驗手釣 100–300、自動/背景 25%，自然狂暴怪擊敗 500，枯樹枝召喚怪不給職業經驗；交易防重複。
- 玩家職業互動：輔助技能需組隊同意；晴日海灣僅開放已接受的單挑，仍禁止海盜偷錢。「大爺賞點吧」對同地圖在線的其他非 GM 玩家各抽 0～5000 Token，餘額下限 0，扣款與通知須原子處理且可安全重試。晴日海灣也適用，施放者不收取扣款。海盜成功率30%，偷0.5%最多2000，留50000、每日得10000/失5000，目標30分鐘防搶，使用5000押金通緝5分鐘後懶結算返還；被擊倒返還押金與可追回贓款給受害者。單次 PvP 傷害原則不超過最大血量20%，標記後單次傷害最高為最大血量25%，控制1.2秒後有抗性。海盜及打賞不可增加總貨幣、不可產生戰鬥經驗。

- 2026/11/05 等級排行依 fishing_xp + job_xp 的歷程累積經驗排序；轉職不扣原經驗，職業 Lv.1 不會導致名次下降。全服與個人名次必須同一規則，同分維持 created_at/id 排序，GM 隱藏。遊戲場上仍顯示職業實際等級。

- 2026/11/05 GM 可決定非 GM 玩家目前等級 1–70：未轉職設定 fishing_xp，已轉職設定 job_xp，按精確升級門檻更新，事件防重複且保留稽核。此功能不得加入公開 releaseItems（使用者明確要求）。
- 2026/11/05 遊戲畫面提供 24 格背包，同種消耗品合併堆疊；手槍、黏黏手、水雷（既有深水炸彈）、枯樹枝、核彈由背包入口使用，沿用既有瞄準/確認/交易。人物與寵物紅色藥水各 10000 Token、補50HP、不超過上限，滿血不消耗、不能復活死亡寵物。人物須確認，寵物須選自己的未消耗個體。使用與扣庫存同一原子事件，回應遺失重試不再扣藥水。

- 2026/11/10 職業轉換卡售價 500000 Token，背包選擇不同職業並確認後原子扣 1 張。保留職業與釣魚經驗、排行、冷卻與造型收藏，卸下舊職業限定造型。七職業 35 招特效依技能分別渲染，遵守省電與減少動態效果設定。

- 2026/11/17 玩家可自己開啟自由 PvP，僅非晴日海灣、雙方開啟才可交戰。自由 PvP 與挑戰書單挑開放於台灣時間週一至週五 09:00～18:00，邀請及單挑最晚 18:00 截止。挑戰書 50,000 Token，消耗後邀請同場玩家，接受後同場單挑 5 分鐘（含晴日海灣）。PvP 戰敗掉落剩餘 Token 的 5%（上限 50,000）與最多一件可轉讓、勝者未持有的穿戴裝備，與通知同一原子交易。轉職技能提升，捕魚及自然狂暴生物的職業經驗加倍。
- 2026/11/17 寵物競標的販賣者在列表、通知與跑馬燈一律顯示「匿名者」，保留得標款結算。台灣時間週一至週五 09:00～19:00 可出價，新拍賣累計 24 小時開放時間後結標，既有拍賣保留原截止時間。

- 2026/11/17 新增第 13 張地圖「迷霧海灣」（mist-bay），先開放探索、釣魚與專屬生物，黑市委託與陷害玩法仍屬後續提案。三種當地生物：幽燈水母、偽面章魚、棺甲寄居蟹；魚王：迷霧船骸王。魚種只可向 SPECIES 尾端追加，既有物種與地圖索引保持不變。偽面章魚及棺甲寄居蟹有獨立狂暴外觀，沿用共用血量、戰鬥與枯樹枝 20 隻持久召喚規則。四種新寵物各有專屬絕招與進化外觀。任務頁可用 1 張地圖直達迷霧海灣，重送同一操作不得重複扣圖；隨機地圖也能抵達新地圖。

- 2026/11/17 v102：新增海灣股票交易所，所有登入玩家可用真實遊戲 Token 買賣六檔虛擬股票；每 5 分鐘共用行情，台灣午夜重設當日基準，漲跌幅 ±10%，漲停禁止買入、跌停禁止賣出。雙邊手續費 1% 向上取整、至少 1 Token；單筆上限 10,000 股、單檔持股上限 100,000。成交價、庫存、損益由伺服器處理；扣款與持股同一原子交易，事件可安全重試，不能負 Token、裸賣、相信客戶端價格，交易不能增加經驗或雷雲充能。GM 保留既有固定資源規則；一般玩家交易必須實際扣款。市場歷史最多 72 筆、閒置補算最多一日，對話框關閉時不輪詢或繪圖。
- 2026/11/17 v102：寵物競標前主人姓名一律公開（含自己販賣自己的寵物），販賣者仍保留匿名。台灣時間平日 09:00～18:00 出價，18:00 前上架當日 18:00 截止；18:00 後或週末上架順延下一工作日 18:00。既有未截止拍賣一次性改為當日／下一工作日下班結標，已過期者不延長。明示日期與倒數，截止後僅結算一次；此規則取代前述 24 開放小時與 19:00 規則。

- 2026/11/17 v103：移除財產排行榜，桌機與手機僅顯示依 fishing_xp + job_xp 排序的等級榜；公開排行條目不再回傳其他玩家的 Token，GM 繼續隱藏。
- 2026/11/17 v103：強劫卡 100,000 Token，從背包選其他非 GM 玩家（含離線、跨圖）及正整數金額 A；A 不超過雙方各自可用餘額，雙方各凍結 A、消耗 1 卡，整筆原子且可重試。凍結款不可購物、買股或再押，未猜前持續保管，不自動判輸。受害者從非 GM 玩家暱稱／職業等級名單猜一次，猜對收到 2A，猜錯強劫者收到 2A；卡費不退。雙方收到使用與結算通知。未結算與猜錯後，受害者回應／通知／公開 API 不得洩漏強劫者 ID 或名字；猜對才向受害者確認身分，全服不公告。不得將錢款轉移計入經驗或雷雲充能。猜人結果由伺服器驗證並只結算一次。背包與玩家通知皆可開啟強劫事件。GM 因隱藏身分不參與，仍可贈送卡片。

- 2026/11/17 v104：股市買賣限台灣時間每天（含週末）09:00 起至 20:00 前；20:00～翌日 09:00 休市，伺服器拒絕新買賣且不扣款、不改持股。休市仍可讀行情／持股／紀錄；已成交訂單可安全重試取回回報。行情仍每 5 分鐘更新。介面同步停用買賣、顯示休市與下次開市時間。

- 2026/11/17 v105：使用者要求當日被販賣寵物回歸原主；僅針對當次實際確認的六筆 active 拍賣進行一次性取消、原個體解除消耗、補回水族箱數量、退還目前最高競標者的保留款。使用固定拍賣 ID 與當日範圍限定，原子處理、防重複；保留原寵物 XP／階段／喪屍／傷勢及歷史，不返還販賣卡，不影響其他拍賣。

- 2026/11/17 v106：寵物忠誠度 0–100，新捕獲（含再捕獲野放寵物）50；每次真實死亡 −5、每升一等 +2，軟糖一次多等逐等計。既有 NULL 忠誠度以 min(100,50+2*(level-1)) 補算，不回溯死亡；首次變動保存實值，進化／復活／拍賣轉讓保留。販賣他人寵物成功率 100%-忠誠度，自己出售保證成功；失敗仍消耗卡，所有結果持久保存，不得透過重試重抽。失敗不移除寵物、不公告上架。
- v106：自動釣魚設定有龍珠／寶箱獨立代撿選項，預設皆開，保存於玩家帳號。忠誠度 >=85、存活出戰、前景在線釣場時生效，無須啟動自動釣魚。啟用的物品自然生成流改由伺服器擲骰並直接代撿；龍珠每20秒5%、寶箱每10–18秒40%，不補發離線期間、不因分頁／重整／改設定加倍。寶箱沿用獎勵與換圖，跳過開箱動畫；代撿結果原子入帳與記錄，不加人物或寵物XP。保留未啟用物品的原本釣取方式。

- 2026/11/18 v107：股市休市 20:00–翌日09:00 凍結股價；每日09:00第一筆報價等於前一交易日收盤，基準價在開盤重設，盤中每5分鐘變動、沿用每日±10%與交易限制。這取代 v104 休市仍變價與午夜重設基準的規則；交易/持股/成本不重置。
- v107：新增10檔趣味公司：聯FK、抬雞店、皮達、鴻嗨、大力光、長龍航運、陽冥海運、歐reo罐罐、金斧投控、乞丐金控，共16檔；既有六檔報價與持股保留，新股只從掛牌時記錄。
- v107：台灣時間時/日/月報價K線持久保存OHLC與報價筆數，保留168/366/120根，每頁60根可前後翻頁。歷史最高最低及發生時間獨立持久保存、不隨K線截斷。僅匯入舊系統仍保存的最多72筆歷史，不補造已丟失資料，顯示紀錄開始時間與保留範圍。所有市場狀態及聚合與原報價共用revision CAS，避免競爭更新重複計算。每日最多補算一日行情，休市不產生K線。
- 2026/11/18 v108：股市圖表可切換曲線／K線，樣式偏好保存在裝置；新增5分鐘週期（預設），保留264根、每頁60根。5分K使用連續兩筆已知報價作開收與高低（間隔超過5分鐘不跨接），不模擬區間內波動，休市不生成新報價。版本升級僅以仍保存的72筆報價補入5分K，不重算既有時/日/月與歷史高低。曲線連接所選週期收盤價，同樣可翻頁與查明細。

- 2026/11/18 v109：寵物分頁合成工坊，10 組固定配方；自己兩隻存活 Lv.20+ 個體，60% 成功，成功／失敗皆永久消耗兩隻。成功新增合成限定個體，等級取平均向下取整、階段0、忠誠50、滿血且非喪屍；不另扣 Token。合成物種追加於 SPECIES，不自然生成，不作遞迴合成材料。原子保存結果、防重抽與重複扣除，扣水族箱與清出戰槽、原個體墓碑保留；明確選材確認與外觀預覽、動畫。既有進化／復活／野放／拍賣可沿用。

- 2026/11/18 v110：取消股票每日±10%漲跌幅與漲跌停交易限制，也取消原100000絕對價位上限；正整數股價最低1 Token，僅保留數值精度防護。沿用5分鐘更新、09:00–20:00交易、隔夜凍結與翌日接續收盤價。持股／成本／既有歷史不重置。

- 2026/11/18 v111：股市每檔公開一般玩家持有人暱稱／角色編號／股數／佔玩家總持股比例（非發行股本），排除GM，50人分頁。成交量依已套用買賣事件股數合計，顯示台灣今日、當前5分鐘區間及累計量、今日買賣分量與成交金額；重試不重複計量。本人可見各檔未實現／已實現／總損益（含已清倉）、今日已實現及累計費用，成交明細50筆分頁並顯示賣出分攤成本與本筆損益；沿用歷史cost_delta，不重建或重算交易。禁止公開其他人的成本／損益／成交明細及GM身分。

- 2026/11/18 v112：交易所頁首「海灣巴菲特：名字」公開有交易玩家中累計總損益（已實現＋依本次共用報價算未實現，含已付費用）第一名，含已清倉玩家，排除GM；同分依玩家ID升冪，無參與者顯示暫無交易玩家。只公開榜首名字，不回傳其損益金額、成本或交易；這是v111個人損益保密規則的姓名排名例外。

- 2026/11/18 v113：GM管理可指定股票按現價上漲／下跌百分比（兩位小數），休市亦可立即調整，整數四捨五入、最低1，跌幅最多100%，保留數值精度上限。伺服器GM驗證、行情revision CAS及持久操作ID確保原子且重試不重複；記錄稽核與K線／高低價，不改持股成本、Token、成交量、日開盤基準，不發布GM身分或人工調整公告。使用者明確要求本功能不加入公開更新list。

- 2026/11/19：GM可指定股票持續緩升／緩降，每個有效5分鐘tick隨機整數1～5%，覆蓋該次自然波動，1～1000次、可替換與停止。休市與每日首筆接續收盤價不扣次數；完成恢復自然行情。設定持久保存、revision CAS與操作ID防重複，長時間無人查詢仍補算未完成tick；只向GM回傳設定與進度，不向一般玩家洩漏。使用者明確要求不更新公開list，公開版本／releaseDate／releaseItems保持原樣。

- 2026/11/19：持續緩升／緩降改為帶反向波動的偏向行情：主方向1～5%、反向0.5～2%，百分比隨機到小數兩位；主方向連續2次後隨機反轉、最多連續4次，反向1～2次後回主方向。節奏狀態與行情同筆CAS保存，反向亦消耗一次有效tick，保留剩餘次數／休市規則／GM隱私，不保證有限區間收益。不得更新公開list。

- 2026/11/19 v116：移除原現股單筆10000／單檔100000股上限，依可用Token和安全整數精度驗證。新增愛瘋果園、咕狗導航、阿馬送、特濕拉、微軟蟹、臉魚社群、網飛魚、星巴鯊、任天魷、優鰻接送，共26檔，既有行情／持股／歷史不重置。
- v116：使用者選擇2倍槓桿，獨立逐筆融資(long)／融券做空(short)，開倉扣ceil(成交額/2)保證金與1%費；借款／借券費每日0.1%按毫秒累積向上取整。long借餘款、short鎖住賣出所得不可挪用；兩者都不動現股成本。全筆平倉扣費還債後退回max(0,淨權益-平倉費)，最壞損失原保證金＋開倉費，不扣其他Token。維持率淨權益/現值<=25%強平，市場讀取時結算所有持有人（含離線），並檢查本次補算的中間行情，休市可因費用或人工行情觸發強平；開倉及手動平倉限原交易時段。操作/行情revision/部位status原子驗證，重試不重複；強平與通知一起保存。
- v116：公開持有人包含現股＋未平倉融資，不計做空借券，GM排除；成交量含槓桿開平倉，個人總損益／費用與海灣巴菲特含融資做空。槓桿部位、借貸、維持率與結清紀錄只回傳本人。新功能可列公開更新list，但既有GM控制與緩升緩降不得加入。

- 2026/11/19 v117：新增海灣大盤指數(不可交易)，啟用時10000點、初始等權26檔公司，與四檔ETF(海灣50／科技／航運／寵物)連動成分股，ETF初始100Token，成交價整數最低1、展示追蹤淨值與浮動權重。新公司加入全市場組合再平衡保持原指數／淨值不跳動，不補造歷史；同一行情CAS記錄K線／極值／ETF風險價格。禁止ETF直接隨機變價、GM直接改ETF或設定ETF趨勢；成分股人工變價須同步ETF/指數。ETF沿用買賣／損益／融資做空與公開持有人，基金持有量不重複計為成分股的玩家持有量。
- v117：魚類重複漁獲（含新重量紀錄）不再開結果框，首次釣到才顯示；已確認共享漁獲以本次同步前後魚種紀錄判斷首次，結算／任務／獎勵照常，關閉提示後釣竿重設。其他寶箱／龍珠／人物等特殊流程保留。

- 2026/11/20 v118：海底普通補位生成有1%瓶中信，kind=bottle共用租約，釣取原子寫入caught._bottles計數，背包堆疊使用，不可客戶端自行生成／捕捉成寵物。伺服器抽單公司或六大產業、利多／利空總幅度1～10%、1～12個有效5分鐘tick；新聞與跑馬燈同事件，GM使用維持神祕訪客。
- v118：核彈與原扣款／消耗在同一交易建立災難事件，單公司或產業總跌幅1～20%、12個有效tick，期間覆蓋自然波動，核彈優先於瓶中信，重疊核彈各自累乘。股價最低1／整數四捨五入；相關ETF連動且一併鎖定賣出、融資／做空與手動平倉，現金買進及系統強平保留。事件休市與開盤接續價不扣次數、首次影響至少使用後5分鐘，持久CAS補算，重試不重抽／扣道具。一般玩家不可取得內部價格累積欄位或GM趨勢。

- 2026/11/20 v119：商城假情報卡100000 Token，背包選公司與利多／利空，公開未經證實的新聞與跑馬燈，不直接改變價格；消耗與公告同一原子交易、重試不重抽。
- v119：核彈三個裝置內配置欄位（衝擊／輻射／電磁），每次仍只發射消耗1枚。隨機8張非晴日海灣地圖播放衝擊，對各圖未租用普通野生魚分別抽10%／25%／5%變異為6000HP核災哥吉拉，最多留場60分鐘；市場影響與原全服扣款規則保留，所有效果同核彈交易提交。
- v119：玩家交易所可自訂整批價格販售可交易商城消耗品或自己的存活寵物，無手續費、可離線成交、可下架取回。上架先保管，成交扣款／交付／通知原子且防重複；GM不參與。保留寵物XP、階段、傷勢、喪屍與忠誠，原主保留墓碑，買家取得新身分。
- v119：台灣每週一切週，首次開啟每週資產榜建立當週不變快照（現金＋現股市值＋非負槓桿淨權益），前100名，排除GM，尚未建立週不補造歷史。活著的出戰寵物在線每秒5Token，15秒心跳以玩家游標防多分頁重複；90秒內背景延遲可結算，超過90秒不補離線收益，不加XP／雷雲充能。
- v119：自由合成開放所有可持有寵物（人物／同種不同個體／合成個體），沿用兩隻存活Lv20、60%成功、失敗兩隻消失、成功平均等級幼生規則。保留10組固定配方，其餘隨機上下或左右縫合，繼承第一隻戰鬥風格；相同父母外形組合及變體共用物種key，允許累積同名進化養分；遞迴合成只保留兩個基礎外觀，避免資料無限增長。

- 2026/11/23：防核彈做空套利：任何股票或ETF未平倉空單均禁止該玩家發射核彈，發射前檢查及同筆原子INSERT條件雙重保護；重試已成功核彈仍只回傳原結果。融資／做空使用持久獨立marginPrice開平倉、費用、損益、維持率與逐tick強平；核彈tick不扣此價格，普通行情、瓶中信及原有人工行情仍按同百分比更新。ETF以對應marginBasket及成分股marginPrice連動，核彈結束不回歸現股價，不允許延後套利。個人摘要、海灣巴菲特及資產快照的槓桿部分同用此價格；UI標示結算價及預估款。舊資料從最近已存報價一次初始化，不重寫歷史交易與已實現損益。使用者明確要求不加入公開更新list；releaseItems/releaseDate/releaseVersion維持原樣。

- 2026/11/25：低價警示／處置／下市：現價與獨立健康參考價連續12個開盤tick低於10警示、低於5進入396個開盤tick觀察，兩者連續12次達10解除；否則132個開盤tick最後退出期，之後下市。健康價只跟自然行情，不受核彈／瓶中信／GM操作直接改變。新功能從啟用起累計，不回溯警示。下市現股按最後12次有效報價整數均價免手續費清算；槓桿按最後12次獨立結算價均價強制結清、保留既有借貸費。每人結算冪等原子；不刪成交／公司歷史，不自動重新掛牌。ETF／指數移除下市成分時保留清算價值，再以存活成分等權再平衡；產業全滅改全市場、全滅持有現金。新聞／持有人私人通知與狀態更新原子。使用者要求不更新公開list、日期與版本。
- 下市功能伴隨修正自然行情整數停滯：內部保存自然現股／槓桿小數累積，展示仍取整數，避免低價股永遠卡在6且無法下跌／回升；市場事件、GM調價／趨勢切換時重設小數基準。

- 2026/11/25 v122 海灣企業大亨：每非GM玩家限創辦一家公司；1000萬=200萬費+800萬公司資金，私有公司錢包與玩家分開。六產業、六職位，寵物商業資質seed由伺服器保存，等級/階段/職位工時提高能力；任職自動召回、禁止出海/合成/進化/販賣/野放，DB觸發器保障競態回滾，轉手與再捕獲保留商業seed及職涯。公司依每小時生產/原料/薪資/維護費/疲勞結算，離線可補算，每次最多7日且補算期間禁止操作。系統每日每公司12訂單、每產業5000單位；原料5000加採購服務費，產品玩家採購作營運補給。注資、玩家交易利潤不計上市合格獲利與可分紅利潤，虧損照計；無任意提款。
- 上市需要淨資產1億、成立14天、最近7日合格獲利正、完成20系統單。董事長70萬股、公開認購30萬股，IPO募資入公司；未認購股不分紅。股份互相掛單，09–20台灣時間；無系統回購、融資/做空/核彈直接改價。創辦人鎖7日、每日最多掛賣5萬股。股價5分鐘依淨資產/營業/有限成交訊號，沿用低價觀察時數；公司下市按剩餘資產與保守庫存設備價值分配，絕不按虛構市價發錢，寵物解任不消失。所有操作沿用持久事件與公司revision CAS、資金/股權/通知同一批交易。此次公開更新只列公司玩法，過往隱藏GM與下市更新不補列。

- 2026/12/04 v125 公司營運：取代 v122 的每日 12 單上限。每公司最多排 5 單，逐單按整點結算，每單至少經過 1 小時。產業訂單量按整點補充，累積上限 5,000 單位。工作每小時疲勞 +4，有生技補給時 +2；在職寵物疲勞達 80 引發罷工，公司暫停接單、生產、交貨與研發。罷工寵物無法靠掛機或解任解除；董事長在寵物團隊以公司資金按每點 500 Token 支付休養費，所有罷工寵物恢復後，下個可營運整點續作。

- 2026/12/08 v126：玩家交易所陳列商品預覽，寵物依當前個體外觀顯示。公司商業資質列表以與派任選單一致的個體編碼辨識同名寵物。「我的現股與各檔損益」只列持股大於零的股票，按股數遞減；交易紀錄與已實現損益保留。
- v126 公司產品移除 Lv.3 遊戲上限。從 Lv.3 起，升下一級的每單位交貨單價增量為目前等級 × 1,250，名目研發費為目前等級 × 300 萬 Token。研發折扣與既有訂單的鎖定單價保留。每個整點依序交付最多 5 筆已接滿一小時的訂單，以可用產能及成品為限，同一工作小時只結算一次人力與補給。
