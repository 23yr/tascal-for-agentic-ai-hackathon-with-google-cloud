import os
import json
import logging
from linebot.v3 import WebhookHandler
from linebot.v3.messaging import Configuration, ApiClient, MessagingApi, ReplyMessageRequest, TextMessage
from linebot.v3.exceptions import InvalidSignatureError
from linebot.v3.webhooks import MessageEvent, TextMessageContent

from core.pipeline import process_chat_internal


def handle_line_webhook(request):
    """LINE Webhookリクエストを処理する"""
    line_access_token = os.environ.get("LINE_ACCESS_TOKEN")
    line_channel_secret = os.environ.get("LINE_CHANNEL_SECRET")

    # デバッグログ
    logging.info(f"LINE_CHANNEL_SECRET exists: {bool(line_channel_secret)}")
    logging.info(f"LINE_ACCESS_TOKEN exists: {bool(line_access_token)}")

    if not line_channel_secret:
        logging.error("LINE_CHANNEL_SECRET is not set")
        return "Server configuration error", 500

    configuration = Configuration(access_token=line_access_token)
    handler = WebhookHandler(line_channel_secret)

    @handler.add(MessageEvent, message=TextMessageContent)
    def handle_message(event):
        text = event.message.text
        user_id = event.source.user_id
        group_id = getattr(event.source, "group_id", None)
        room_id = getattr(event.source, "room_id", None)
        channel_id = group_id or room_id or user_id

        logging.info(f"LINE channel_id: {channel_id}")

        # ユーザーのdisplay_nameを取得
        sender_name = "LINE User"
        try:
            with ApiClient(configuration) as api_client:
                line_bot_api = MessagingApi(api_client)
                if group_id:
                    profile = line_bot_api.get_group_member_profile(group_id, user_id)
                elif room_id:
                    profile = line_bot_api.get_room_member_profile(room_id, user_id)
                else:
                    profile = line_bot_api.get_profile(user_id)
                sender_name = profile.display_name
        except Exception as e:
            logging.warning(f"Failed to get LINE profile: {e}")

        payload = {
            "channel_id": channel_id,
            "message": text,
            "sender_name": sender_name,
            "source_app": "line",
        }

        try:
            result_data = process_chat_internal(
                channel_id=payload["channel_id"],
                message=payload["message"],
                sender=payload["sender_name"],
                app=payload["source_app"],
            )

            reply_text = ""
            status = result_data.get("status")

            if status == "ok":
                reply_text = f"完了: {result_data.get('applied')}\n\n[Channel ID: {channel_id}]"
            elif status == "rejected":
                reply_text = f"却下: {result_data.get('reason')}"
            else:
                reply_text = f"特になし\n\n[Channel ID: {channel_id}]"

            if reply_text:
                with ApiClient(configuration) as api_client:
                    line_bot_api = MessagingApi(api_client)
                    line_bot_api.reply_message(
                        ReplyMessageRequest(
                            reply_token=event.reply_token,
                            messages=[TextMessage(text=reply_text)]
                        )
                    )

        except Exception as e:
            logging.error(f"LINE Error: {e}")

    signature = request.headers.get("X-Line-Signature")
    body = request.get_data(as_text=True)

    logging.info(f"Received signature: {signature[:20] if signature else 'None'}...")
    logging.info(f"Body length: {len(body)}")
    logging.info(f"Body preview: {body[:100] if body else 'empty'}")

    try:
        handler.handle(body, signature)
    except InvalidSignatureError as e:
        logging.error(f"Invalid signature error: {e}")
        logging.error(f"Secret used (first 8 chars): {line_channel_secret[:8] if line_channel_secret else 'None'}")
        return "Invalid signature", 400
    except Exception as e:
        logging.error(f"Unexpected error: {e}")
        return f"Error: {str(e)}", 500

    return "OK", 200
