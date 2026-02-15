from datetime import timedelta

TIME_GAP_MINUTES = 60
RESET_KEYWORDS = ["別件", "ところで", "話は変わるけど"]

def should_reset_context(last_message, new_message, now):
    if not last_message:
        return True

    last_time = last_message["created_at"]

    if now - last_time > timedelta(minutes=TIME_GAP_MINUTES):
        return True

    if any(k in new_message for k in RESET_KEYWORDS):
        return True

    return False
