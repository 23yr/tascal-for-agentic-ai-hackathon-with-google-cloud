import os
import json
import logging
import hashlib
import hmac
import time
import requests as http_requests

from core.pipeline import process_chat_internal

SLACK_CHANNEL_PREFIX = "slack_"


def _verify_slack_signature(request, signing_secret):
    """Slack署名検証（HMAC-SHA256）"""
    timestamp = request.headers.get("X-Slack-Request-Timestamp", "")
    signature = request.headers.get("X-Slack-Signature", "")
    if not timestamp or not signature:
        return False
    try:
        if abs(time.time() - float(timestamp)) > 60 * 5:
            return False
    except ValueError:
        return False
    body = request.get_data(as_text=True)
    sig_basestring = f"v0:{timestamp}:{body}"
    my_signature = "v0=" + hmac.new(
        signing_secret.encode(), sig_basestring.encode(), hashlib.sha256
    ).hexdigest()
    return hmac.compare_digest(my_signature, signature)


def _get_user_display_name(bot_token, user_id):
    """Slack users.info APIでユーザー名を取得"""
    try:
        resp = http_requests.get(
            "https://slack.com/api/users.info",
            headers={"Authorization": f"Bearer {bot_token}"},
            params={"user": user_id},
            timeout=5,
        )
        data = resp.json()
        if data.get("ok"):
            profile = data["user"].get("profile", {})
            return profile.get("display_name") or profile.get("real_name") or "Slack User"
    except Exception as e:
        logging.warning(f"Failed to get Slack user info: {e}")
    return "Slack User"


def _post_slack_message(bot_token, channel, text, thread_ts=None):
    """Slackにメッセージを投稿"""
    payload = {"channel": channel, "text": text}
    if thread_ts:
        payload["thread_ts"] = thread_ts
    try:
        resp = http_requests.post(
            "https://slack.com/api/chat.postMessage",
            headers={"Authorization": f"Bearer {bot_token}", "Content-Type": "application/json"},
            json=payload,
            timeout=10,
        )
        data = resp.json()
        if not data.get("ok"):
            logging.error(f"Slack postMessage failed: {data.get('error')}")
    except Exception as e:
        logging.error(f"Slack postMessage exception: {e}")


def handle_slack_webhook(request):
    """Slack Webhookリクエストを処理する"""
    slack_bot_token = os.environ.get("SLACK_BOT_TOKEN")
    slack_signing_secret = os.environ.get("SLACK_SIGNING_SECRET")

    if not slack_signing_secret:
        logging.error("SLACK_SIGNING_SECRET is not set")
        return json.dumps({"error": "Server configuration error"}), 500

    body = request.get_data(as_text=True)
    try:
        data = json.loads(body)
    except (json.JSONDecodeError, TypeError):
        return json.dumps({"error": "Invalid JSON"}), 400

    # URL Verification Challenge
    if data.get("type") == "url_verification":
        return json.dumps({"challenge": data.get("challenge", "")}), 200

    # リトライ検知（AI処理時間によるSlackリトライを防止）
    if request.headers.get("X-Slack-Retry-Num"):
        logging.info("Slack retry detected, skipping")
        return "OK", 200

    # 署名検証
    if not _verify_slack_signature(request, slack_signing_secret):
        logging.error("Invalid Slack signature")
        return json.dumps({"error": "Invalid signature"}), 400

    # event_callbackのみ処理
    if data.get("type") != "event_callback":
        return "OK", 200

    event = data.get("event", {})

    # messageイベントのみ、ボットメッセージは除外
    if event.get("type") != "message" or event.get("bot_id") or event.get("subtype"):
        return "OK", 200

    text = event.get("text", "").strip()
    if not text:
        return "OK", 200

    user_id = event.get("user", "")
    slack_channel = event.get("channel", "")
    thread_ts = event.get("thread_ts") or event.get("ts")
    channel_id = f"{SLACK_CHANNEL_PREFIX}{slack_channel}"

    sender_name = _get_user_display_name(slack_bot_token, user_id)

    try:
        result_data = process_chat_internal(channel_id, text, sender_name, "slack")

        status = result_data.get("status")
        if status == "ok":
            reply_text = f"完了: {result_data.get('applied')}\n\n[Channel ID: {channel_id}]"
        elif status == "rejected":
            reply_text = f"却下: {result_data.get('reason')}"
        else:
            reply_text = f"特になし\n\n[Channel ID: {channel_id}]"

        if reply_text and slack_bot_token:
            _post_slack_message(slack_bot_token, slack_channel, reply_text, thread_ts)

    except Exception as e:
        logging.error(f"Slack processing error: {e}")

    return "OK", 200
