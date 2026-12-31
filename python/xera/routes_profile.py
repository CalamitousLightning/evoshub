"""Hub profile: who the person is and which EVOS products they actually use.

GET /api/hub/profile (mounted in main.py). Same EVOS session token as XERA. Each 'used' flag is a cheap
existence check on that product's own data; a failed check reads as "not used" and never breaks the page.
"""
import logging

from fastapi import APIRouter, Header, HTTPException

from utils.xera_supabase import supabase
from xera.user_auth import verify_user_token, XeraTokenInvalid

logger = logging.getLogger(__name__)
router = APIRouter()


def _any_row(table: str, column: str, user_id: int) -> bool:
    try:
        rows = supabase.table(table).select(column).eq("user_id", user_id).limit(1).execute().data
        return bool(rows)
    except Exception as exc:       # noqa: BLE001 - a missing table or column must not break the profile
        logger.warning("HUB PROFILE: %s check failed: %s", table, exc)
        return False


def products_used(user_id: int) -> dict:
    return {
        "evosdata": _any_row("orders", "id", user_id),
        "xera":     _any_row("xera_mining_sessions", "id", user_id),
        "evosgpt":  _any_row("evosgpt_daily_chats", "id", user_id) or _any_row("evosgpt_purchases", "id", user_id),
    }


@router.get("/profile")
def hub_profile(authorization: str = Header(default="")):
    token = authorization.removeprefix("Bearer ").strip()
    try:
        user_id = verify_user_token(token)
    except XeraTokenInvalid:
        raise HTTPException(status_code=401, detail="Invalid or expired session. Please log in again.")
    rows = (supabase.table("users").select("full_name,username,created_at,referral_code")
            .eq("id", user_id).limit(1).execute().data or [])
    if not rows:
        raise HTTPException(status_code=404, detail="Account not found.")
    u = rows[0]
    return {
        "status": "ok",
        "name": u.get("full_name") or u.get("username") or "",
        "username": u.get("username") or "",
        "member_since": (u.get("created_at") or "")[:10],
        "referral_code": u.get("referral_code") or "",
        "products": products_used(user_id),
    }
