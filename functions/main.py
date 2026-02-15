import json
import os
from dotenv import load_dotenv
from firebase_functions import https_fn, options

from core.firestore_repo import fetch_tasks_minimal, fetch_thread_messages, fetch_folders
from core.message_repo import save_message
from core.ai import generate_actions
from core.validate import validate_actions
from core.actions import apply_action_transaction
from line_adapter.handler import handle_line_webhook
from slack_adapter.handler import handle_slack_webhook
from api.tasks_api import handle_tasks_request
from api.folders_api import handle_folders_request

# .envファイルから環境変数を読み込む
load_dotenv()


@https_fn.on_request(
    region="asia-northeast1",
    invoker="public",
    memory=options.MemoryOption.MB_512,
)
def process_chat(req: https_fn.Request) -> https_fn.Response:
    """コアAI処理Function"""
    data = req.get_json(silent=True)
    if not data:
        return https_fn.Response("JSON required", status=400)

    channel_id = data.get("channel_id")
    message = data.get("message")
    sender = data.get("sender_name", "不明")
    app = data.get("source_app", "Unknown")

    if not channel_id or not message:
        return https_fn.Response("channel_id and message required", status=400)

    # 1. メッセージ保存 & thread判定
    thread_id = save_message(channel_id, sender, message)

    # 2. 現在タスク取得
    current_tasks = fetch_tasks_minimal(channel_id)

    # 3. 同一スレッドの履歴取得（最大10件）
    thread_messages = fetch_thread_messages(channel_id, thread_id)

    # 4. フォルダ一覧取得（AI推薦用）
    folders = fetch_folders(channel_id)

    # 5. AI判断
    actions = generate_actions(
        current_tasks=current_tasks,
        thread_messages=thread_messages,
        message=message,
        sender=sender,
        app=app,
        folders=folders,
    )

    # 6. validation
    try:
        validate_actions(actions)
    except ValueError as e:
        return https_fn.Response(
            json.dumps(
                {"status": "rejected", "reason": str(e), "actions": actions},
                ensure_ascii=False,
            ),
            status=200,
            content_type="application/json",
        )

    # 7. DB反映
    result = apply_action_transaction(channel_id, actions)

    return https_fn.Response(
        json.dumps({"status": "ok", "applied": result}, ensure_ascii=False),
        status=200,
        content_type="application/json",
    )


@https_fn.on_request(
    region="asia-northeast1",
    invoker="public",
    secrets=["LINE_ACCESS_TOKEN", "LINE_CHANNEL_SECRET"],
    memory=options.MemoryOption.MB_512,
)
def line_webhook(req: https_fn.Request) -> https_fn.Response:
    """LINE Webhook Function"""
    result = handle_line_webhook(req)
    if isinstance(result, tuple):
        return https_fn.Response(result[0], status=result[1])
    return https_fn.Response(result)


@https_fn.on_request(
    region="asia-northeast1",
    invoker="public",
    secrets=["SLACK_BOT_TOKEN", "SLACK_SIGNING_SECRET"],
    memory=options.MemoryOption.MB_512,
)
def slack_webhook(req: https_fn.Request) -> https_fn.Response:
    """Slack Webhook Function"""
    result = handle_slack_webhook(req)
    if isinstance(result, tuple):
        body, status = result
        if status == 200 and '"challenge"' in str(body):
            return https_fn.Response(body, status=200, content_type="application/json")
        return https_fn.Response(body, status=status)
    return https_fn.Response(result)


CORS_HEADERS = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
}


@https_fn.on_request(
    region="asia-northeast1",
    invoker="public",
)
def api(req: https_fn.Request) -> https_fn.Response:
    """フロントエンドCRUD API Function（パスベースルーティング）"""

    # OPTIONSプリフライトリクエストの処理
    if req.method == "OPTIONS":
        return https_fn.Response("", status=204, headers=CORS_HEADERS)

    path = req.path

    # /api プレフィックスを除去
    if path.startswith("/api"):
        path = path[4:]

    if path.startswith("/tasks"):
        return handle_tasks_request(req, path)
    elif path.startswith("/folders"):
        return handle_folders_request(req, path)
    else:
        return https_fn.Response(
            json.dumps({"error": "Not Found"}, ensure_ascii=False),
            status=404,
            content_type="application/json",
            headers=CORS_HEADERS,
        )
