import asyncio
from datetime import datetime, timezone
import json
import uuid
from bson import ObjectId
from google import genai
from google.genai import types
from app.config import settings
from app.db import policies_col, sessions_col, endorsements_col
from app.i18n import translate_crisp
from app import whatsapp

NCB_RECOVERY_AMOUNT = 2568
PAYMENT_GATEWAY_URL = "https://rzp.io/rzp/DpLKTFlc"

_client = genai.Client(api_key=settings.GEMINI_API_KEY) if settings.GEMINI_API_KEY else None


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _t(text: str, lang: str) -> str:
    return translate_crisp(text, lang)


def _new_endorsement_ref() -> str:
    return f"END-{datetime.now().strftime('%Y%m%d')}-{uuid.uuid4().hex[:5].upper()}"


async def _send_delayed_payment_verification(
    to: str,
    mobile: str,
    lang: str,
    delay_seconds: int = 5,
) -> None:
    await asyncio.sleep(delay_seconds)
    session = sessions_col.find_one({"mobile": mobile})
    if not session or session.get("state") != "endorsement_awaiting_payment":
        return
    confirm_body = _t("Once you complete the payment on Paytm, tap below to confirm:", lang)
    await whatsapp.send_buttons(
        to=to,
        body=confirm_body,
        buttons=[("end_payment_done", "I've Paid ₹2,568"), ("cmd_reset", "Cancel / Reset")],
    )


def _fallback_classify(raw_text: str, lob: str) -> str:
    t = (raw_text or "").lower()
    if lob.lower() == "health":
        if any(k in t for k in ("smok", "cigar", "tobacco", "nicotine", "beedi", "vape")):
            return "declare_smoking"
        return "unsupported"

    if any(k in t for k in ("ncb", "no claim", "bonus", "claim", "25%", "recovery")):
        return "ncb_recovery"
    if any(k in t for k in ("name", "transfer", "owner", "rc", "spelling")):
        return "name_correction"
    return "unsupported"


def classify_endorsement_intent(raw_text: str, lob: str) -> str:
    """Use Gemini AI to translate (if non-English) and classify a free-text endorsement request."""
    if not raw_text or not raw_text.strip():
        return "unsupported"

    lob_clean = "Health" if (lob or "").lower() == "health" else "Motor"
    allowed = (
        '["declare_smoking", "unsupported"]'
        if lob_clean == "Health"
        else '["name_correction", "ncb_recovery", "unsupported"]'
    )

    if _client is None:
        return _fallback_classify(raw_text, lob_clean)

    prompt = (
        "You are an insurance endorsement intent classifier for Paytm Insurance.\n"
        f"Policy Line of Business (LOB): {lob_clean}\n"
        f"User message (may be in English, Hindi, Hinglish, or any Indian language): {raw_text!r}\n\n"
        "Translate/understand the user's intent semantically (do NOT rely on exact keywords) and map it to "
        f"EXACTLY ONE category from {allowed}:\n"
    )
    if lob_clean == "Motor":
        prompt += (
            '- "name_correction": Changing/correcting the policyholder or vehicle owner name, name transfer, RC name change, spelling fix.\n'
            '- "ncb_recovery": Incorrect NCB (No Claim Bonus) percentage, user took a claim earlier so NCB needs recovery/adjustment.\n'
            '- "unsupported": Anything else not matching the above two Motor scenarios.\n'
        )
    else:
        prompt += (
            '- "declare_smoking": Declaring or updating smoking / tobacco / cigarette habit on a health policy.\n'
            '- "unsupported": Anything else not matching the above Health scenario.\n'
        )
    prompt += '\nReturn JSON only: {"category": "<one_of_allowed>"}'

    try:
        resp = _client.models.generate_content(
            model=settings.GEMINI_MODEL,
            contents=prompt,
            config=types.GenerateContentConfig(response_mime_type="application/json"),
        )
        data = json.loads((resp.text or "{}").strip())
        cat = str(data.get("category", "")).strip()
        valid = {"declare_smoking", "unsupported"} if lob_clean == "Health" else {"name_correction", "ncb_recovery", "unsupported"}
        if cat in valid:
            return cat
    except Exception:
        pass

    return _fallback_classify(raw_text, lob_clean)


async def start_endorsement_flow(from_raw: str, mobile: str, lang: str) -> list[dict]:
    active_policies = list(policies_col.find({"ClientMobile": mobile, "Status": "Active"}).limit(10))
    if not active_policies:
        body = _t(f"No active policies found for {mobile}. Type *reset* to restart.", lang)
        res = await whatsapp.send_text(from_raw, body)
        return [{"type": "text", "body": body, "wa_response": res}]

    rows = []
    for p in active_policies:
        pol_no = p.get("PolicyNumber", "N/A")
        insurer = p.get("InsurerShortName") or p.get("InsurerName", "")
        lob = p.get("SelectedPolicyLineOfBusiness", "Policy")
        name = p.get("SelectedPolicyName", "")
        dyn = p.get("DynamicFields") or {}
        veh_no = dyn.get("vehicle_no", "")
        make_model = dyn.get("make_model", "")

        if lob.lower() == "motor" and (veh_no or make_model):
            title = f"{veh_no or lob} • {pol_no}"[:24]
            desc = f"{make_model} | {insurer}"[:72]
        else:
            title = f"{lob}: {pol_no}"[:24]
            desc = f"{insurer} - {name}"[:72]

        rows.append({"id": f"end_pol_{str(p['_id'])}", "title": title, "description": desc})

    sessions_col.update_one(
        {"mobile": mobile},
        {"$set": {"state": "endorsement_awaiting_policy", "updated_at": _now_iso()}},
    )
    body = _t(
        f"You have *{len(active_policies)}* active policies with Paytm. Which policy would you like to issue an endorsement against?",
        lang,
    )
    res = await whatsapp.send_list(
        to=from_raw,
        body=body,
        button_text="Select Policy",
        section_title="Active Policies",
        rows=rows,
    )
    return [{"type": "list", "body": body, "wa_response": res}]


def _get_policy(pol_id: str) -> dict | None:
    if pol_id and ObjectId.is_valid(pol_id):
        return policies_col.find_one({"_id": ObjectId(pol_id)})
    return None


async def handle_endorsement_state(
    state: str,
    session: dict,
    from_raw: str,
    mobile: str,
    lang: str,
    text_body: str,
    interactive_id: str,
) -> list[dict] | None:
    if state == "endorsement_awaiting_policy":
        if interactive_id.startswith("end_pol_"):
            pol_id = interactive_id.replace("end_pol_", "")
            pol = _get_policy(pol_id)
            if not pol:
                body = _t("Could not find that policy. Please select one from the list or type *reset*.", lang)
                res = await whatsapp.send_text(from_raw, body)
                return [{"type": "text", "body": body, "wa_response": res}]

            lob = pol.get("SelectedPolicyLineOfBusiness", "Motor")
            pol_no = pol.get("PolicyNumber", "")
            sessions_col.update_one(
                {"mobile": mobile},
                {
                    "$set": {
                        "state": "endorsement_awaiting_intent",
                        "selected_policy_id": pol_id,
                        "selected_lob": lob,
                        "updated_at": _now_iso(),
                    }
                },
            )
            body = _t(
                f"Selected *{lob}* Policy *{pol_no}*.\n\n"
                "What endorsement or change would you like to make? Just type it in your own words.",
                lang,
            )
            res = await whatsapp.send_text(from_raw, body)
            return [{"type": "text", "body": body, "wa_response": res}]

        return await start_endorsement_flow(from_raw, mobile, lang)

    if state == "endorsement_awaiting_intent":
        pol_id = session.get("selected_policy_id", "")
        pol = _get_policy(pol_id)
        lob = session.get("selected_lob") or (pol.get("SelectedPolicyLineOfBusiness", "Motor") if pol else "Motor")

        if interactive_id.startswith("end_cat_"):
            category = interactive_id.replace("end_cat_", "")
        else:
            category = classify_endorsement_intent(text_body, lob)

        if category == "name_correction":
            sessions_col.update_one(
                {"mobile": mobile},
                {
                    "$set": {
                        "state": "endorsement_awaiting_name",
                        "endorsement_category": "name_correction",
                        "raw_request": text_body,
                        "updated_at": _now_iso(),
                    }
                },
            )
            body = _t(
                "Got it — I've categorized this under *Name Correction*.\n"
                "Please enter the *updated name* for this policy.",
                lang,
            )
            res = await whatsapp.send_text(from_raw, body)
            return [{"type": "text", "body": body, "wa_response": res}]

        if category == "ncb_recovery":
            end_ref = _new_endorsement_ref()
            endorsements_col.insert_one(
                {
                    "endorsement_id": end_ref,
                    "policy_id": pol_id,
                    "policy_number": pol.get("PolicyNumber", "") if pol else "",
                    "insurer_name": (pol.get("InsurerShortName") or pol.get("InsurerName", "")) if pol else "",
                    "lob": lob,
                    "client_mobile": mobile,
                    "client_name": pol.get("ClientName", "") if pol else "",
                    "raw_request": text_body,
                    "category": "ncb_recovery",
                    "details": {
                        "ncb_recovery_amount": NCB_RECOVERY_AMOUNT,
                        "payment_gateway_url": PAYMENT_GATEWAY_URL,
                        "payment_status": "Pending",
                    },
                    "status": "Awaiting Payment",
                    "created_at": _now_iso(),
                }
            )
            sessions_col.update_one(
                {"mobile": mobile},
                {
                    "$set": {
                        "state": "endorsement_awaiting_payment",
                        "endorsement_category": "ncb_recovery",
                        "endorsement_id": end_ref,
                        "raw_request": text_body,
                        "updated_at": _now_iso(),
                    }
                },
            )
            pay_body = _t(
                f"Got it — I've categorized this under *NCB Recovery*.\n\n"
                f"Since you took a claim, there has to be an *NCB Recovery*. "
                f"Your premium will increase by *₹{NCB_RECOVERY_AMOUNT:,}*, which you need to pay to process this endorsement.\n\n"
                f"Endorsement Ref: *{end_ref}*",
                lang,
            )
            res1 = await whatsapp.send_cta_url(
                to=from_raw,
                body=pay_body,
                display_text="Pay Now",
                url=PAYMENT_GATEWAY_URL,
            )
            asyncio.create_task(_send_delayed_payment_verification(from_raw, mobile, lang, delay_seconds=5))
            return [
                {"type": "cta_url", "body": pay_body, "url": PAYMENT_GATEWAY_URL, "wa_response": res1},
            ]

        if category == "declare_smoking":
            sessions_col.update_one(
                {"mobile": mobile},
                {
                    "$set": {
                        "state": "endorsement_awaiting_smoking_qty",
                        "endorsement_category": "declare_smoking",
                        "raw_request": text_body,
                        "updated_at": _now_iso(),
                    }
                },
            )
            body = _t(
                "Got it — I've categorized this under *Declare Smoking*.\n"
                "How much do you smoke? (e.g., 3 cigarettes a day)",
                lang,
            )
            res = await whatsapp.send_text(from_raw, body)
            return [{"type": "text", "body": body, "wa_response": res}]

        # Unsupported for selected LOB -> show dropdown list of available scenarios
        if lob.lower() == "health":
            rows = [
                {
                    "id": "end_cat_declare_smoking",
                    "title": "Declare Smoking",
                    "description": "Declare smoking habit and duration",
                }
            ]
            body = _t("I couldn't match that. Please choose an available endorsement for your Health policy:", lang)
        else:
            rows = [
                {
                    "id": "end_cat_name_correction",
                    "title": "Name Correction",
                    "description": "Update or transfer policyholder / RC name",
                },
                {
                    "id": "end_cat_ncb_recovery",
                    "title": "NCB Recovery",
                    "description": "Pay NCB recovery difference after a claim",
                },
            ]
            body = _t("I couldn't match that. Please choose an available endorsement for your Motor policy:", lang)

        res = await whatsapp.send_list(
            to=from_raw,
            body=body,
            button_text="Select Endorsement",
            section_title="Endorsement Options",
            rows=rows,
        )
        return [{"type": "list", "body": body, "wa_response": res}]

    if state == "endorsement_awaiting_name":
        updated_name = text_body.strip()
        if not updated_name:
            body = _t("Please enter a valid updated name (or type *reset*).", lang)
            res = await whatsapp.send_text(from_raw, body)
            return [{"type": "text", "body": body, "wa_response": res}]

        pol_id = session.get("selected_policy_id", "")
        pol = _get_policy(pol_id)
        insurer = (pol.get("InsurerShortName") or pol.get("InsurerName") or "the insurer") if pol else "the insurer"
        end_ref = _new_endorsement_ref()

        endorsements_col.insert_one(
            {
                "endorsement_id": end_ref,
                "policy_id": pol_id,
                "policy_number": pol.get("PolicyNumber", "") if pol else "",
                "insurer_name": insurer,
                "lob": session.get("selected_lob", "Motor"),
                "client_mobile": mobile,
                "client_name": pol.get("ClientName", "") if pol else "",
                "raw_request": session.get("raw_request", ""),
                "category": "name_correction",
                "details": {"updated_name": updated_name},
                "status": "Initiated",
                "created_at": _now_iso(),
            }
        )
        sessions_col.update_one(
            {"mobile": mobile},
            {"$set": {"state": "completed", "last_endorsement_ref": end_ref, "updated_at": _now_iso()}},
        )
        body = _t(
            f"Your *Name Correction* request to *{updated_name}* has been processed and initialised with *{insurer}*!\n"
            f"Endorsement Ref: *{end_ref}*\n\nType *reset* anytime to start over.",
            lang,
        )
        res = await whatsapp.send_text(from_raw, body)
        return [{"type": "text", "body": body, "wa_response": res}]

    if state == "endorsement_awaiting_payment":
        end_ref = session.get("endorsement_id", "")
        pol = _get_policy(session.get("selected_policy_id", ""))
        insurer = (pol.get("InsurerShortName") or pol.get("InsurerName") or "the insurer") if pol else "the insurer"

        if interactive_id == "end_payment_done" or text_body.lower() in {"paid", "done", "completed", "pay", "payment done"}:
            if end_ref:
                endorsements_col.update_one(
                    {"endorsement_id": end_ref},
                    {"$set": {"details.payment_status": "Paid", "status": "Initiated", "paid_at": _now_iso()}},
                )
            sessions_col.update_one(
                {"mobile": mobile},
                {"$set": {"state": "completed", "last_endorsement_ref": end_ref, "updated_at": _now_iso()}},
            )
            body = _t(
                f"Payment of *₹{NCB_RECOVERY_AMOUNT:,}* received! Your *NCB Recovery* endorsement has been processed and "
                f"initialised on the company end with *{insurer}*.\nEndorsement Ref: *{end_ref}*\n\nType *reset* anytime to start over.",
                lang,
            )
            res = await whatsapp.send_text(from_raw, body)
            return [{"type": "text", "body": body, "wa_response": res}]

        pay_body = _t(
            f"Please complete the *₹{NCB_RECOVERY_AMOUNT:,}* NCB Recovery payment using the link below ({end_ref}):",
            lang,
        )
        res1 = await whatsapp.send_cta_url(
            to=from_raw,
            body=pay_body,
            display_text="Pay Now",
            url=PAYMENT_GATEWAY_URL,
        )
        asyncio.create_task(_send_delayed_payment_verification(from_raw, mobile, lang, delay_seconds=5))
        return [
            {"type": "cta_url", "body": pay_body, "url": PAYMENT_GATEWAY_URL, "wa_response": res1},
        ]

    if state == "endorsement_awaiting_smoking_qty":
        qty = text_body.strip()
        if not qty:
            body = _t("Please tell us how much you smoke (e.g., 3 cigarettes a day).", lang)
            res = await whatsapp.send_text(from_raw, body)
            return [{"type": "text", "body": body, "wa_response": res}]

        sessions_col.update_one(
            {"mobile": mobile},
            {
                "$set": {
                    "state": "endorsement_awaiting_smoking_duration",
                    "smoking_frequency": qty,
                    "updated_at": _now_iso(),
                }
            },
        )
        body = _t("And what is the *duration of smoking*? (e.g., 2 years, 6 months)", lang)
        res = await whatsapp.send_text(from_raw, body)
        return [{"type": "text", "body": body, "wa_response": res}]

    if state == "endorsement_awaiting_smoking_duration":
        duration = text_body.strip()
        if not duration:
            body = _t("Please enter the duration of smoking (e.g., 2 years).", lang)
            res = await whatsapp.send_text(from_raw, body)
            return [{"type": "text", "body": body, "wa_response": res}]

        pol_id = session.get("selected_policy_id", "")
        pol = _get_policy(pol_id)
        insurer = (pol.get("InsurerShortName") or pol.get("InsurerName") or "the insurer") if pol else "the insurer"
        end_ref = _new_endorsement_ref()

        endorsements_col.insert_one(
            {
                "endorsement_id": end_ref,
                "policy_id": pol_id,
                "policy_number": pol.get("PolicyNumber", "") if pol else "",
                "insurer_name": insurer,
                "lob": session.get("selected_lob", "Health"),
                "client_mobile": mobile,
                "client_name": pol.get("ClientName", "") if pol else "",
                "raw_request": session.get("raw_request", ""),
                "category": "declare_smoking",
                "details": {
                    "smoking_frequency": session.get("smoking_frequency", ""),
                    "smoking_duration": duration,
                },
                "status": "Initiated",
                "created_at": _now_iso(),
            }
        )
        sessions_col.update_one(
            {"mobile": mobile},
            {"$set": {"state": "completed", "last_endorsement_ref": end_ref, "updated_at": _now_iso()}},
        )
        body = _t(
            f"Thank you for the declaration. We have processed this and *initialised this on the company end* with *{insurer}*!\n"
            f"Endorsement Ref: *{end_ref}*\n\nType *reset* anytime to start over.",
            lang,
        )
        res = await whatsapp.send_text(from_raw, body)
        return [{"type": "text", "body": body, "wa_response": res}]

    return None
