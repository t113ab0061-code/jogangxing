# 揪甘星

Node.js + Express 追星社群平台 Demo。付款、退款、身分驗證、託管與保險狀態都只建立模擬紀錄。

## 本機啟動

```sh
npm install
npm start
```

開啟 `http://localhost:3000`。

## 公開部署前必須設定

- 使用 Node.js Web Service，啟動指令為 `npm start`，健康檢查路徑為 `/health`。
- 設定 `NODE_ENV=production`、`JOGANG_ADMIN_EMAIL` 和至少 12 字元的唯一 `JOGANG_ADMIN_PASSWORD`。
- 將 `JOGANG_DATA_DIR` 指向主機的持久化磁碟目錄；Railway 可掛載 Volume，程式會讀取 `RAILWAY_VOLUME_MOUNT_PATH`。JSON 資料檔不可放在會於重啟後清空的暫存檔案系統。
- 目前登入工作階段存在單一 Node 程序記憶體中，部署需先使用單一服務執行個體。服務重新啟動時，會員需重新登入。
- Production 會停用內建 Demo 會員；使用者可自行註冊。管理員帳號由環境變數設定，不應把密碼寫入程式碼或資料檔。
- 請勿將 `.env` 或 `data/db.json` 推送到公開版本庫。

`data-seed.json` 是空白持久化磁碟時使用的範例資料。第一次啟動會複製為資料庫並將密碼轉成 PBKDF2 雜湊。
