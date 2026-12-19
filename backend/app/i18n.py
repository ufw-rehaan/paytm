from functools import lru_cache
from google import genai
from app.config import settings

INDIAN_LANGUAGES = [
    {"id": "lang_en", "title": "English", "description": "Continue in English"},
    {"id": "lang_hi", "title": "हिन्दी (Hindi)", "description": "हिन्दी में जारी रखें"},
    {"id": "lang_bn", "title": "বাংলা (Bengali)", "description": "বাংলায় চালিয়ে যান"},
    {"id": "lang_mr", "title": "मराठी (Marathi)", "description": "मराठीत पुढे जा"},
    {"id": "lang_te", "title": "తెలుగు (Telugu)", "description": "తెలుగులో కొనసాగండి"},
    {"id": "lang_ta", "title": "தமிழ் (Tamil)", "description": "தமிழில் தொடரவும்"},
    {"id": "lang_gu", "title": "ગુજરાતી (Gujarati)", "description": "ગુજરાતીમાં આગળ વધો"},
    {"id": "lang_kn", "title": "ಕನ್ನಡ (Kannada)", "description": "ಕನ್ನಡದಲ್ಲಿ ಮುಂದುವರಿಸಿ"},
    {"id": "lang_ml", "title": "മലയാളം (Malayalam)", "description": "മലയാളത്തിൽ തുടരുക"},
    {"id": "lang_pa", "title": "ਪੰਜਾਬੀ (Punjabi)", "description": "ਪੰਜਾਬੀ ਵਿੱਚ ਜਾਰੀ ਰੱਖੋ"},
]

LANG_MAP = {row["id"]: row["title"] for row in INDIAN_LANGUAGES}

_client = genai.Client(api_key=settings.GEMINI_API_KEY) if settings.GEMINI_API_KEY else None


@lru_cache(maxsize=256)
def translate_crisp(text: str, lang_name: str) -> str:
    """Translate short WhatsApp copy into the selected Indian language, keeping formatting & links intact."""
    if not text or not lang_name or lang_name.startswith("English") or _client is None:
        return text
    try:
        prompt = (
            f"Translate this WhatsApp message into {lang_name}. "
            "Keep it crisp, natural, and polite. Preserve all *bold* markers, numbers, Claim Refs, "
            "policy numbers, and URLs exactly as-is. Return ONLY the translated text.\n\n"
            f"{text}"
        )
        resp = _client.models.generate_content(
            model=settings.GEMINI_MODEL,
            contents=prompt,
        )
        out = (resp.text or "").strip()
        return out if out else text
    except Exception:
        return text
