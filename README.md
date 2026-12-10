# Angus 釣魚日

## v54 · 2026/10/30 · 搖球捕捉與水族箱動態

捕捉改為草地落球、落地回彈、三段左右搖晃與紅色指示燈；成功會鎖球並亮起星光，失敗則開球讓目標掙脫。伺服器結果晚到時只延長等待，不重播已完成的搖晃，也不提前顯示成功；聲音依既有音效開關播放。背景畫面快取，視窗關閉停止繪製。

水族箱使用獨立的可見時間時鐘與動作模型：魚類沿用物種游速與深度，牛港鰺高速衝刺、海膽／龍蝦在底層活動；泳客沿用原本閃電游法，超賽／超藍瞬移（超藍四倍速）與觀賞用爆氣、水波、魚群彈跳，自在極意功若隱若現，Morris 撒網、Hamilton 開船衝刺、洨組織展示招式。特效只繪製，不呼叫遊戲技能 API、不移除收藏或改變 Token。降低動態效果時改為緩慢游動，不再把水族箱凍結。切到背景後時鐘暫停，回來不跳過捕捉動畫。

沿用 v53 價格、機率、庫存與帳號收藏，沒有後端或資料庫遷移。

## v53 · 2026/10/30 · 捕捉球與個人水族箱

商城新增「捕捉球」分類：精靈球 50,000 Token / 5%、高級球 100,000 / 8%、超高級球 500,000 / 20%，可選購買數量。大師球展示暫定 9,999,999 Token，但前後端都禁止購買與使用，未定義捕獲率。

遊戲下方「投球捕捉」選球與當前同場目標，投球即開始動畫；後端以原生密碼學亂數判定結果。每次有效投球消耗一顆；離開、過期、被勾住或被他人帶走的目標不扣球。捕獲不增減 Token、不授予釣魚 XP 或任務進度，成功會收錄圖鑑。支援普通魚、各地圖魚王、四種泳客形態、Morris、Hamilton 與洨組織 NPC；物品、玩家與離線分身不作為收藏目標。

收藏依登入帳號保存在 D1，與一般釣魚漁獲分開；可重複收藏並顯示數量。水族箱可切換生物／人物分類與分缸，每缸 12 位游動住客，既有角色圖與形態保留。動畫僅在視窗開啟時執行，最多 30 fps；背景頁面停止繪製並支援減少動態效果。捕捉要求新鮮同場 presence、伺服器目標與庫存，D1 batch 原子處理扣球、移除場上實體與新增收藏，持久化事件 ID 防止重試重複消耗。客戶端僅保存待確認操作，斷線重載可重試同一筆。

資料遷移 0027 僅增加三個持球數欄位與捕捉事件／水族箱兩張表；現有角色、帳號、Token、遊戲進度不改寫。驗證涵蓋 `node --test tests/*.test.mjs`、`node tests/capture-worker.mjs`、`node tests/accounts-worker.mjs`、TypeScript 與 Sites build。

## v52 · 2026/10/30 · 帳號綁定與密碼找回

原正式網址與 D1 維持不變。舊玩家使用保有 `angus_player` Cookie 的原瀏覽器，確認角色預覽後設定 4～12 碼帳號、密碼、安全問題與答案，再按「綁定並登入」。保留原 player ID、Token、等級、裝備、道具、龍珠、圖鑑、任務與事件紀錄；只新增帳號／session 並輪換舊憑證。沒有 Cookie 的新玩家建立零分角色，不能依暱稱認領別人的進度。

「忘記密碼」以帳號取回自訂問題，驗證答案後重設 4～12 碼新密碼，撤銷該帳號所有舊 session。遊戲上方「帳號」可用目前密碼驗證後設定／更換安全問題，或登出此裝置。原有 GM 機制保留，普通帳號不可取代或認領 GM。

密碼與安全答案採用獨立隨機 salt 的 scrypt（N=32768, r=8, p=3）。答案 NFKC 正規化、去頭尾空白、合併連續空白、不分大小寫；不保存明文或傳回答案。Cookie 為 HttpOnly、SameSite=Lax、HTTPS Secure；DB 只存 session 摘要。敏感請求限同源 JSON，登入與復原具帳號/IP 限流，重設使用條件更新及 auth_version 防止舊登入競爭。登入成功後才顯示版本、日期、更新清單與載入進度。

從測試版 v7 選擇性導入登入程式；不包含測試角色 API、測試資料或 prototype 入口。資料遷移只新增 3 張帳號相關表，不清空或重建既有遊戲資料表。瀏覽器待同步漁獲繼續依原 player ID 保留並於綁定後重送。

驗證：`node --test tests/*.test.mjs`、`node tests/accounts-worker.mjs`（先建立 v51 舊資料、再套用新增遷移並綁定，核對完整角色／任務／事件）、TypeScript、Sites 標準 build。測試用帳密與資料只存在記憶體或本機測試環境。

A Traditional Chinese browser fishing game with keyboard and touch controls.

- 19 collectible species, including sea urchin, lanternfish, and lobster, a movable boat, and six IC junk variants.
- Nickname entry and a public D1 leaderboard ranked by current score.
- Random glowing seabed chests: a 50% chance of +500 points and an Inferno Bay transition; otherwise Rick steals the chest, deducts 500 points, and returns the player to Sunny Bay.
- Jimmy (吉米) and Jia-rong (加溶) each have a 35% transformation chance per appearance: 17.5% gold Super Saiyan and 17.5% Super Saiyan Blue.
- Gold guests teleport, jump, and release a shockwave with surface splashes. Free fish breach and return. Catching gold guests deducts 1,000 points. Blue guests swim continuously without teleporting; their repeated bursts rock and drift the boat and launch every free sea creature high into the sky. Catching blue guests awards 1,000 points. Burst effects themselves never award or deduct points; guests never count as fish catches, but are visible in the full encyclopedia.

- Every 20 active gameplay seconds, absent boat visitors roll independently: Morris 20%, Hamilton 10%. Morris nets all underwater fish (including a hooked fish, excluding a catch already landing), leaves after 20 seconds, and fish then repopulate. Hamilton breaks any active line and rams the player to the edge and leaves 20 seconds after the collision. Neither changes score. Pausing freezes their timers.

See `START_HERE.md` for Windows/local setup.

## Source and build

The entry dialog first shows the saved player name and login. Successful login reveals the version, dated release notes, real asset/preparation progress, and a start button that unlocks only when the renderer is ready. Notes appear on every visit. For every user-visible release, update `releaseDate` and `releaseItems` in `game/index.html` with the actual Asia/Taipei release date and concise Traditional Chinese changes. See `AGENTS.md` for the user's ongoing update-announcement preference.

The game UI lives in `game/index.html` and `public/`. Vinext serves the root HTML and the `/api/player`, `/api/leaderboard`, and `/api/catches`, `/api/shop`, and `/api/storm` routes. `lib/game-api.ts` owns prepared D1 statements. The logical database binding is `DB`.

Use the bundled Sites build workflow. Generate schema changes with `pnpm db:generate`. Keep applied Drizzle migrations immutable.

## Player records

Scores, collection, chest count, and the unlocked realm are stored in D1. An anonymous HttpOnly cookie identifies the player on this browser; a nickname is a display name, not a login, and duplicate names are allowed. Returning on a different device does not claim another player's record by name.

Existing local game records import once when that browser first joins. Browser storage is a cache and a temporary outbox for unsynced catches. Catch IDs make retries idempotent, and the server computes rewards from species and weight instead of trusting client point totals.

This is a casual game: server validation and retry protection are present, while full competitive anti-cheat is outside its scope.

Rick's theft is rolled once on landing. The stored outbox includes that outcome so retries never reroll it. The server applies a −500-point Sunny Bay transition for stolen chests, or +500 points, a kept-chest count, and Inferno Bay for retained chests. Existing outbox events without a theft field retain their original reward.

Swimmer catch events carry a `form` (`normal`, `gold`, or `blue`) through the outbox and the API. The server computes the matching score. Existing queued events without a form retain the previous normal-swimmer penalty; retries never apply an event twice.

## 2026/10/08 release

- 38-entry full encyclopedia: 19 sea creatures (including leviathan), eight swimmer forms, Angus, Morris, Hamilton, Rick, six ICs and one chest. Entries remain locked as black silhouettes until actually caught; fish capture records remain separate.
- Swimmer appearance roll: 17.5% gold, 17.5% blue, 10% silver Ultra Instinct, 55% normal. Ultra Instinct fades in/out, dodges approaching hooks and cannot be caught. Lightning value: zero.
- Every 20 active seconds, one 2% monster spawn roll. Encounter lasts 20 seconds, suspending/hiding all other entities and their lifetime clocks until it ends. Weather and boat rocking continue even after early monster capture. Successful reeling rolls a fixed 5% capture chance, +9,999 points; tension/slack can fail earlier.
- Every 1,000 accumulated positive catch points unlocks one 10-second thundercloud. Spending and penalties do not undo earned charge. Thunder awards signed target scores once; boat visitors award +300 each. Lightning earnings do not recharge the skill. Only present creatures/people are struck; scared entities, chests, ICs and the player are unaffected.
- Thunder is an atomic, idempotent server transaction; the client pauses while submitting, and retries the same event ID after a network error. Existing players initialize earned charge once from max(current score,0).
- Shop has five hooks (500/500/1,000/1,000/5,000), five rods (500/1,000/1,800/3,000/4,500), five boats (1,000/2,000/3,500/6,000/9,000). Purchases deduct current score and affect ranking. Owned equipment persists in D1; equipping is free. Hook contact radii scale 1.1/1.3/1.6; other outfits are cosmetic. Monster capture probability is unchanged.

Tests: `node --test tests/*.test.mjs`. Storage tests use Node 24's built-in SQLite (production/local development requires Node >=22.13).

### Art provenance

Built-in imagegen produced project assets `public/assets/monster.png`, `public/assets/shop-gear.png`, `public/assets/shop-boats.png`, and `public/assets/ultra-swimmers.png`. Runtime crops use inspected sprite gutters and preserve alpha. Ultra prompt: preserve exact Jimmy/Jiarong 2x2 blue-swimmer sprites, clothing/rings/poses; change hair to luminous silver white, eyes to silver gray, aura to silver/lavender, calm focused expressions, transparent background and separated silhouettes. No external API/CLI generation used.

## Dragon Ball collection and locked encyclopedia

2026/10/08: 48 encyclopedia entries. `players.caught` records individual fish, swimmer forms, junk, chests and Dragon Balls only on normal catches, never lightning. Existing fish and kept-chest records seed this map once; older swimmer/IC events did not retain identity and cannot be backfilled reliably. Uncatchable characters remain locked.

Every 20 active seconds outside monster/thunder events, one 5% roll may spawn one of seven equally likely Dragon Balls for 40 seconds, maximum one present. Catching a duplicate retains one copy and awards zero points. Collecting all seven distinct stars summons Shenron in the result dialog, awards exactly 100,000 points, increments summon count and consumes the held set; historical encyclopedia unlocks stay. `dragon_mask`, `summons` and `caught` persist in D1. A single idempotent transaction computes completion and awards once, including retries. The reward also counts as positive fishing earnings for thunder charging.

Art: built-in imagegen generated `public/assets/shenron-dragon-balls.png` (friendly emerald Shenron with golden antlers and seven glossy orange balls), with a separate precise five-star correction at `public/assets/five-star.png`. Runtime crops use inspected boundaries; one-to-seven exact star counts were visually checked.

## Akatsuki guests — 2026/10/08

Each 20 eligible active seconds, Jiarong and Morris independently roll 5%. Concurrent hits queue and never overlap with thunder. Each guest announces one exact quote, waits 1.8 seconds, casts once and disappears 3.2 seconds later. Landing/result catches defer the cast. Jiarong: `洨組織-加溶：一袋米扛幾樓`, repulsion flings current creatures/people out of view and pushes the player boat to an edge. Morris: `洨組織-Morris：蛤罵得死`, black-violet flames consume current creatures/people. Both break active fishing lines, preserve the player and nonliving items, award no score/unlocks, and allow fish to repopulate. Scared entities in an active monster encounter remain safe until that encounter's original 20-second deadline. Monster spawn reduced to 2%; final capture roll remains 5%.

Two generated chibi sprites are in `public/assets/akatsuki-guests.png` (built-in imagegen): orange-haired ring-eyed Jiarong with forward palms; dark-haired, round-glasses Morris with red eyes and black-violet hand flame, both in red-cloud black cloaks. Procedural animation handles shockwaves and black-fire VFX. Reduced-motion mode retains clear static/slow effects. Tests cover independent rolls, one-shot behavior, pauses, line interruption and interaction with monsters/thunder.

Thunder now rolls 30% failure in the server transaction. A stored `storm_events.failed` flag makes retries preserve the outcome. Failure consumes one charge, deducts 5,000 (balance may be negative), grants no target rewards/unlocks, preserves living targets, stuns the angler for 2.8 active seconds and shows a cyan skeleton X-ray overlay. Dark clouds still disperse after 10 seconds. `public/assets/lightning-skeleton.png` was made with built-in imagegen as a seated chibi skeleton with bent arms, cyan bones and transparent background.

2026/10/08：新增十張異世界場景與地圖道具。每次有效拋竿 5% 機率生成一張地圖（最多一張，無消失計時），只有成功釣起才換至不同的新場景，無 20 秒限制。地圖 +0 分、加入釣獲圖鑑，場景沿用 realm 欄位持久化。洨組織臉部更新為原版加溶／Morris。

Tension: shared tensionZone bounds drive both UI and gameplay. Green-zone width: common .64, uncommon .52, rare .40, epic .32, legendary .24, treasure .30, gold .22, blue .16, monster .10. Outside green reels at 20% speed; strain/slack thresholds are 12 percentage points beyond zone bounds.

2026/10/08 寶箱改版：伺服器固定一次抽選，20% 地圖切換新場景、30% Rick 扣 500 分回晴日海灣、40% +1000 分、10% 一次性手槍。原海底地圖仍維持每次拋竿 5%。手槍從排行榜選人，每把扣對方 5000 分，通知記錄開槍時暱稱與時間，下次進入顯示，按已讀才清除。新增 pistols 欄位、chest_events 與 shots 表；同一事件 ID 交易保證不重複扣分／消耗。

超藍更新：採超賽相同瞬移／跳躍路徑；平移速度、瞬移倒數、跳躍節奏與瞬移後爆氣延遲皆以 4 倍時間步長進行。上鉤後維持原本的超藍爆氣規則與 +1000 分。

2026/10/08 Token 商城：衣服／髮型／表情各 3 款永久造型，獨立搭配並在船上显示；手槍 20000 Token、改名卡 10000 Token，一次性可重複購買。改名須卡，原暱稱入口不再允許免費變更。新增全服最新 20 筆開槍跑馬燈，10 秒更新，保留雙方當時名稱。購買／改名事件表確保重試不重複扣款及消耗。


## v37 · 2026/10/22 · Production boss arcade

- The approved deluxe five-game trial is integrated at `public/arcade/`, inside the fishing game's modal. Original boss artwork is reused; the new palace, symbols and cup add less than 1 MB of art. No standalone trial wallet, free refill or reset is shipped.
- Reaching 100,000 cumulative positive catch Token (or holding 100,000 Token) permanently unlocks the arcade on first entry. Each round stakes 100–100,000 actual Token, replacing the old fixed entrance charge. GM balances remain governed by existing infinite-resource rules.
- `lib/arcade-api.mjs` owns secure random draws, wager validation, payouts, dragon choices and encyclopedia unlocks. Noninteractive outcomes settle atomically at begin; the client reveals them after animation. Tiles keep traps server-side until the round ends, use optimistic step checks and permit resumption without another charge.
- D1 migration 0017 adds round receipts, action receipts and permanent unlock state. Request IDs guard all monetary changes. Pending mutations are retained per player and retried unchanged; stale or conflicting actions require sync. The 12 most recent completed rounds are retained in the UI; all receipt records remain on the server.
- A positive net award or dragon-ball award unlocks that boss entry. Dragon choices use the main seven-star collection and existing +100,000 Token / Shenron cinematic. Existing active legacy dungeons and unclaimed legacy rewards route to the previous UI before new play.
- Validation: 100 automated tests (including real SQLite migration/economy/retry/concurrency cases), TypeScript checking, and browser checks of all five games, return/resume/cashout, dragon selection and summoning. Browser QA uses a separate local D1 fixture, never production balances.


## 經驗裝備正式上架 — 2026/10/23 v39

新增 9 件獨立高價經驗裝備（10,000～180,000 Token）、最高 +50% 手釣 XP、雲端釣魚等級、外觀放大預覽與新船換裝分層。規則、售價、美術提示與驗證記錄見 [equipment-v39](docs/equipment-v39/README.md)。
