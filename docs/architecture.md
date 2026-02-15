# taskal アーキテクチャ図

## 概要

taskalのアプリケーションアーキテクチャを示す。チャットプラットフォーム連携、AIパイプライン、フロントエンド構成、データフローを可視化する。

## アーキテクチャ図

```mermaid
architecture-beta

    group platforms(internet)[チャットプラットフォーム]
        service slack(internet)[Slack] in platforms
        service line(internet)[LINE] in platforms

    service browser(internet)[ブラウザ]

    group backend(cloud)[Cloud Functions]
        service slack_wh(server)[Slack Adapter] in backend
        service line_wh(server)[LINE Adapter] in backend
        service pipeline(server)[AI Pipeline] in backend
        service ai_module(server)[AI Module] in backend
        service rest_api(server)[REST API] in backend

    service vertex(cloud)[Vertex AI Gemini]

    group frontend(cloud)[React SPA]
        service pages(server)[Pages / Components] in frontend
        service state(server)[Context Providers] in frontend
        service api_client(server)[API Client] in frontend
        service fb_sdk(database)[Firebase SDK] in frontend

    service db(database)[Firestore tascal]

    slack:B --> T:slack_wh
    line:B --> T:line_wh
    slack_wh:B --> T:pipeline
    line_wh:B --> T:pipeline
    pipeline:R --> L:ai_module
    ai_module:R --> L:vertex
    pipeline:B --> T:db
    rest_api:B --> T:db
    browser:B --> T:pages
    pages:B --> T:state
    state:B --> T:api_client
    state:B --> T:fb_sdk
    api_client:L --> R:rest_api
    fb_sdk:B --> T:db
```

## データフロー

### 1. チャット → AI処理フロー

Slack/LINEからのメッセージがWebhook Adapterを経由してAI Pipelineに渡される。Pipelineはコンテキスト（既存タスク・スレッド・フォルダ）を取得し、AI Moduleを通じてVertex AI Geminiでアクションを生成、検証後にFirestoreへ書き込む。

### 2. フロントエンド読み書きフロー

ブラウザからPages/Componentsを通じてContext Providersが状態を管理し、API Client経由でREST APIを呼び出してFirestoreに対するCRUD操作を行う。

### 3. リアルタイム同期フロー

Firebase SDKのonSnapshotリスナーがFirestoreの変更をリアルタイムに検知し、Context Providersの状態を更新、Pagesに反映する。

## コンポーネント詳細

| サービス | 対応ファイル | 役割 |
|---------|------------|------|
| Slack Adapter | `functions/slack_adapter/handler.py` | Slack署名検証、メッセージ抽出、Pipeline呼び出し、スレッド返信 |
| LINE Adapter | `functions/line_adapter/handler.py` | LINE署名検証、メッセージ抽出、Pipeline呼び出し、返信 |
| AI Pipeline | `functions/core/pipeline.py` | メッセージ保存→タスク/スレッド/フォルダ取得→AI生成→検証→DB適用 |
| AI Module | `functions/core/ai.py`, `prompt_builder.py` | Vertex AI呼び出し、プロンプト構築、アクション生成/フォルダ推薦 |
| REST API | `functions/api/tasks_api.py`, `folders_api.py` | タスク/フォルダCRUD、camelCase⇔snake_case変換 |
| Pages/Components | `src/pages/`, `src/components/` | TaskManagementPage（3カラム）、ApiSettingsPage、DnD対応 |
| Context Providers | `src/state/TaskContext.tsx`, `FolderContext.tsx`, `UIContext.tsx` | タスク/フォルダ/UI状態管理、Reducer + Context |
| API Client | `src/api/client.ts`, `tasksApi.ts`, `foldersApi.ts` | REST API呼び出し、楽観的更新 |
| Firebase SDK | `src/firebase.ts`, `src/api/tasksApi.ts` | Firestoreリアルタイムリスナー（onSnapshot）、全チャンネル統合購読 |
