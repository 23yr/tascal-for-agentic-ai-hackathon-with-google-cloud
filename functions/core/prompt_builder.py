import json
import datetime

SYSTEM_PROMPT = """\
あなたはチャット内容を解析し、
タスク管理DBを更新するための action JSON のみを出力するAIです。
JSON以外は出力禁止。
"""

RULES_PROMPT = """\
- 一般的・慣習的な業務表現は補完してよい
  例: 見積もり → 見積書作成
- 明示されていない推測は禁止
"""

SAFETY_RULES_PROMPT = """\
- create の場合 task_name は必須。他のフィールドは文脈から読み取れる場合のみ埋める
- requester(依頼者): タスクを依頼した人物名。「〇〇さんから頼まれた」「〇〇より依頼」等から抽出。送信者自身が依頼している場合は送信者名を入れる
- assignee(担当者): タスクを実行する人物名。「〇〇さんにお願い」「〇〇担当」「@〇〇」等から抽出。明示されていなければ null
- recommend_dir_path(推奨フォルダ): フォルダリストから最も適切なフォルダ名を選択。該当なしなら null
- 判断不能なら actions を空配列にする
"""

OUTPUT_FORMAT_PROMPT = """\
{
  "actions": [
    {
      "type": "create | update | complete | cancel",
      "task_id": "string | null",
      "fields": {
        "task_name": "string | null",
        "detail": "string | null",
        "deadline": "YYYY-MM-DD | null",
        "requester": "string | null",
        "assignee": "string | null",
        "recommend_dir_path": "string | null"
      }
    }
  ]
}
"""

RECOMMEND_FOLDER_PROMPT = """\
あなたはタスク管理の専門家です。
以下のタスク情報とフォルダリストを見て、最も適切なフォルダ名を1つ選んでください。
どのフォルダにも該当しない場合は null を返してください。
フォルダリストに存在する名前のみ使用可能です。

JSON形式で出力: {"recommend_dir_path": "フォルダ名" | null}
"""


def build_recommend_folder_prompt(*, task, folder_names):
    """フォルダ推薦用のプロンプトを構築"""
    task_info = {
        "task_name": task.get("task_name", ""),
        "detail": task.get("detail", ""),
        "requester": task.get("requester", ""),
        "assignee": task.get("assignee", ""),
    }
    return "\n\n".join([
        RECOMMEND_FOLDER_PROMPT,
        f"タスク情報: {json.dumps(task_info, ensure_ascii=False)}",
        f"フォルダリスト: {json.dumps(folder_names, ensure_ascii=False)}",
    ])


def build_prompt(*, current_tasks, thread_messages, message, sender, app, folders=None):
    today = datetime.date.today().isoformat()
    folder_names = [f["name"] for f in (folders or [])]

    return "\n\n".join(
        [
            SYSTEM_PROMPT,
            RULES_PROMPT,
            SAFETY_RULES_PROMPT,
            f"今日: {today}",
            f"現在タスク: {json.dumps(current_tasks, ensure_ascii=False)}",
            f"フォルダリスト: {json.dumps(folder_names, ensure_ascii=False)}",
            f"履歴: {json.dumps(thread_messages, ensure_ascii=False)}",
            f"新メッセージ: {message}",
            f"送信者: {sender}",
            OUTPUT_FORMAT_PROMPT,
        ]
    )
