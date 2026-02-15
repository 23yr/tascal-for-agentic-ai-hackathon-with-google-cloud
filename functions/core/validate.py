ALLOWED_TYPES = {"create", "update", "complete", "cancel"}
REQUIRED_CREATE_FIELDS = {"task_name"}

def validate_actions(actions):
    if not isinstance(actions, list):
        raise ValueError("actions must be list")

    if len(actions) > 1:
        raise ValueError("Only one action allowed")

    if not actions:
        return

    action = actions[0]

    if action["type"] not in ALLOWED_TYPES:
        raise ValueError("Invalid action type")

    if action["type"] != "create" and not action.get("task_id"):
        raise ValueError("task_id required")

    if action["type"] == "create":
        fields = action.get("fields", {})
        missing = [f for f in REQUIRED_CREATE_FIELDS if not fields.get(f)]
        if missing:
            raise ValueError(
                f"Missing required fields for create: {', '.join(missing)}"
            )
