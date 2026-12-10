# 經驗裝備正式版 v39 — 2026/10/23

九件全新獨立商品，使用 xp- 前綴；舊造型 ID、價格、所有權與裝備欄位保留。

| 類型 | 研習 | 探索 | 珍藏 |
| --- | --- | --- | --- |
| 釣竿 | 潮汐研習竿：15,000 / +5% XP | 星光探索竿：60,000 / +10% XP | 海神學識竿：180,000 / +20% XP |
| 魚鉤 | 細浪啟蒙鉤：10,000 / +5% XP | 藍晶洞察鉤：45,000 / +10% XP | 月曜博學鉤：100,000 / +15% XP |
| 船隻 | 晨光研習艇：25,000 / +5% XP | 珊瑚探索艇：75,000 / +10% XP | 星海觀測艇：150,000 / +15% XP |

所有價格以 Token 計。每欄一件，僅已擁有且已裝備生效，最高 +50%。換回原始裝備或其他一般造型會移除該欄經驗加成。新鉤的接觸範圍沿用原本小／中／大的 1.1／1.3／1.6 倍。

## 經驗

本次正式版加入手釣經驗記錄；測試站存檔不匯入正式經濟。新增 players.fishing_xp，預設 0，沒有回溯重算原有漁獲。常見／不常見／稀有／史詩／傳說手釣 XP 為 50／70／100／160／250，當地魚王 300。加成小數捨去。等級 Lv.1～50，累積門檻 60 × (Lv−1)²，最高 144,060 XP。雷擊、炸彈、離線、人物、寶箱與副本不產生 XP。

XP 在既有漁獲交易中一次結算。共用魚群驗證搶魚歸屬與租約後才給 XP；重送同一漁獲不會重複給獎。商城沿用伺服器定價與原子扣款，不信任傳入價格或經驗倍率。釣魚技能試驗站其他技能改動未在此商品更新中搬入。

## 美術來源

釣竿與魚鉤沿用測試站 v2.2 的原生 SVG；船身沿用已核可三款 WebP。內建 imagegen（非 CLI）依每款船圖補製可換裝的空船版本，PNG 保留於本目錄 empty-dawn-source.png、empty-coral-source.png、empty-cosmos-source.png；部署 WebP 位於 public/assets/equipment/empty-dawn.webp、empty-coral.webp、empty-cosmos.webp。

三張共用生成提示，分別使用對應原船作編輯目標：

> Use case: precise-object-edit. Asset type: transparent 2D game boat hull. Input image is the edit target. Remove ONLY the seated boy completely from this boat and reconstruct the empty seat and interior behind him. Keep the exact boat design, perspective, entire silhouette, colors, lanterns, gold ornaments, dimensions and placement on the 1536 x 1024 canvas unchanged. Empty boat with no people, no fishing rod, no added objects or text. Preserve actual transparent background and existing soft glow. This hull will have a customizable character composited into it at runtime.

遊戲素材在載入時預繪到固定尺寸畫布，逐幀繪製不重新解析 SVG。原服裝使用空船底圖與船舷前景分層，避免重複人物；遠端玩家與離線機器人沿用相同裝備圖。

## 驗證

- 漁獲與 D1 交易、重試去重、原商城相容、裝備歸屬、價格與經驗上限通過。完整既有測試初跑 104/105，唯一失敗為舊商品總數斷言；將斷言明確限定一般商品後，該測試及相關 9 項重測全部通過。
- TypeScript 型別檢查與 Vinext 建置通過。
- 本機 D1 隔離測試：登入後更新清單、真實載入至 100%、新商城三類商品、150,000／180,000／100,000 扣款、+15%→+35%→+50% 加成與放大預覽正常；舊白袍 2,400 購買成功。
- 最後遊戲內換裝截圖與手機重新驗證因瀏覽器測試服務逾時未完成，不視為已完成的視覺驗證。測試用餘額僅寫入本機 D1，未更動正式玩家餘額。

正式發布跨台灣午夜，v39 將日期校正為 2026/10/23，並只保留本次裝備更新清單。
