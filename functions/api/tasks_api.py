import json
from firebase_functions import https_fn
from google.cloud import firestore
from uuid import uuid4

_db = None


def _get_db():
    global _db
    if _db is None:
        _db = firestore.Client(database="tascal")
    return _db

# フロントエンド camelCase → バックエンド snake_case マッピング
FIELD_MAP_TO_DB = {
    "name": "task_name",
    "description": "detail",
    "requester": "requester",
    "assignee": "assignee",
    "deadline": "deadline",
    "status": "status",
    "dirPath": "dir_path",
    "recommendDirPath": "recommend_dir_path",
    "sortOrder": "sort_order",
    "source": "source",
    "extractionBasis": "extraction_basis",
}

FIELD_MAP_TO_API = {v: k for k, v in FIELD_MAP_TO_DB.items()}

# フロントエンド ステータス ↔ バックエンド ステータス
STATUS_TO_DB = {
    "未完了": "未着手",
    "完了": "完了",
}

STATUS_TO_API = {
    "未着手": "未完了",
    "保留": "未完了",
    "完了": "完了",
}


def _to_db_fields(data: dict) -> dict:
    """フロントエンドのcamelCaseフィールドをDB用snake_caseに変換"""
    result = {}
    for key, value in data.items():
        db_key = FIELD_MAP_TO_DB.get(key, key)
        if db_key == "status" and value in STATUS_TO_DB:
            value = STATUS_TO_DB[value]
        result[db_key] = value
    return result


def _to_api_fields(doc_id: str, data: dict) -> dict:
    """DBのsnake_caseフィールドをフロントエンド用camelCaseに変換"""
    result = {"id": doc_id}
    for key, value in data.items():
        api_key = FIELD_MAP_TO_API.get(key, key)
        if key == "status" and value in STATUS_TO_API:
            value = STATUS_TO_API[value]
        if key in ("created_at", "updated_at") and value is not None:
            try:
                value = value.isoformat()
            except AttributeError:
                pass
            api_key = "createdAt" if key == "created_at" else "updatedAt"
        result[api_key] = value
    return result


CORS_HEADERS = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
}


def _json_response(data, status=200):
    return https_fn.Response(
        json.dumps(data, ensure_ascii=False, default=str),
        status=status,
        content_type="application/json",
        headers=CORS_HEADERS,
    )


def _options_response():
    return https_fn.Response("", status=204, headers=CORS_HEADERS)


def handle_tasks_request(req: https_fn.Request, path: str) -> https_fn.Response:
    """タスクAPIのルーティング"""
    method = req.method

    # OPTIONSプリフライトリクエストの処理
    if method == "OPTIONS":
        return _options_response()

    # GET /tasks?channel_id=X → 一覧取得
    if path == "/tasks" and method == "GET":
        return _list_tasks(req)

    # POST /tasks → 作成
    if path == "/tasks" and method == "POST":
        return _create_task(req)

    # PUT /tasks/reorder → 並び替え
    if path == "/tasks/reorder" and method == "PUT":
        return _reorder_tasks(req)

    # POST /tasks/{id}/recommend-folder → AI推薦
    if "/recommend-folder" in path and method == "POST":
        task_id = path.split("/tasks/")[1].split("/recommend-folder")[0]
        return _recommend_folder(req, task_id)

    # PUT /tasks/{id} → 更新
    if path.startswith("/tasks/") and method == "PUT":
        task_id = path.split("/tasks/")[1]
        if task_id and task_id != "reorder":
            return _update_task(req, task_id)

    # DELETE /tasks/{id} → 削除
    if path.startswith("/tasks/") and method == "DELETE":
        task_id = path.split("/tasks/")[1]
        if task_id:
            return _delete_task(req, task_id)

    return _json_response({"error": "Not Found"}, 404)


def _list_tasks(req: https_fn.Request) -> https_fn.Response:
    channel_id = req.args.get("channel_id")
    if not channel_id:
        return _json_response({"error": "channel_id is required"}, 400)

    docs = (
        _get_db().collection("channels")
        .document(channel_id)
        .collection("tasks")
        .order_by("sort_order")
        .stream()
    )

    tasks = []
    for d in docs:
        tasks.append(_to_api_fields(d.id, d.to_dict()))

    return _json_response(tasks)


def _create_task(req: https_fn.Request) -> https_fn.Response:
    data = req.get_json(silent=True)
    if not data:
        return _json_response({"error": "JSON required"}, 400)

    channel_id = data.pop("channelId", None)
    if not channel_id:
        return _json_response({"error": "channelId is required"}, 400)

    db_fields = _to_db_fields(data)
    task_id = str(uuid4())

    db_fields.setdefault("status", "未着手")
    db_fields["channel_id"] = channel_id
    db_fields["created_at"] = firestore.SERVER_TIMESTAMP
    db_fields["updated_at"] = firestore.SERVER_TIMESTAMP

    doc_ref = (
        _get_db().collection("channels")
        .document(channel_id)
        .collection("tasks")
        .document(task_id)
    )
    doc_ref.set(db_fields)

    # 作成したドキュメントを読み取って返却
    snap = doc_ref.get()
    return _json_response(_to_api_fields(snap.id, snap.to_dict()), 201)


def _update_task(req: https_fn.Request, task_id: str) -> https_fn.Response:
    data = req.get_json(silent=True)
    if not data:
        return _json_response({"error": "JSON required"}, 400)

    channel_id = data.pop("channelId", None)
    if not channel_id:
        return _json_response({"error": "channelId is required"}, 400)

    db_fields = _to_db_fields(data)
    # None値を除外
    db_fields = {k: v for k, v in db_fields.items() if v is not None}
    db_fields["updated_at"] = firestore.SERVER_TIMESTAMP

    doc_ref = (
        _get_db().collection("channels")
        .document(channel_id)
        .collection("tasks")
        .document(task_id)
    )

    snap = doc_ref.get()
    if not snap.exists:
        return _json_response({"error": "Task not found"}, 404)

    doc_ref.update(db_fields)

    snap = doc_ref.get()
    return _json_response(_to_api_fields(snap.id, snap.to_dict()))


def _delete_task(req: https_fn.Request, task_id: str) -> https_fn.Response:
    channel_id = req.args.get("channel_id")
    if not channel_id:
        return _json_response({"error": "channel_id is required"}, 400)

    doc_ref = (
        _get_db().collection("channels")
        .document(channel_id)
        .collection("tasks")
        .document(task_id)
    )

    snap = doc_ref.get()
    if not snap.exists:
        return _json_response({"error": "Task not found"}, 404)

    doc_ref.delete()
    return _json_response({"deleted": task_id})


def _recommend_folder(req: https_fn.Request, task_id: str) -> https_fn.Response:
    data = req.get_json(silent=True) or {}
    channel_id = data.get("channelId")
    if not channel_id:
        return _json_response({"error": "channelId is required"}, 400)

    db = _get_db()
    # タスク取得
    task_ref = db.collection("channels").document(channel_id).collection("tasks").document(task_id)
    task_snap = task_ref.get()
    if not task_snap.exists:
        return _json_response({"error": "Task not found"}, 404)

    # フォルダ一覧取得（チャンネルにフォルダがなければ他チャンネルからフォールバック）
    from core.firestore_repo import fetch_folders_with_fallback
    folders = fetch_folders_with_fallback(channel_id)
    folder_names = [f["name"] for f in folders]

    if not folder_names:
        return _json_response({"error": "No folders available"}, 400)

    # AI推薦
    from core.ai import recommend_folder
    result = recommend_folder(task=task_snap.to_dict(), folder_names=folder_names)

    # Firestore更新
    task_ref.update({
        "recommend_dir_path": result,
        "updated_at": firestore.SERVER_TIMESTAMP,
    })

    return _json_response({"recommendDirPath": result})


def _reorder_tasks(req: https_fn.Request) -> https_fn.Response:
    data = req.get_json(silent=True)
    if not data:
        return _json_response({"error": "JSON required"}, 400)

    channel_id = data.get("channelId")
    ordered_ids = data.get("orderedIds", [])

    if not channel_id:
        return _json_response({"error": "channelId is required"}, 400)

    db = _get_db()
    batch = db.batch()
    tasks_ref = db.collection("channels").document(channel_id).collection("tasks")

    for idx, task_id in enumerate(ordered_ids):
        doc_ref = tasks_ref.document(task_id)
        batch.update(doc_ref, {
            "sort_order": idx,
            "updated_at": firestore.SERVER_TIMESTAMP,
        })

    batch.commit()
    return _json_response({"reordered": len(ordered_ids)})
