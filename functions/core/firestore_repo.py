from google.cloud import firestore

_db = None


def _get_db():
    global _db
    if _db is None:
        _db = firestore.Client(database="tascal")
    return _db


def fetch_tasks_minimal(channel_id):
    docs = (
        _get_db().collection("channels")
        .document(channel_id)
        .collection("tasks")
        .where("status", "in", ["未着手", "保留"])  # 完了済みはAIに渡さないほうが軽量
        .stream()
    )

    return [
        {
            "task_id": d.id,
            "task_name": d.get("task_name"),
            "deadline": d.get("deadline"),
            "status": d.get("status"),
        }
        for d in docs
    ]


def fetch_folders(channel_id):
    """フォルダ一覧を取得"""
    docs = (
        _get_db().collection("channels")
        .document(channel_id)
        .collection("folders")
        .order_by("sort_order")
        .stream()
    )

    return [
        {
            "id": d.id,
            "name": d.get("name"),
        }
        for d in docs
    ]

def fetch_folders_with_fallback(channel_id):
    """チャンネルのフォルダを取得。なければ他チャンネルから取得"""
    folders = fetch_folders(channel_id)
    if folders:
        return folders

    # 他チャンネルのフォルダをフォールバック取得
    db = _get_db()
    for channel_doc in db.collection("channels").list_documents():
        if channel_doc.id == channel_id:
            continue
        docs = channel_doc.collection("folders").order_by("sort_order").stream()
        fallback = [{"id": d.id, "name": d.get("name")} for d in docs]
        if fallback:
            return fallback

    return []


def fetch_thread_messages(channel_id, thread_id, limit=10):
    docs = (
        _get_db().collection("channels")
        .document(channel_id)
        .collection("threads")
        .document(thread_id)
        .collection("messages")
        .order_by("created_at")
        .limit(limit)
        .stream()
    )

    result = []
    for d in docs:
        data = d.to_dict()
        created_at = data.get("created_at")

        if created_at:
            data["created_at"] = created_at.isoformat()

        result.append(data)

    return result
