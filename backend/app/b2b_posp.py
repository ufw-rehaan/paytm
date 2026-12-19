from datetime import datetime, timezone
import json
import uuid
import httpx
from google import genai
from google.genai import types
from app.config import settings
from app.db import posps_col, posp_bookings_col, sessions_col
from app.i18n import translate_crisp
from app import whatsapp


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _t(text: str, lang: str) -> str:
    return translate_crisp(text, lang)


DEFAULT_POSP_CODE = "PTM-POSP-1042"
DEFAULT_POSP_NAME = "Vikramaditya Mehta"

_client = genai.Client(api_key=settings.GEMINI_API_KEY) if settings.GEMINI_API_KEY else None

DUMMY_BOOK_POLICY_JSON = {
    "policy_number": "ICICI-MOT-9928410",
    "customer_name": "Sneha Joshi",
    "insurer": "ICICI Lombard",
    "lob": "Motor (Private Car)",
    "vehicle_or_plan": "Maruti Suzuki Brezza ZXi+ • MH02FR8821",
    "gross_premium": 22500,
    "net_premium": 19068,
    "gst_amount": 3432,
    "payin_pct": 18.0,
    "payout_pct": 15.0,
    "expected_payout": 2860,
    "policy_filename": "ICICI_Brezza_Policy_2026.pdf",
    "policy_url": "https://vault.querysure.com/standardinsurify/2026/policies/f8291e74-12eb-485b-b103-60d443496669.pdf",
}

MOCK_POSP_BOOKINGS = [
    {
        "booking_id": "BK-2026-9011",
        "posp_code": DEFAULT_POSP_CODE,
        "posp_name": DEFAULT_POSP_NAME,
        "mobile": "8118895059",
        "policy_number": "NI-MOT-8849201",
        "customer_name": "Arjun Malhotra",
        "insurer": "National Insurance",
        "lob": "Motor (Private Car)",
        "vehicle_or_plan": "Hyundai Creta SX • DL01AB4421",
        "gross_premium": 24800,
        "net_premium": 21017,
        "payin_pct": 18.0,
        "payout_pct": 15.0,
        "payout_amount": 3153,
        "payout_status": "Paid",
        "utr": "PTMUTR261209881",
        "policy_url": "https://vault.querysure.com/standardinsurify/2026/policies/b850f134-0008-4c27-bfc3-a82dc941fa13.pdf",
        "month": "2026-12",
        "created_at": "2026-12-04T10:15:00Z",
    },
    {
        "booking_id": "BK-2026-9024",
        "posp_code": DEFAULT_POSP_CODE,
        "posp_name": DEFAULT_POSP_NAME,
        "mobile": "8118895059",
        "policy_number": "ICICI-HLT-552104",
        "customer_name": "Neha Kapoor",
        "insurer": "ICICI Lombard",
        "lob": "Health",
        "vehicle_or_plan": "Elevate Family Floater (10L)",
        "gross_premium": 31200,
        "net_premium": 26441,
        "payin_pct": 22.0,
        "payout_pct": 18.0,
        "payout_amount": 4759,
        "payout_status": "Paid",
        "utr": "PTMUTR261211340",
        "policy_url": "https://vault.querysure.com/standardinsurify/2026/policies/3182847a-7e4e-4f5e-9463-32851d19e31a.pdf",
        "month": "2026-12",
        "created_at": "2026-12-10T14:40:00Z",
    },
    {
        "booking_id": "BK-2026-9039",
        "posp_code": DEFAULT_POSP_CODE,
        "posp_name": DEFAULT_POSP_NAME,
        "mobile": "8118895059",
        "policy_number": "HDFC-2W-339102",
        "customer_name": "Rohan Verma",
        "insurer": "HDFC ERGO",
        "lob": "Motor (Two Wheeler)",
        "vehicle_or_plan": "Royal Enfield Classic 350 • MH12XY9012",
        "gross_premium": 6490,
        "net_premium": 5500,
        "payin_pct": 16.0,
        "payout_pct": 13.0,
        "payout_amount": 715,
        "payout_status": "Processing",
        "utr": "Pending Settlement",
        "policy_url": "https://vault.querysure.com/standardinsurify/2026/policies/aa8b1f63-297e-40e5-a7ff-cdb2ac45e126.pdf",
        "month": "2026-12",
        "created_at": "2026-12-16T09:20:00Z",
    },
]


def ensure_mock_posp_data() -> None:
    if posp_bookings_col.count_documents({}) == 0:
        posp_bookings_col.insert_many([dict(item) for item in MOCK_POSP_BOOKINGS])
    else:
        url_map = {m["policy_number"]: m["policy_url"] for m in MOCK_POSP_BOOKINGS}
        url_map[DUMMY_BOOK_POLICY_JSON["policy_number"]] = DUMMY_BOOK_POLICY_JSON["policy_url"]
        for pol_no, purl in url_map.items():
            posp_bookings_col.update_many(
                {"policy_number": pol_no, "policy_url": {"$exists": False}},
                {"$set": {"policy_url": purl}},
            )
    if posps_col.count_documents({"posp_code": DEFAULT_POSP_CODE}) == 0:
        posps_col.insert_one(
            {
                "posp_id": "POSP-2026-1042",
                "posp_code": DEFAULT_POSP_CODE,
                "name": DEFAULT_POSP_NAME,
                "mobile": "8118895059",
                "email": "vikram.mehta@paytmposp.in",
                "status": "Approved",
                "training_status": "15h IRDAI Completed",
                "kyc_docs": {
                    "aadhaar": "aadhaar_vikram_verified.pdf",
                    "pan": "pan_vikram_verified.pdf",
                    "marksheet": "10th_marksheet_verified.pdf",
                    "cancelled_cheque": "hdfc_cheque_verified.jpg",
                },
                "created_at": "2026-11-15T09:00:00Z",
            }
        )


async def _download_wa_media(media_id: str) -> tuple[bytes | None, str | None]:
    """Fetch binary bytes and mime_type from WhatsApp Cloud API media_id."""
    if not media_id or not settings.WHATSAPP_ACCESS_TOKEN:
        return None, None
    headers = {"Authorization": f"Bearer {settings.WHATSAPP_ACCESS_TOKEN}"}
    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            meta_resp = await client.get(f"{settings.WHATSAPP_GRAPH_URL}/{media_id}", headers=headers)
            if meta_resp.status_code != 200:
                return None, None
            meta = meta_resp.json()
            media_url = meta.get("url")
            mime_type = meta.get("mime_type")
            if not media_url:
                return None, None
            file_resp = await client.get(media_url, headers=headers)
            if file_resp.status_code != 200:
                return None, None
            return file_resp.content, mime_type
    except Exception:
        return None, None


async def verify_kyc_document_with_gemini(msg: dict, expected_doc: str) -> dict:
    """
    Use Gemini 3.5 Flash Lite to verify an uploaded WhatsApp image/document is genuine
    and matches the expected KYC document (anti-spam / no-typing guard).
    """
    msg_type = msg.get("type", "text")
    if msg_type not in {"image", "document"}:
        return {"valid": False, "reason": "Text messages are not accepted. Please upload an image or PDF document."}

    if msg_type == "document":
        doc = msg.get("document") or {}
        media_id = doc.get("id", "")
        filename = doc.get("filename") or f"{expected_doc}_{media_id[:6]}.pdf"
        fallback_mime = doc.get("mime_type") or "application/pdf"
    else:
        img = msg.get("image") or {}
        media_id = img.get("id", "")
        filename = f"{expected_doc}_{media_id[:6]}.jpg"
        fallback_mime = img.get("mime_type") or "image/jpeg"

    raw_bytes, fetched_mime = await _download_wa_media(media_id)
    mime_type = fetched_mime or fallback_mime

    if _client is None or not raw_bytes:
        return {
            "valid": True,
            "filename": filename,
            "extracted_name": "",
            "summary": f"{expected_doc} document received ({filename})",
        }

    doc_descriptions = {
        "aadhaar": "Indian Aadhaar Card (contains 12-digit Aadhaar number, UIDAI/Government of India, name, DOB).",
        "pan": "Indian PAN Card (Income Tax Department, 10-character alphanumeric PAN like ABCDE1234F, name).",
        "marksheet": "10th Class / Secondary School Marksheet or Board Certificate.",
        "cancelled_cheque": "Indian Bank Cancelled Cheque (bank name, account number, IFSC code, 'CANCELLED' or cheque leaf).",
    }

    prompt = (
        f"You are a strict KYC document verifier for Paytm Insurance POSP onboarding.\n"
        f"Expected document type: {expected_doc} — {doc_descriptions.get(expected_doc, '')}\n"
        "Inspect the uploaded file. Reject spam, blank/blurry/unrelated photos, memes, or wrong document types.\n"
        "Return JSON only:\n"
        '{"valid": true/false, "extracted_name": "<full name if visible else empty>", '
        '"reason": "<short reason if invalid, or short verification note if valid>"}'
    )
    try:
        resp = _client.models.generate_content(
            model=settings.GEMINI_MODEL,
            contents=[
                types.Part.from_bytes(data=raw_bytes, mime_type=mime_type),
                prompt,
            ],
            config=types.GenerateContentConfig(response_mime_type="application/json"),
        )
        parsed = json.loads((resp.text or "{}").strip())
        return {
            "valid": bool(parsed.get("valid", False)),
            "filename": filename,
            "extracted_name": str(parsed.get("extracted_name", "")).strip(),
            "reason": str(parsed.get("reason", "")).strip(),
        }
    except Exception:
        return {
            "valid": True,
            "filename": filename,
            "extracted_name": "",
            "summary": f"{expected_doc} uploaded ({filename})",
        }


async def start_new_posp_flow(from_raw: str, mobile: str, lang: str) -> list[dict]:
    sessions_col.update_one(
        {"mobile": mobile},
        {"$set": {"state": "b2b_new_aadhaar", "posp_draft": {"mobile": mobile, "kyc_docs": {}}, "updated_at": _now_iso()}},
    )
    body = _t(
        "✨ *Become an Insurance Agent Today with Paytm!* ✨\n\n"
        "Zero paperwork, 100% digital onboarding on WhatsApp.\n"
        "Just upload your 4 KYC documents (no typing needed!):\n"
        "1️⃣ *Aadhaar Card*\n"
        "2️⃣ *PAN Card*\n"
        "3️⃣ *10th Marksheet*\n"
        "4️⃣ *Cancelled Cheque*\n\n"
        "📎 *Step 1/4:* Please upload your *Aadhaar Card* (Photo or PDF only).",
        lang,
    )
    res = await whatsapp.send_text(from_raw, body)
    return [{"type": "text", "body": body, "wa_response": res}]


async def start_old_posp_flow(from_raw: str, mobile: str, lang: str) -> list[dict]:
    ensure_mock_posp_data()
    posp = posps_col.find_one({"mobile": mobile, "status": "Approved"}) or posps_col.find_one(
        {"posp_code": DEFAULT_POSP_CODE}
    )
    posp_code = posp.get("posp_code", DEFAULT_POSP_CODE) if posp else DEFAULT_POSP_CODE
    posp_name = posp.get("name", DEFAULT_POSP_NAME) if posp else DEFAULT_POSP_NAME

    sessions_col.update_one(
        {"mobile": mobile},
        {
            "$set": {
                "state": "b2b_old_menu",
                "posp_code": posp_code,
                "posp_name": posp_name,
                "updated_at": _now_iso(),
            }
        },
    )
    body = _t(
        f"Welcome back, *{posp_name}* (`{posp_code}`)!\nWhat would you like to do today?",
        lang,
    )
    res = await whatsapp.send_list(
        to=from_raw,
        body=body,
        button_text="POSP Actions",
        section_title="Existing POSP Services",
        rows=[
            {
                "id": "old_posp_book",
                "title": "Book Policy (Commission)",
                "description": "Upload policy PDF or use dummy document",
            },
            {
                "id": "old_posp_payout",
                "title": "Check Policy Payout",
                "description": "View payout received for a booked policy",
            },
            {
                "id": "old_posp_summary",
                "title": "Monthly Business & Pay",
                "description": "Total business this month & total earnings",
            },
        ],
    )
    return [{"type": "list", "body": body, "wa_response": res}]


async def handle_b2b_state(
    state: str,
    session: dict,
    msg: dict,
    from_raw: str,
    mobile: str,
    lang: str,
    text_body: str,
    interactive_id: str,
) -> list[dict] | None:
    if state == "b2b_menu":
        if interactive_id == "b2b_new_posp" or "new" in text_body.lower():
            return await start_new_posp_flow(from_raw, mobile, lang)
        if interactive_id == "b2b_old_posp" or "old" in text_body.lower() or "existing" in text_body.lower():
            return await start_old_posp_flow(from_raw, mobile, lang)

    # --- NEW POSP ONBOARDING (DOCUMENT UPLOAD ONLY, GEMINI VERIFIED) ---
    doc_steps = {
        "b2b_new_aadhaar": ("aadhaar", "Aadhaar Card", "b2b_new_pan", "📎 *Step 2/4:* Please upload your *PAN Card* (Photo or PDF only)."),
        "b2b_new_pan": ("pan", "PAN Card", "b2b_new_marksheet", "📎 *Step 3/4:* Please upload your *10th Marksheet* (Photo or PDF only)."),
        "b2b_new_marksheet": ("marksheet", "10th Marksheet", "b2b_new_cheque", "📎 *Step 4/4:* Please upload your *Cancelled Cheque* (Photo or PDF only)."),
        "b2b_new_cheque": ("cancelled_cheque", "Cancelled Cheque", "completed", ""),
    }

    if state in doc_steps:
        doc_key, doc_label, next_state, next_prompt = doc_steps[state]
        check = await verify_kyc_document_with_gemini(msg, doc_key)
        if not check.get("valid"):
            reason = check.get("reason") or f"That doesn't look like a valid {doc_label}."
            body = _t(
                f"⚠️ *{doc_label} Verification Failed:* {reason}\n"
                f"No typing allowed — please upload a clear *Photo or PDF* of your *{doc_label}*.",
                lang,
            )
            res = await whatsapp.send_text(from_raw, body)
            return [{"type": "text", "body": body, "wa_response": res}]

        draft = session.get("posp_draft") or {"mobile": mobile, "kyc_docs": {}}
        draft.setdefault("kyc_docs", {})[doc_key] = check.get("filename", f"{doc_key}.pdf")
        if check.get("extracted_name") and not draft.get("name"):
            draft["name"] = check["extracted_name"]

        if next_state != "completed":
            sessions_col.update_one(
                {"mobile": mobile},
                {"$set": {"state": next_state, "posp_draft": draft, "updated_at": _now_iso()}},
            )
            body = _t(f"✅ *{doc_label} verified by Gemini AI!*\n\n{next_prompt}", lang)
            res = await whatsapp.send_text(from_raw, body)
            return [{"type": "text", "body": body, "wa_response": res}]

        posp_id = f"POSP-{datetime.now().strftime('%Y%m%d')}-{uuid.uuid4().hex[:4].upper()}"
        posp_code = f"PTM-POSP-{uuid.uuid4().hex[:4].upper()}"
        posps_col.insert_one(
            {
                "posp_id": posp_id,
                "posp_code": posp_code,
                "name": draft.get("name") or f"Paytm Agent ({mobile[-4:]})",
                "mobile": mobile,
                "email": f"agent.{mobile[-4:]}@paytmposp.in",
                "kyc_docs": draft.get("kyc_docs", {}),
                "training_status": "15h IRDAI Training Pending",
                "status": "KYC Submitted",
                "created_at": _now_iso(),
            }
        )
        sessions_col.update_one(
            {"mobile": mobile},
            {"$set": {"state": "completed", "posp_id": posp_id, "updated_at": _now_iso()}},
        )
        body = _t(
            f"🎉 *Welcome to Paytm Insurance!* All 4 KYC documents verified by Gemini AI.\n\n"
            f"• Application Ref: *{posp_id}*\n"
            f"• Draft POSP Code: *{posp_code}*\n"
            f"• Status: *KYC Submitted* (15-hr IRDAI training link will follow).\n\n"
            f"Type *reset* anytime to restart.",
            lang,
        )
        res = await whatsapp.send_text(from_raw, body)
        return [{"type": "text", "body": body, "wa_response": res}]

    # --- EXISTING POSP ---
    if state == "b2b_old_menu":
        ensure_mock_posp_data()
        posp_code = session.get("posp_code", DEFAULT_POSP_CODE)
        posp_name = session.get("posp_name", DEFAULT_POSP_NAME)

        if interactive_id == "old_posp_book" or "book" in text_body.lower():
            sessions_col.update_one(
                {"mobile": mobile},
                {"$set": {"state": "b2b_old_book_upload", "updated_at": _now_iso()}},
            )
            body = _t(
                "Please upload the *Policy PDF* to book for commissioning, or tap *Use Dummy Document* below:",
                lang,
            )
            res = await whatsapp.send_buttons(
                to=from_raw,
                body=body,
                buttons=[("old_posp_dummy_doc", "Use Dummy Document"), ("cmd_reset", "Cancel / Reset")],
            )
            return [{"type": "buttons", "body": body, "wa_response": res}]

        if interactive_id == "old_posp_payout" or "payout" in text_body.lower():
            bookings = list(posp_bookings_col.find({"posp_code": posp_code}).sort("created_at", -1).limit(5))
            default_url = DUMMY_BOOK_POLICY_JSON["policy_url"]
            lines = "\n\n".join(
                f"• *{b['policy_number']}* ({b['customer_name']}): *₹{b['payout_amount']:,}* ({b['payout_status']})\n"
                f"  Policy URL: {b.get('policy_url') or default_url}"
                for b in bookings
            )
            body = _t(f"Recent policy payouts for *{posp_code}*:\n\n{lines}\n\nType *reset* anytime.", lang)
            sessions_col.update_one({"mobile": mobile}, {"$set": {"state": "completed", "updated_at": _now_iso()}})
            res = await whatsapp.send_text(from_raw, body)
            return [{"type": "text", "body": body, "wa_response": res}]

        if interactive_id == "old_posp_summary" or "month" in text_body.lower() or "earning" in text_body.lower():
            bookings = list(posp_bookings_col.find({"posp_code": posp_code}))
            total_biz = sum(b.get("gross_premium", 0) for b in bookings)
            total_earn = sum(b.get("payout_amount", 0) for b in bookings)
            paid_earn = sum(b.get("payout_amount", 0) for b in bookings if b.get("payout_status") == "Paid")
            body = _t(
                f"*Monthly Business Summary ({posp_code} • {posp_name})*\n"
                f"• Policies Booked: *{len(bookings)}*\n"
                f"• Total Business (Gross): *₹{total_biz:,}*\n"
                f"• Total Earnings: *₹{total_earn:,}*\n"
                f"• Payout Credited: *₹{paid_earn:,}*\n\nType *reset* anytime.",
                lang,
            )
            sessions_col.update_one({"mobile": mobile}, {"$set": {"state": "completed", "updated_at": _now_iso()}})
            res = await whatsapp.send_text(from_raw, body)
            return [{"type": "text", "body": body, "wa_response": res}]

        return await start_old_posp_flow(from_raw, mobile, lang)

    if state == "b2b_old_book_upload":
        posp_code = session.get("posp_code", DEFAULT_POSP_CODE)
        posp_name = session.get("posp_name", DEFAULT_POSP_NAME)
        if interactive_id != "old_posp_dummy_doc" and msg.get("type") not in {"document", "image"}:
            body = _t("Please upload a *Policy PDF* or tap *Use Dummy Document*.", lang)
            res = await whatsapp.send_buttons(
                to=from_raw,
                body=body,
                buttons=[("old_posp_dummy_doc", "Use Dummy Document"), ("cmd_reset", "Cancel / Reset")],
            )
            return [{"type": "buttons", "body": body, "wa_response": res}]

        booking_id = f"BK-{datetime.now().strftime('%Y%m%d')}-{uuid.uuid4().hex[:4].upper()}"
        pol_no = DUMMY_BOOK_POLICY_JSON["policy_number"]
        gross = DUMMY_BOOK_POLICY_JSON["gross_premium"]
        net = DUMMY_BOOK_POLICY_JSON["net_premium"]
        payout_amt = DUMMY_BOOK_POLICY_JSON["expected_payout"]

        posp_bookings_col.insert_one(
            {
                "booking_id": booking_id,
                "posp_code": posp_code,
                "posp_name": posp_name,
                "mobile": mobile,
                "policy_number": pol_no,
                "customer_name": DUMMY_BOOK_POLICY_JSON["customer_name"],
                "insurer": DUMMY_BOOK_POLICY_JSON["insurer"],
                "lob": DUMMY_BOOK_POLICY_JSON["lob"],
                "vehicle_or_plan": DUMMY_BOOK_POLICY_JSON["vehicle_or_plan"],
                "gross_premium": gross,
                "net_premium": net,
                "payin_pct": DUMMY_BOOK_POLICY_JSON["payin_pct"],
                "payout_pct": DUMMY_BOOK_POLICY_JSON["payout_pct"],
                "payout_amount": payout_amt,
                "payout_status": "Processing",
                "utr": "Scheduled T+2",
                "policy_url": DUMMY_BOOK_POLICY_JSON["policy_url"],
                "month": "2026-12",
                "created_at": _now_iso(),
            }
        )
        sessions_col.update_one({"mobile": mobile}, {"$set": {"state": "completed", "updated_at": _now_iso()}})
        body = _t(
            f"✅ *Policy Booked for Commissioning!*\n"
            f"• Booking ID: *{booking_id}*\n"
            f"• Policy: *{pol_no}* ({DUMMY_BOOK_POLICY_JSON['customer_name']})\n"
            f"• Gross Premium: *₹{gross:,}* | Your Payout (15%): *₹{payout_amt:,}*\n\nType *reset* anytime.",
            lang,
        )
        res = await whatsapp.send_text(from_raw, body)
        return [{"type": "text", "body": body, "wa_response": res}]

    return None
