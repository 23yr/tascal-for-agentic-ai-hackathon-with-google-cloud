from google.cloud import firestore
from uuid import uuid4

_db = None


def _get_db():
    global _db
    if _db is None:
        _db = firestore.Client(database="tascal")
    return _db


def apply_action_transaction(channel_id, actions):
    if not actions:
        return "no_action"

    action = actions[0]
    db = _get_db()
    tasks_ref = (
        db.collection("channels")
        .document(channel_id)
        .collection("tasks")
    )

    @firestore.transactional
    def txn(transaction):
        if action["type"] == "create":
            task_id = str(uuid4())
            fields = action["fields"].copy()
            # recommend_dir_path → recommend_dir_path フィールドとして保存
            recommend_dir_path = fields.pop("recommend_dir_path", None)
            transaction.set(
                tasks_ref.document(task_id),
                {
                    **fields,
                    "channel_id": channel_id,
                    "recommend_dir_path": recommend_dir_path,
                    "dir_path": None,  # 新規タスクは「検出」に入る
                    "status": "未着手",
                    "sort_order": 0,
                    "created_at": firestore.SERVER_TIMESTAMP,
                    "updated_at": firestore.SERVER_TIMESTAMP,
                },
            )
            return {"created": task_id}

        doc_ref = tasks_ref.document(action["task_id"])
        snap = doc_ref.get(transaction=transaction)
        if not snap.exists:
            return "task_not_found"

        if action["type"] == "update":
            update_fields = filter_null_fields(action.get("fields", {}))

            if not update_fields:
                return "no_effect"

            update_fields["updated_at"] = firestore.SERVER_TIMESTAMP

            transaction.update(doc_ref, update_fields)
            return "updated"

        if action["type"] == "complete":
            transaction.update(
                doc_ref,
                {
                    "status": "完了",
                    "updated_at": firestore.SERVER_TIMESTAMP,
                },
            )
            return "completed"

        if action["type"] == "cancel":
            transaction.update(
                doc_ref,
                {
                    "status": "保留",
                    "updated_at": firestore.SERVER_TIMESTAMP,
                },
            )
            return "canceled"

    return txn(db.transaction())


def filter_null_fields(fields: dict) -> dict:
    """
    None / null は更新対象から除外する
    """
    return {
        k: v for k, v in fields.items()
        if v is not None
    }
