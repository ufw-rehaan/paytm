from datetime import datetime, timezone
import uuid
from bson import ObjectId
from app.db import policies_col, sessions_col, claims_col, normalize_mobile
from app.b2b_posp import handle_b2b_state
from app.endorsements import start_endorsement_flow, handle_endorsement_state
from app.garages import find_nearest_garages, find_nearest_hospitals
from app.i18n import INDIAN_LANGUAGES, LANG_MAP, translate_crisp
from app import whatsapp


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _t(text: str, lang: str) -> str:
    return translate_crisp(text, lang)


async def send_language_selector(to: str, is_reset: bool = False) -> list[dict]:
    prefix = "Session reset.\n\n" if is_reset else ""
    body = f"{prefix}Welcome to Paytm Insurance!\nPlease choose your preferred language:"
    res = await whatsapp.send_list(
        to=to,
        body=body,
        button_text="Select Language",
        section_title="Indian Languages",
        rows=INDIAN_LANGUAGES,
    )
    return [{"type": "list", "body": body, "wa_response": res}]


async def send_flow_selector(to: str, lang: str = "English") -> list[dict]:
    body = _t("Hey! Which flow are you looking for?", lang)
    res = await whatsapp.send_list(
        to=to,
        body=body,
        button_text="Select Flow",
        section_title="Paytm Insurance",
        rows=[
            {
                "id": "flow_b2b",
                "title": "B2B (POSP Partner)",
                "description": _t("New POSP onboarding or Old POSP policy upload", lang),
            },
            {
                "id": "flow_b2c",
                "title": "B2C (Customer Service)",
                "description": _t("Initiate a claim or request an endorsement", lang),
            },
        ],
    )
    return [{"type": "list", "body": body, "wa_response": res}]


async def handle_incoming_message(msg: dict) -> list[dict]:
    from_raw = msg.get("from", "")
    mobile = normalize_mobile(from_raw)
    msg_type = msg.get("type", "text")

    text_body = ""
    interactive_id = ""
    location_data = None

    if msg_type == "text":
        text_body = (msg.get("text") or {}).get("body", "").strip()
    elif msg_type == "interactive":
        inter = msg.get("interactive") or {}
        if inter.get("type") == "button_reply":
            interactive_id = (inter.get("button_reply") or {}).get("id", "")
        elif inter.get("type") == "list_reply":
            interactive_id = (inter.get("list_reply") or {}).get("id", "")
    elif msg_type == "location":
        location_data = msg.get("location") or {}

    # 1. Master reset command across ALL flows
    if text_body.lower() == "reset" or interactive_id == "cmd_reset":
        sessions_col.delete_one({"mobile": mobile})
        sessions_col.insert_one(
            {"mobile": mobile, "state": "awaiting_language", "language": "English", "updated_at": _now_iso()}
        )
        return await send_language_selector(from_raw, is_reset=True)

    session = sessions_col.find_one({"mobile": mobile})
    if not session:
        sessions_col.insert_one(
            {"mobile": mobile, "state": "awaiting_language", "language": "English", "updated_at": _now_iso()}
        )
        return await send_language_selector(from_raw)

    state = session.get("state", "awaiting_language")
    lang = session.get("language", "English")

    # 2. Language Selector (before B2B | B2C)
    if state == "awaiting_language":
        if interactive_id in LANG_MAP:
            chosen_lang = LANG_MAP[interactive_id]
            sessions_col.update_one(
                {"mobile": mobile},
                {"$set": {"language": chosen_lang, "state": "awaiting_flow", "updated_at": _now_iso()}},
            )
            return await send_flow_selector(from_raw, chosen_lang)
        return await send_language_selector(from_raw)

    # 3. Flow Selector: B2B | B2C
    if state == "awaiting_flow":
        if interactive_id == "flow_b2c" or text_body.lower() in {"b2c", "2"}:
            sessions_col.update_one(
                {"mobile": mobile},
                {"$set": {"state": "b2c_menu", "flow": "B2C", "updated_at": _now_iso()}},
            )
            body = _t("B2C Customer Service selected. How can we help?", lang)
            res = await whatsapp.send_buttons(
                to=from_raw,
                body=body,
                buttons=[
                    ("b2c_claims", "Claims"),
                    ("b2c_endorsements", "Endorsements"),
                    ("cmd_reset", "Reset"),
                ],
            )
            return [{"type": "buttons", "body": body, "wa_response": res}]

        if interactive_id == "flow_b2b" or text_body.lower() in {"b2b", "1"}:
            sessions_col.update_one(
                {"mobile": mobile},
                {"$set": {"state": "b2b_menu", "flow": "B2B", "updated_at": _now_iso()}},
            )
            body = _t("B2B POSP Partner selected. Choose your profile:", lang)
            res = await whatsapp.send_buttons(
                to=from_raw,
                body=body,
                buttons=[
                    ("b2b_new_posp", "New POSP"),
                    ("b2b_old_posp", "Old POSP"),
                    ("cmd_reset", "Reset"),
                ],
            )
            return [{"type": "buttons", "body": body, "wa_response": res}]

        return await send_flow_selector(from_raw, lang)

    # 4. B2C Menu -> Claims | Endorsements
    if state == "b2c_menu":
        if interactive_id == "b2c_claims" or "claim" in text_body.lower():
            active_policies = list(
                policies_col.find({"ClientMobile": mobile, "Status": "Active"}).limit(10)
            )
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

                rows.append({"id": f"claim_pol_{str(p['_id'])}", "title": title, "description": desc})

            sessions_col.update_one(
                {"mobile": mobile},
                {"$set": {"state": "b2c_claim_select_policy", "updated_at": _now_iso()}},
            )
            body = _t(
                f"You have *{len(active_policies)}* active policies with Paytm. Which policy is this claim for?",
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

        if interactive_id == "b2c_endorsements" or "endorsement" in text_body.lower():
            return await start_endorsement_flow(from_raw, mobile, lang)

    if state.startswith("b2b_"):
        handled = await handle_b2b_state(
            state=state,
            session=session,
            msg=msg,
            from_raw=from_raw,
            mobile=mobile,
            lang=lang,
            text_body=text_body,
            interactive_id=interactive_id,
        )
        if handled is not None:
            return handled

    if state.startswith("endorsement_"):
        handled = await handle_endorsement_state(
            state=state,
            session=session,
            from_raw=from_raw,
            mobile=mobile,
            lang=lang,
            text_body=text_body,
            interactive_id=interactive_id,
        )
        if handled is not None:
            return handled

    # 5. B2C Claim -> Policy Selected (branch Motor vs Health)
    if state == "b2c_claim_select_policy" and interactive_id.startswith("claim_pol_"):
        pol_id = interactive_id.replace("claim_pol_", "")
        pol = policies_col.find_one({"_id": ObjectId(pol_id)}) if ObjectId.is_valid(pol_id) else None
        lob = (pol.get("SelectedPolicyLineOfBusiness", "") if pol else "").lower()

        if lob == "health":
            client_name = (pol.get("ClientName") or "Primary").title() if pol else "Primary"
            surname = client_name.split()[-1] if client_name else "Sharma"
            members = [
                {"id": "mem_father", "title": f"Rajesh {surname}", "description": "Father • Age 56"},
                {"id": "mem_mother", "title": f"Sunita {surname}", "description": "Mother • Age 52"},
                {"id": "mem_son", "title": f"Aarav {surname}", "description": "Son • Age 24"},
            ]
            sessions_col.update_one(
                {"mobile": mobile},
                {
                    "$set": {
                        "state": "b2c_health_select_member",
                        "selected_policy_id": pol_id,
                        "members_cache": members,
                        "updated_at": _now_iso(),
                    }
                },
            )
            body = _t("You have *3 members* in your health policy. Who is this claim for?", lang)
            res = await whatsapp.send_list(
                to=from_raw,
                body=body,
                button_text="Select Member",
                section_title="Insured Members",
                rows=members,
            )
            return [{"type": "list", "body": body, "wa_response": res}]

        # Motor flow
        sessions_col.update_one(
            {"mobile": mobile},
            {
                "$set": {
                    "state": "b2c_claim_awaiting_location",
                    "selected_policy_id": pol_id,
                    "updated_at": _now_iso(),
                }
            },
        )
        body = _t("Where did the damage happen? Tap *Send Location* for nearest cashless garages.", lang)
        res = await whatsapp.send_location_request(from_raw, body)
        return [{"type": "location_request", "body": body, "wa_response": res}]

    # 6A. Health Claim -> Member Selected -> Request Location
    if state == "b2c_health_select_member" and interactive_id.startswith("mem_"):
        members_cache = session.get("members_cache") or []
        chosen = next((m for m in members_cache if m["id"] == interactive_id), None)
        member_label = f"{chosen['title']} ({chosen['description'].split('•')[0].strip()})" if chosen else "Selected Member"

        sessions_col.update_one(
            {"mobile": mobile},
            {
                "$set": {
                    "state": "b2c_health_awaiting_location",
                    "selected_member": member_label,
                    "updated_at": _now_iso(),
                }
            },
        )
        body = _t(f"Claim for *{member_label}*. Tap *Send Location* to find nearest cashless hospitals.", lang)
        res = await whatsapp.send_location_request(from_raw, body)
        return [{"type": "location_request", "body": body, "wa_response": res}]

    # 6B. Health Claim -> Location Received -> Nearest Cashless Hospitals + TPA Call Message
    if state == "b2c_health_awaiting_location":
        if location_data and "latitude" in location_data and "longitude" in location_data:
            lat = float(location_data["latitude"])
            lng = float(location_data["longitude"])
            hospitals = find_nearest_hospitals(lat, lng, limit=3)

            pol_id = session.get("selected_policy_id", "")
            pol = policies_col.find_one({"_id": ObjectId(pol_id)}) if ObjectId.is_valid(pol_id) else None
            member_label = session.get("selected_member", "the insured member")

            claim_ref = f"CLM-{datetime.now().strftime('%Y%m%d')}-{uuid.uuid4().hex[:5].upper()}"
            claims_col.insert_one(
                {
                    "claim_id": claim_ref,
                    "lob": "Health",
                    "mobile": mobile,
                    "policy_id": pol_id,
                    "policy_number": pol.get("PolicyNumber") if pol else "",
                    "insurer_name": pol.get("InsurerName") if pol else "",
                    "client_name": pol.get("ClientName") if pol else "",
                    "member": member_label,
                    "incident_location": {"latitude": lat, "longitude": lng},
                    "nearest_hospitals": hospitals,
                    "status": "Initiated",
                    "created_at": _now_iso(),
                }
            )

            hosp_lines = "\n\n".join(
                f"*{idx + 1}. {h['name']}* ({h['distance_km']} km)\n"
                f"{h['address']}\n"
                f"Google Maps: {h['maps_url']}"
                for idx, h in enumerate(hospitals)
            )
            pol_no = pol.get("PolicyNumber", "your policy") if pol else "your policy"
            insurer = (pol.get("InsurerShortName") or pol.get("InsurerName") or "the insurer") if pol else "the insurer"

            body = _t(
                f"Nearest cashless hospitals:\n\n{hosp_lines}\n\n"
                f"*Your health claim has been initiated* for *{member_label}* ({insurer}, Policy *{pol_no}*).\n"
                f"Claim Ref: *{claim_ref}*\n\n"
                f"We'll have an executive call you shortly to guide you through the hospital TPA process.",
                lang,
            )
            sessions_col.update_one(
                {"mobile": mobile},
                {"$set": {"state": "b2c_claim_offer_policy", "last_claim_ref": claim_ref, "updated_at": _now_iso()}},
            )
            res1 = await whatsapp.send_text(from_raw, body)
            offer_body = _t("Would you like your health policy copy for the hospital TPA desk?", lang)
            res2 = await whatsapp.send_buttons(
                to=from_raw,
                body=offer_body,
                buttons=[("send_policy_copy", "Yes, Send Policy"), ("cmd_reset", "No Thanks / Reset")],
            )
            return [{"type": "text", "body": body, "wa_response": res1}, {"type": "buttons", "body": offer_body, "wa_response": res2}]

        body = _t("Please share your location using *Send Location* (or type *reset*).", lang)
        res = await whatsapp.send_location_request(from_raw, body)
        return [{"type": "location_request", "body": body, "wa_response": res}]

    # 7. Motor Claim -> Location Received -> Nearest Garages + Google Maps + Claim Initiated
    if state == "b2c_claim_awaiting_location":
        if location_data and "latitude" in location_data and "longitude" in location_data:
            lat = float(location_data["latitude"])
            lng = float(location_data["longitude"])
            garages = find_nearest_garages(lat, lng, limit=3)

            pol_id = session.get("selected_policy_id", "")
            pol = policies_col.find_one({"_id": ObjectId(pol_id)}) if ObjectId.is_valid(pol_id) else None

            claim_ref = f"CLM-{datetime.now().strftime('%Y%m%d')}-{uuid.uuid4().hex[:5].upper()}"
            claims_col.insert_one(
                {
                    "claim_id": claim_ref,
                    "lob": "Motor",
                    "mobile": mobile,
                    "policy_id": pol_id,
                    "policy_number": pol.get("PolicyNumber") if pol else "",
                    "insurer_name": pol.get("InsurerName") if pol else "",
                    "client_name": pol.get("ClientName") if pol else "",
                    "incident_location": {"latitude": lat, "longitude": lng},
                    "nearest_garages": garages,
                    "status": "Initiated",
                    "created_at": _now_iso(),
                }
            )

            garage_lines = "\n\n".join(
                f"*{idx + 1}. {g['name']}* ({g['distance_km']} km)\n"
                f"{g['address']}\n"
                f"Google Maps: {g['maps_url']}"
                for idx, g in enumerate(garages)
            )
            pol_no = pol.get("PolicyNumber", "your policy") if pol else "your policy"
            insurer = (pol.get("InsurerShortName") or pol.get("InsurerName") or "the insurer") if pol else "the insurer"
            body = _t(
                f"Nearest cashless garages:\n\n{garage_lines}\n\n"
                f"*Your claim has been initiated and we have informed {insurer} about this — don't worry! Paytm has your back!*\n"
                f"Claim Ref: *{claim_ref}* | Policy: *{pol_no}*",
                lang,
            )
            sessions_col.update_one(
                {"mobile": mobile},
                {"$set": {"state": "b2c_claim_offer_policy", "last_claim_ref": claim_ref, "updated_at": _now_iso()}},
            )
            res1 = await whatsapp.send_text(from_raw, body)
            offer_body = _t("Would you like your insurance policy copy for the garage?", lang)
            res2 = await whatsapp.send_buttons(
                to=from_raw,
                body=offer_body,
                buttons=[("send_policy_copy", "Yes, Send Policy"), ("cmd_reset", "No Thanks / Reset")],
            )
            return [{"type": "text", "body": body, "wa_response": res1}, {"type": "buttons", "body": offer_body, "wa_response": res2}]

        body = _t("Please share your location using *Send Location* (or type *reset*).", lang)
        res = await whatsapp.send_location_request(from_raw, body)
        return [{"type": "location_request", "body": body, "wa_response": res}]

    # 8. Supportive Policy Copy Offer
    if state == "b2c_claim_offer_policy":
        if interactive_id == "send_policy_copy" or text_body.lower() in {"yes", "y", "policy"}:
            pol_id = session.get("selected_policy_id", "")
            pol = policies_col.find_one({"_id": ObjectId(pol_id)}) if ObjectId.is_valid(pol_id) else None
            docs = (pol.get("DocumentURLs") or []) if pol else []
            doc_url = docs[0].get("url") if docs else ""
            pol_no = pol.get("PolicyNumber", "Policy") if pol else "Policy"

            responses = []
            if doc_url:
                res_doc = await whatsapp.send_document(
                    to=from_raw,
                    link=doc_url,
                    filename=f"{pol_no.strip('#')}.pdf",
                    caption=_t(f"Here is your insurance policy copy ({pol_no}).", lang),
                )
                responses.append({"type": "document", "url": doc_url, "wa_response": res_doc})

            done_body = _t("Sent! Type *reset* anytime if you need anything else.", lang)
            res_done = await whatsapp.send_text(from_raw, done_body)
            responses.append({"type": "text", "body": done_body, "wa_response": res_done})
            sessions_col.update_one({"mobile": mobile}, {"$set": {"state": "completed", "updated_at": _now_iso()}})
            return responses

    return await send_language_selector(from_raw)
