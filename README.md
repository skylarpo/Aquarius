# Aquarius
AI 學程政策島採用 Three.js 0.160.0。以 HTTP 提供 index.html，英文版使用 ?lang=en。師生、課程和任務均為虛構示範，圖像由程式繪製。

![校園預覽](preview.png)

Vercel 使用 Other，無建置步驟。將 Upstash Redis 連接到專案，設定 UPSTASH_REDIS_REST_URL 和 UPSTASH_REDIS_REST_TOKEN 或 KV_REST_API_URL 和 KV_REST_API_TOKEN，重新部署後即可使用「說明 → 參訪紀錄」。

每次載入算一次造訪，依起始日歸入台北日期。以 localStorage 隨機識別碼的 HMAC 估算不同瀏覽器數，清除儲存或更換裝置會重新計數。分頁可見時間每 15 秒及離開時回報，顯示最近 30 個有紀錄日期。公開示範統計未排除機器訪問。
