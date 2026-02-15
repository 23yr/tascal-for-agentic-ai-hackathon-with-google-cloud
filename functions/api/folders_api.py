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


def _to_api_fields(doc_id: str, data: dict, channel_id: str) -> dict:
    """DBフィールドをフロントエンド用camelCaseに変換"""
    result = {"id": doc_id, "channelId": channel_id}
    for key, value in data.items():
        if key == "sort_order":
            result["sortOrder"] = value
        elif key == "created_at":
            try:
                result["createdAt"] = value.isoformat()
            except AttributeError:
                result["createdAt"] = str(value) if value else None
        elif key == "updated_at":
            try:
                result["updatedAt"] = value.isoformat()
            except AttributeError:
                result["updatedAt"] = str(value) if value else None
        else:
            result[key] = value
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


def handle_folders_request(req: https_fn.Request, path: str) -> https_fn.Response:
    """フォルダAPIのルーティング"""
    method = req.method

    # OPTIONSプリフライトリクエストの処理
    if method == "OPTIONS":
        return _options_response()

    # GET /folders?channel_id=X → 一覧取得
    if path == "/folders" and method == "GET":
        return _list_folders(req)

    # POST /folders → 作成
    if path == "/folders" and method == "POST":
        return _create_folder(req)

    # PUT /folders/reorder → 並び替え
    if path == "/folders/reorder" and method == "PUT":
        return _reorder_folders(req)

    # PUT /folders/{id} → 更新
    if path.startswith("/folders/") and method == "PUT":
        folder_id = path.split("/folders/")[1]
        if folder_id and folder_id != "reorder":
            return _update_folder(req, folder_id)

    # DELETE /folders/{id} → 削除
    if path.startswith("/folders/") and method == "DELETE":
        folder_id = path.split("/folders/")[1]
        if folder_id:
            return _delete_folder(req, folder_id)

    return _json_response({"error": "Not Found"}, 404)


def _list_folders(req: https_fn.Request) -> https_fn.Response:
    channel_id = req.args.get("channel_id")
    if not channel_id:
        return _json_response({"error": "channel_id is required"}, 400)

    docs = (
        _get_db().collection("channels")
        .document(channel_id)
        .collection("folders")
        .order_by("sort_order")
        .stream()
    )

    folders = []
    for d in docs:
        folders.append(_to_api_fields(d.id, d.to_dict(), channel_id))

    return _json_response(folders)


def _create_folder(req: https_fn.Request) -> https_fn.Response:
    data = req.get_json(silent=True)
    if not data:
        return _json_response({"error": "JSON required"}, 400)

    channel_id = data.get("channelId")
    name = data.get("name")
    sort_order = data.get("sortOrder", 0)

    if not channel_id:
        return _json_response({"error": "channelId is required"}, 400)
    if not name:
        return _json_response({"error": "name is required"}, 400)

    folder_id = str(uuid4())
    doc_ref = (
        _get_db().collection("channels")
        .document(channel_id)
        .collection("folders")
        .document(folder_id)
    )

    doc_ref.set({
        "name": name,
        "sort_order": sort_order,
        "created_at": firestore.SERVER_TIMESTAMP,
        "updated_at": firestore.SERVER_TIMESTAMP,
    })

    snap = doc_ref.get()
    return _json_response(_to_api_fields(snap.id, snap.to_dict(), channel_id), 201)


def _update_folder(req: https_fn.Request, folder_id: str) -> https_fn.Response:
    data = req.get_json(silent=True)
    if not data:
        return _json_response({"error": "JSON required"}, 400)

    channel_id = data.get("channelId")
    if not channel_id:
        return _json_response({"error": "channelId is required"}, 400)

    update_fields = {}
    if "name" in data:
        update_fields["name"] = data["name"]
    if "sortOrder" in data:
        update_fields["sort_order"] = data["sortOrder"]
    update_fields["updated_at"] = firestore.SERVER_TIMESTAMP

    doc_ref = (
        _get_db().collection("channels")
        .document(channel_id)
        .collection("folders")
        .document(folder_id)
    )

    snap = doc_ref.get()
    if not snap.exists:
        return _json_response({"error": "Folder not found"}, 404)

    doc_ref.update(update_fields)

    snap = doc_ref.get()
    return _json_response(_to_api_fields(snap.id, snap.to_dict(), channel_id))


def _delete_folder(req: https_fn.Request, folder_id: str) -> https_fn.Response:
    channel_id = req.args.get("channel_id")
    if not channel_id:
        return _json_response({"error": "channel_id is required"}, 400)

    doc_ref = (
        _get_db().collection("channels")
        .document(channel_id)
        .collection("folders")
        .document(folder_id)
    )

    snap = doc_ref.get()
    if not snap.exists:
        return _json_response({"error": "Folder not found"}, 404)

    doc_ref.delete()
    return _json_response({"deleted": folder_id})


def _reorder_folders(req: https_fn.Request) -> https_fn.Response:
    data = req.get_json(silent=True)
    if not data:
        return _json_response({"error": "JSON required"}, 400)

    channel_id = data.get("channelId")
    ordered_ids = data.get("orderedIds", [])

    if not channel_id:
        return _json_response({"error": "channelId is required"}, 400)

    db = _get_db()
    batch = db.batch()
    folders_ref = db.collection("channels").document(channel_id).collection("folders")

    for idx, folder_id in enumerate(ordered_ids):
        doc_ref = folders_ref.document(folder_id)
        batch.update(doc_ref, {
            "sort_order": idx,
            "updated_at": firestore.SERVER_TIMESTAMP,
        })

    batch.commit()
    return _json_response({"reordered": len(ordered_ids)})
