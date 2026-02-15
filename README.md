# taskal — AI タスク管理アプリ

Slack や LINE のチャットから AI がタスクを自動抽出し、フォルダで整理できるタスク管理アプリです。

## 主な機能

- フォルダによるタスク整理
- ドラッグ&ドロップによる並べ替え
- AI によるチャットからのタスク自動抽出（Slack / LINE 連携）
- AI によるフォルダ推薦
- タスクのフィルタリング・検索

## 技術スタック

| レイヤー | 技術 |
|---|---|
| フロントエンド | React 19, TypeScript 5.9, Vite 7, React Router 7, @dnd-kit, Firebase SDK, CSS Modules |
| バックエンド | Python 3.13, Firebase Cloud Functions, Firestore, Vertex AI, LINE Bot SDK |

## プロジェクト構成

```
taskal/
├── src/                    # フロントエンド (React SPA)
│   ├── api/                # API クライアント
│   ├── components/         # UI コンポーネント
│   │   ├── dnd/            # ドラッグ&ドロップ
│   │   ├── folder/         # フォルダツリー
│   │   ├── task/           # タスクテーブル・詳細
│   │   └── ui/             # 共通 UI (Toast など)
│   ├── hooks/              # カスタムフック
│   ├── pages/              # ページコンポーネント
│   ├── state/              # Context + Reducer による状態管理
│   ├── types/              # 型定義
│   └── utils/              # ユーティリティ
├── functions/              # バックエンド (Cloud Functions)
│   ├── api/                # REST API ハンドラ
│   ├── core/               # AI パイプライン・Firestore 操作
│   ├── line_adapter/       # LINE Webhook ハンドラ
│   └── slack_adapter/      # Slack アダプタ
├── firestore.rules         # Firestore セキュリティルール
└── firebase.json           # Firebase 設定
```

## セットアップ

### 前提条件

- Node.js
- Python 3.13
- Firebase CLI

### フロントエンド

```bash
npm install
```

`.env` を作成し、以下の環境変数を設定:

```
VITE_API_BASE_URL
VITE_FIREBASE_API_KEY
VITE_FIREBASE_AUTH_DOMAIN
VITE_FIREBASE_PROJECT_ID
VITE_FIREBASE_STORAGE_BUCKET
VITE_FIREBASE_MESSAGING_SENDER_ID
VITE_FIREBASE_APP_ID
```

開発サーバーを起動:

```bash
npm run dev
```

### バックエンド

```bash
cd functions
python -m venv venv
source venv/bin/activate
pip install -r requirements.txt
```

## デプロイ

```bash
npm run deploy              # 全体デプロイ (ビルド + Firebase)
npm run deploy:hosting      # フロントエンドのみ
npm run deploy:functions    # Cloud Functions のみ
npm run deploy:firestore    # Firestore ルール・インデックス
```

## アーキテクチャ概要

```
ブラウザ (React SPA)
    ↓ REST API
Cloud Functions (Python)
    ↓
Firestore (データベース)

Slack / LINE
    ↓ Webhook
Cloud Functions → AI (Vertex AI) → タスク抽出 → Firestore
```

フロントエンドは React SPA として Firebase Hosting で配信され、Cloud Functions の REST API を通じて Firestore のタスク・フォルダを操作します。Slack や LINE からのメッセージは Webhook 経由で Cloud Functions が受信し、Vertex AI でタスクを抽出して Firestore に保存します。
