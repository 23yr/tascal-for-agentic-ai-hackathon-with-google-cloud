"""AI module for generating task actions from chat messages."""
import json
from core.prompt_builder import build_prompt

_model = None
_initialized = False


def _get_model():
    global _model, _initialized
    if not _initialized:
        import vertexai
        from vertexai.generative_models import GenerativeModel, GenerationConfig

        vertexai.init(location="asia-northeast1")

        _model = GenerativeModel(
            "gemini-2.5-pro",
            generation_config=GenerationConfig(
                response_mime_type="application/json",
                temperature=0.2,
                top_p=0.9,
            ),
        )
        _initialized = True
    return _model


def recommend_folder(*, task, folder_names):
    """タスクに対する最適フォルダを推薦"""
    from core.prompt_builder import build_recommend_folder_prompt
    prompt = build_recommend_folder_prompt(task=task, folder_names=folder_names)
    response = _get_model().generate_content(prompt)
    parsed = json.loads(response.text)
    result = parsed.get("recommend_dir_path")
    # フォルダリストに存在する名前のみ許可
    if result and result not in folder_names:
        return None
    return result


def generate_actions(*, current_tasks, thread_messages, message, sender, app, folders=None):
    prompt = build_prompt(
        current_tasks=current_tasks,
        thread_messages=thread_messages,
        message=message,
        sender=sender,
        app=app,
        folders=folders,
    )

    response = _get_model().generate_content(prompt)
    raw = response.text

    try:
        parsed = json.loads(raw)
    except json.JSONDecodeError:
        raise ValueError("AI output is not valid JSON")

    if isinstance(parsed, list):
        return parsed

    if isinstance(parsed, dict) and "actions" in parsed:
        return parsed["actions"]

    raise ValueError("Unexpected AI output format")
