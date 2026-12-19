from datetime import datetime, timezone
import uuid
from bson import ObjectId
from fastapi import FastAPI, Query, Request, Response, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import PlainTextResponse
from pydantic import BaseModel
from app.config import settings
from app.db import policies_col, claims_col, endorsements_col, posps_col, posp_bookings_col, normalize_mobile
from app.b2b_posp import DEFAULT_POSP_CODE, DEFAULT_POSP_NAME, ensure_mock_posp_data
from app.endorsements import (
    NCB_RECOVERY_AMOUNT,
    PAYMENT_GATEWAY_URL,
    classify_endorsement_intent,
)
from app.garages import find_nearest_garages, find_nearest_hospitals
from app.router import handle_incoming_message

app = FastAPI(title="QuerySure x Paytm WhatsApp Service Agent")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health():
    return {"status": "ok", "service": "paytm-whatsapp-agent"}


@app.get("/webhook/whatsapp")
def verify_whatsapp_webhook(
    hub_mode: str = Query(None, alias="hub.mode"),
    hub_verify_token: str = Query(None, alias="hub.verify_token"),
    hub_challenge: str = Query(None, alias="hub.challenge"),
):
    if hub_mode == "subscribe" and hub_verify_token == settings.WHATSAPP_VERIFY_TOKEN:
        return PlainTextResponse(content=hub_challenge or "", status_code=200)
    raise HTTPException(status_code=403, detail="Invalid verify token")


@app.post("/webhook/whatsapp")
async def receive_whatsapp_webhook(request: Request):
    payload = await request.json()
    for entry in payload.get("entry", []):
        for change in entry.get("changes", []):
            value = change.get("value", {})
            for msg in value.get("messages", []):
                await handle_incoming_message(msg)
    return Response(content="EVENT_RECEIVED", status_code=200)


def _clean_bson(val):
    if isinstance(val, ObjectId):
        return str(val)
    if isinstance(val, datetime):
        return val.isoformat()
    if isinstance(val, dict):
        return {k: _clean_bson(v) for k, v in val.items()}
    if isinstance(val, list):
        return [_clean_bson(v) for v in val]
    return val


def _serialize_doc(doc: dict) -> dict:
    return _clean_bson(doc)


@app.get("/api/policies")
def list_policies(mobile: str = Query("8118895059")):
    norm = normalize_mobile(mobile)
    docs = list(policies_col.find({"ClientMobile": norm, "Status": "Active"}).limit(20))
    return {"mobile": norm, "count": len(docs), "policies": [_serialize_doc(d) for d in docs]}


@app.get("/api/locations/nearby")
def get_nearby_locations(lat: float, lng: float, lob: str = Query("Motor")):
    if lob.lower() == "health":
        return {"lob": "Health", "items": find_nearest_hospitals(lat, lng, limit=3)}
    return {"lob": "Motor", "items": find_nearest_garages(lat, lng, limit=3)}


class CreateClaimRequest(BaseModel):
    mobile: str
    policy_id: str
    latitude: float
    longitude: float
    member: str | None = None
    language: str = "English"


@app.post("/api/claims")
def create_claim(req: CreateClaimRequest):
    norm = normalize_mobile(req.mobile)
    pol = policies_col.find_one({"_id": ObjectId(req.policy_id)}) if ObjectId.is_valid(req.policy_id) else None
    if not pol:
        raise HTTPException(status_code=404, detail="Policy not found")

    lob = pol.get("SelectedPolicyLineOfBusiness", "Motor")
    if lob.lower() == "health":
        nearby = find_nearest_hospitals(req.latitude, req.longitude, limit=3)
    else:
        nearby = find_nearest_garages(req.latitude, req.longitude, limit=3)

    claim_ref = f"CLM-{datetime.now().strftime('%Y%m%d')}-{uuid.uuid4().hex[:5].upper()}"
    doc = {
        "claim_id": claim_ref,
        "lob": lob,
        "mobile": norm,
        "policy_id": str(pol["_id"]),
        "policy_number": pol.get("PolicyNumber", ""),
        "insurer_name": pol.get("InsurerShortName") or pol.get("InsurerName", ""),
        "client_name": pol.get("ClientName", ""),
        "member": req.member,
        "language": req.language,
        "incident_location": {"latitude": req.latitude, "longitude": req.longitude},
        "nearest_places": nearby,
        "document_url": (pol.get("DocumentURLs") or [{}])[0].get("url", ""),
        "status": "Initiated",
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    claims_col.insert_one(doc)
    return _serialize_doc(doc)


@app.get("/api/claims")
def list_claims(mobile: str | None = None):
    query = {"mobile": normalize_mobile(mobile)} if mobile else {}
    docs = list(claims_col.find(query).sort("created_at", -1).limit(20))
    return {"claims": [_serialize_doc(d) for d in docs]}


class ClassifyEndorsementRequest(BaseModel):
    raw_text: str
    lob: str = "Motor"


@app.post("/api/endorsements/classify")
def classify_endorsement(req: ClassifyEndorsementRequest):
    category = classify_endorsement_intent(req.raw_text, req.lob)
    return {"category": category, "lob": req.lob}


class CreateEndorsementRequest(BaseModel):
    mobile: str
    policy_id: str
    category: str
    raw_request: str = ""
    updated_name: str | None = None
    smoking_frequency: str | None = None
    smoking_duration: str | None = None


@app.post("/api/endorsements")
def create_endorsement(req: CreateEndorsementRequest):
    norm = normalize_mobile(req.mobile)
    pol = policies_col.find_one({"_id": ObjectId(req.policy_id)}) if ObjectId.is_valid(req.policy_id) else None
    if not pol:
        raise HTTPException(status_code=404, detail="Policy not found")

    lob = pol.get("SelectedPolicyLineOfBusiness", "Motor")
    insurer = pol.get("InsurerShortName") or pol.get("InsurerName", "")
    end_ref = f"END-{datetime.now().strftime('%Y%m%d')}-{uuid.uuid4().hex[:5].upper()}"

    if req.category == "ncb_recovery":
        details = {
            "ncb_recovery_amount": NCB_RECOVERY_AMOUNT,
            "payment_gateway_url": PAYMENT_GATEWAY_URL,
            "payment_status": "Pending",
        }
        status = "Awaiting Payment"
    elif req.category == "declare_smoking":
        details = {
            "smoking_frequency": req.smoking_frequency or "",
            "smoking_duration": req.smoking_duration or "",
        }
        status = "Initiated"
    else:
        details = {"updated_name": req.updated_name or ""}
        status = "Initiated"

    doc = {
        "endorsement_id": end_ref,
        "policy_id": str(pol["_id"]),
        "policy_number": pol.get("PolicyNumber", ""),
        "insurer_name": insurer,
        "lob": lob,
        "client_mobile": norm,
        "client_name": pol.get("ClientName", ""),
        "raw_request": req.raw_request,
        "category": req.category,
        "details": details,
        "status": status,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    endorsements_col.insert_one(doc)
    return _serialize_doc(doc)


@app.get("/api/endorsements")
def list_endorsements(mobile: str | None = None):
    query = {"client_mobile": normalize_mobile(mobile)} if mobile else {}
    docs = list(endorsements_col.find(query).sort("created_at", -1).limit(20))
    return {"endorsements": [_serialize_doc(d) for d in docs]}


@app.post("/api/endorsements/{endorsement_id}/pay")
def mark_endorsement_paid(endorsement_id: str):
    doc = endorsements_col.find_one({"endorsement_id": endorsement_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Endorsement not found")
    endorsements_col.update_one(
        {"endorsement_id": endorsement_id},
        {
            "$set": {
                "details.payment_status": "Paid",
                "status": "Initiated",
                "paid_at": datetime.now(timezone.utc).isoformat(),
            }
        },
    )
    updated = endorsements_col.find_one({"endorsement_id": endorsement_id})
    return _serialize_doc(updated)


# --- B2B POSP Onboarding & Existing POSP Commissioning ---


class CreatePospApplicationRequest(BaseModel):
    name: str = "Paytm POSP Applicant"
    mobile: str = "8118895059"
    email: str = "agent@paytmposp.in"
    aadhaar_filename: str
    pan_filename: str
    marksheet_filename: str
    cheque_filename: str


@app.get("/api/posps")
def list_posps():
    ensure_mock_posp_data()
    docs = list(posps_col.find({}).sort("created_at", -1).limit(30))
    return {"posps": [_serialize_doc(d) for d in docs]}


@app.post("/api/posps")
def create_posp_application(req: CreatePospApplicationRequest):
    ensure_mock_posp_data()
    norm = normalize_mobile(req.mobile)
    posp_id = f"POSP-{datetime.now().strftime('%Y%m%d')}-{uuid.uuid4().hex[:4].upper()}"
    posp_code = f"PTM-POSP-{uuid.uuid4().hex[:4].upper()}"
    doc = {
        "posp_id": posp_id,
        "posp_code": posp_code,
        "name": req.name.strip(),
        "mobile": norm,
        "email": req.email.strip(),
        "kyc_docs": {
            "aadhaar": req.aadhaar_filename,
            "pan": req.pan_filename,
            "marksheet": req.marksheet_filename,
            "cancelled_cheque": req.cheque_filename,
        },
        "training_status": "15h IRDAI Training Pending",
        "status": "KYC Submitted",
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    posps_col.insert_one(doc)
    return _serialize_doc(doc)


@app.post("/api/posps/{posp_id}/approve")
def approve_posp(posp_id: str):
    doc = posps_col.find_one({"posp_id": posp_id})
    if not doc:
        raise HTTPException(status_code=404, detail="POSP not found")
    posps_col.update_one(
        {"posp_id": posp_id},
        {
            "$set": {
                "status": "Approved",
                "training_status": "15h IRDAI Completed",
                "approved_at": datetime.now(timezone.utc).isoformat(),
            }
        },
    )
    return _serialize_doc(posps_col.find_one({"posp_id": posp_id}))


@app.get("/api/posp/bookings")
def list_posp_bookings(posp_code: str = Query(DEFAULT_POSP_CODE)):
    ensure_mock_posp_data()
    docs = list(posp_bookings_col.find({"posp_code": posp_code}).sort("created_at", -1).limit(50))
    total_business = sum(d.get("gross_premium", 0) for d in docs)
    total_earnings = sum(d.get("payout_amount", 0) for d in docs)
    paid_earnings = sum(d.get("payout_amount", 0) for d in docs if d.get("payout_status") == "Paid")
    pending_earnings = total_earnings - paid_earnings
    return {
        "posp_code": posp_code,
        "posp_name": DEFAULT_POSP_NAME,
        "summary": {
            "policies_count": len(docs),
            "total_business_month": total_business,
            "total_earnings": total_earnings,
            "paid_earnings": paid_earnings,
            "pending_earnings": pending_earnings,
        },
        "bookings": [_serialize_doc(d) for d in docs],
    }


class BookPospPolicyRequest(BaseModel):
    posp_code: str = DEFAULT_POSP_CODE
    customer_name: str
    insurer: str
    lob: str
    vehicle_or_plan: str
    gross_premium: float
    policy_filename: str = "policy_document.pdf"


@app.post("/api/posp/bookings")
def create_posp_booking(req: BookPospPolicyRequest):
    ensure_mock_posp_data()
    booking_id = f"BK-{datetime.now().strftime('%Y%m%d')}-{uuid.uuid4().hex[:4].upper()}"
    pol_no = f"PTM-{req.lob[:3].upper()}-{uuid.uuid4().hex[:6].upper()}"
    gross = round(float(req.gross_premium))
    net = round(gross / 1.18)
    payin_pct = 20.0 if req.lob.lower() == "health" else 18.0
    payout_pct = 17.0 if req.lob.lower() == "health" else 15.0
    payout_amt = round(net * (payout_pct / 100.0))
    doc = {
        "booking_id": booking_id,
        "posp_code": req.posp_code,
        "posp_name": DEFAULT_POSP_NAME,
        "mobile": "8118895059",
        "policy_number": pol_no,
        "customer_name": req.customer_name.strip(),
        "insurer": req.insurer.strip(),
        "lob": req.lob.strip(),
        "vehicle_or_plan": f"{req.vehicle_or_plan.strip()} ({req.policy_filename})",
        "gross_premium": gross,
        "net_premium": net,
        "payin_pct": payin_pct,
        "payout_pct": payout_pct,
        "payout_amount": payout_amt,
        "payout_status": "Processing",
        "utr": "Scheduled T+2",
        "policy_url": "https://vault.querysure.com/standardinsurify/2026/policies/f8291e74-12eb-485b-b103-60d443496669.pdf",
        "month": "2026-12",
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    posp_bookings_col.insert_one(doc)
    return _serialize_doc(doc)


@app.post("/api/posp/bookings/{booking_id}/settle")
def settle_posp_booking(booking_id: str):
    doc = posp_bookings_col.find_one({"booking_id": booking_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Booking not found")
    utr = f"PTMUTR{datetime.now().strftime('%y%m%d')}{uuid.uuid4().hex[:4].upper()}"
    posp_bookings_col.update_one(
        {"booking_id": booking_id},
        {"$set": {"payout_status": "Paid", "utr": utr, "settled_at": datetime.now(timezone.utc).isoformat()}},
    )
    return _serialize_doc(posp_bookings_col.find_one({"booking_id": booking_id}))
