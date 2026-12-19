from pymongo import MongoClient
from app.config import settings

_client = MongoClient(settings.MONGO_URI)
db = _client[settings.MONGO_DB]

policies_col = db["policies"]
posps_col = db["posps"]
posp_bookings_col = db["posp_bookings"]
sessions_col = db["wa_sessions"]
endorsements_col = db["endorsements"]
claims_col = db["claims"]


def normalize_mobile(raw: str) -> str:
    """Normalize phone numbers like +918118895059 or 918118895059 to 10 digits."""
    digits = "".join(ch for ch in (raw or "") if ch.isdigit())
    if len(digits) > 10 and digits.startswith("91"):
        digits = digits[-10:]
    return digits
