# 高齡友善極簡易計算機

為台灣早餐店、小吃店與攤販設計的極簡收銀計算機。像按計算機一樣點價格，立刻得到份數與總價。

Across Taiwan, small eateries, shopfronts and street vendors hold neighbourhoods together, relying on trust, familiarity and the owner remembering your usual order. Most run without a POS system: margins are thin, menus and friendly pricing change on the fly, and complex interfaces can be daunting for the older owners who often run these businesses. Yet at rush hour and during holidays, taking orders, adding up totals and packing food all at once is a real test of memory, coordination and patience. Age friendly Calculator is a minimalist, high-contrast checkout calculator designed for exactly these moments. Tap a price as you would on an ordinary calculator, and the item count and total appear instantly. With large buttons, few distractions and prices that can be adjusted at any time, it eases the pressure of adding up so that food gets to customers faster.

**立即使用：** https://chenpinchieh.github.io/age-friendly-calculator/

## 為什麼做這個工具

傳統小吃、店面與攤販，串連著地方社群。平日裡，它們是街坊交換消息的節點；經營方式靠的是熟識、信任，以及老闆記得你「照舊」的默契。

這樣低成本、薄利的店家，多半沒有 POS 系統。

- **負擔不起。** 已經非常薄利的收入無法購入系統甚至維護。
- **品項多變，價格有人情。** 加料、少一樣、算整數、熟客價，很難事先在系統裡定義完整，也其實沒有精準做帳的必要。
- **介面的學習門檻高。** 許多攤販、小吃店，以及台灣特有的美而美式早餐店，由年長者經營。要他們適應層層選單的 POS 介面相當吃力；計算機卻是他們早已熟悉的工具。

然而一到節慶假日與尖峰時刻，收銀者得一邊記單、一邊心算、一邊打包，同時顧好客人的情緒。這是記憶力、肌肉協調與情商的多重考驗。

極簡易計算機不打算改變店家做生意的方式，只想分擔其中「算錢」這一段壓力。

## 設計理念

- **像計算機，不像系統。** 按鈕上就是價格，不必先找品名。
- **少即是多。** 主畫面只有總數、總價、價格按鈕與「清除」。
- **看得清楚、按得準。** 大按鍵、高對比，餐點與飲料分區。
- **保留彈性。** 價格按鈕可隨時增刪，配合漲價、季節品項或當日優惠。

## 使用方式

1. 依客人點的內容，逐一按下「餐點」或「飲料」區的價格。
2. 畫面上方即時顯示總數與總價。
3. 輸入得到即時總價格、收款、出餐。
4. 按「清除」歸零，服務下一位。按錯時，目前也是清除後重新點選。

### 調整品項價格

按右上角「編輯」，選擇餐點或飲料，輸入金額後按「新增」；不需要的價格可直接刪除。完成後按「完成」回到收銀畫面。

- 金額為 1 至 9,999 元的整數
- 餐點、飲料各可設定最多 24 個按鈕
- 「恢復預設按鈕」會還原為餐點 30、35、50、55 元，飲料 20、25 元（原餐點價格設定需要從程式碼中調整，可設定為固定會出現的產品）

## 友善設計

- 點按時有清楚的視覺回饋
- 沒有過多的功能，就只有像計算機的案件，使用上就是計算機

## 資料與隱私

不需註冊、不需安裝。自訂的價格只儲存在這台裝置的瀏覽器中，不會上傳。清除瀏覽器資料或更換手機後，需要重新設定。

本工具不記錄交易、不計算找零，也無法取代帳務或發票系統。

## 開發

純 HTML、CSS、JavaScript，沒有框架與後端。

```bash
git clone https://github.com/chenpinchieh/age-friendly-calculator.git
cd age-friendly-calculator
python3 -m http.server 8000
```

接著開啟 http://localhost:8000。

## 歡迎回饋

如果您家裡開店、常去的早餐店阿姨試用過，或發現哪個按鈕不好按，歡迎到 GitHub Issues 告訴我們。第一線的使用經驗，是這個工具最重要的設計依據。
