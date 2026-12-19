import httpx
from typing import Any
from app.config import settings


async def send_whatsapp_payload(payload: dict[str, Any]) -> dict[str, Any]:
    url = f"{settings.WHATSAPP_GRAPH_URL}/{settings.WHATSAPP_PHONE_NUMBER_ID}/messages"
    headers = {
        "Authorization": f"Bearer {settings.WHATSAPP_ACCESS_TOKEN}",
        "Content-Type": "application/json",
    }
    async with httpx.AsyncClient(timeout=15.0) as client:
        resp = await client.post(url, headers=headers, json=payload)
        return {"status_code": resp.status_code, "body": resp.json() if resp.content else {}}


async def send_text(to: str, body: str) -> dict[str, Any]:
    return await send_whatsapp_payload(
        {
            "messaging_product": "whatsapp",
            "recipient_type": "individual",
            "to": to,
            "type": "text",
            "text": {"preview_url": True, "body": body},
        }
    )


async def send_buttons(to: str, body: str, buttons: list[tuple[str, str]]) -> dict[str, Any]:
    return await send_whatsapp_payload(
        {
            "messaging_product": "whatsapp",
            "recipient_type": "individual",
            "to": to,
            "type": "interactive",
            "interactive": {
                "type": "button",
                "body": {"text": body},
                "action": {
                    "buttons": [
                        {"type": "reply", "reply": {"id": btn_id, "title": title[:20]}}
                        for btn_id, title in buttons[:3]
                    ]
                },
            },
        }
    )


async def send_list(
    to: str,
    body: str,
    button_text: str,
    section_title: str,
    rows: list[dict[str, str]],
) -> dict[str, Any]:
    return await send_whatsapp_payload(
        {
            "messaging_product": "whatsapp",
            "recipient_type": "individual",
            "to": to,
            "type": "interactive",
            "interactive": {
                "type": "list",
                "body": {"text": body},
                "action": {
                    "button": button_text[:20],
                    "sections": [
                        {
                            "title": section_title[:24],
                            "rows": [
                                {
                                    "id": r["id"],
                                    "title": r["title"][:24],
                                    "description": r.get("description", "")[:72],
                                }
                                for r in rows[:10]
                            ],
                        }
                    ],
                },
            },
        }
    )


async def send_location_request(to: str, body: str) -> dict[str, Any]:
    return await send_whatsapp_payload(
        {
            "messaging_product": "whatsapp",
            "recipient_type": "individual",
            "to": to,
            "type": "interactive",
            "interactive": {
                "type": "location_request_message",
                "body": {"text": body},
                "action": {"name": "send_location"},
            },
        }
    )


async def send_document(to: str, link: str, filename: str, caption: str = "") -> dict[str, Any]:
    return await send_whatsapp_payload(
        {
            "messaging_product": "whatsapp",
            "recipient_type": "individual",
            "to": to,
            "type": "document",
            "document": {
                "link": link,
                "filename": filename,
                "caption": caption,
            },
        }
    )


async def send_cta_url(to: str, body: str, display_text: str, url: str) -> dict[str, Any]:
    return await send_whatsapp_payload(
        {
            "messaging_product": "whatsapp",
            "recipient_type": "individual",
            "to": to,
            "type": "interactive",
            "interactive": {
                "type": "cta_url",
                "body": {"text": body},
                "action": {
                    "name": "cta_url",
                    "parameters": {
                        "display_text": display_text[:20],
                        "url": url,
                    },
                },
            },
        }
    )
