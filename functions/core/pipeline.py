from core.firestore_repo import fetch_tasks_minimal, fetch_thread_messages, fetch_folders_with_fallback
from core.message_repo import save_message
from core.ai import generate_actions
from core.validate import validate_actions
from core.actions import apply_action_transaction


def process_chat_internal(channel_id, message, sender, app):
    """チャットメッセージを処理するコアパイプライン"""
    thread_id = save_message(channel_id, sender, message)
    current_tasks = fetch_tasks_minimal(channel_id)
    thread_messages = fetch_thread_messages(channel_id, thread_id)
    folders = fetch_folders_with_fallback(channel_id)

    actions = generate_actions(
        current_tasks=current_tasks,
        thread_messages=thread_messages,
        message=message,
        sender=sender,
        app=app,
        folders=folders,
    )

    try:
        validate_actions(actions)
    except ValueError as e:
        return {
            "status": "rejected",
            "reason": str(e),
            "actions": actions,
        }

    result = apply_action_transaction(channel_id, actions)
    return {"status": "ok", "applied": result}
