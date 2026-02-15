from google.cloud import firestore
from uuid import uuid4
from datetime import datetime, timezone
from core.utils.context import should_reset_context

_db = None


def _get_db():
    global _db
    if _db is None:
        _db = firestore.Client(database="tascal")
    return _db


def fetch_last_message(channel_id):
    docs = (
        _get_db().collection("channels")
        .document(channel_id)
        .collection("messages")
        .order_by("created_at", direction=firestore.Query.DESCENDING)
        .limit(1)
        .stream()
    )
    for d in docs:
        return d.to_dict()
    return None


def save_message(channel_id, sender, message):
    now = datetime.now(timezone.utc)
    last_message = fetch_last_message(channel_id)

    if should_reset_context(last_message, message, now):
        thread_id = str(uuid4())
    else:
        thread_id = last_message["thread_id"]

    #thread ごとに分ける
    thread_ref = (
        _get_db().collection("channels")
        .document(channel_id)
        .collection("threads")
        .document(thread_id)
        .collection("messages")
    )

    thread_ref.add(
        {
            "sender": sender,
            "message": message,
            "thread_id": thread_id,
            "created_at": firestore.SERVER_TIMESTAMP,
        }
    )

    #order_by のみ（index不要）
    docs = (
        thread_ref
        .order_by("created_at", direction=firestore.Query.DESCENDING)
        .limit(11)
        .stream()
    )

    docs = list(docs)
    if len(docs) > 10:
        docs[-1].reference.delete()

    return thread_id
