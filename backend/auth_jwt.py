"""
Production JWT Authentication & Role-Based Access Control Module
Using PyJWT (HS256, 15-Minute Expiry, Role-Based Result Caching, Token Deny-List)
"""

import os
import hashlib
import json
from datetime import datetime, timedelta, timezone
from typing import Dict, Any, List, Optional, Tuple, Set
import jwt

# Long random 256-bit secret key (HS256 symmetric)
JWT_SECRET: str = os.getenv(
    "JWT_SECRET",
    "f8a3d6e1b9c24075b28d7a1239e04f6c8e9b0123456789abcdef0123456789ab"
)
JWT_ALGORITHM: str = "HS256"
JWT_EXPIRY_MINUTES: int = 15

# In-memory revocation deny-list (stores revoked tokens/jti before expiry)
DENY_LIST: Set[str] = set()

# Result cache store: keyed by (role, query_hash) so all users of the same role share results
RESULT_CACHE: Dict[str, Any] = {}


def generate_token(user_id: Any, role: str) -> str:
    """
    Generates an HS256 JWT with minimal payload (user ID & role) and 15-minute expiry.
    Payload is base64 encoded (not encrypted), so only non-sensitive identifiers are stored.
    """
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(user_id),
        "role": str(role),
        "iat": now,
        "exp": now + timedelta(minutes=JWT_EXPIRY_MINUTES)
    }
    # PyJWT signs using HS256 with the secret
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


def verify_token(token: Optional[str]) -> Tuple[Optional[Dict[str, Any]], int, str]:
    """
    Verifies a JWT:
    - Pins algorithm to HS256 (rejects 'none' and algorithm confusion attacks)
    - Validates expiry ('exp' claim checked automatically)
    - Checks revocation deny-list
    Returns (payload, 200, "OK") on success.
    Returns (None, 401, error_message) for missing, bad, forged, revoked, or expired tokens.
    """
    if not token:
        return None, 401, "Missing authentication token"

    # Strip 'Bearer ' prefix if present
    if token.startswith("Bearer "):
        token = token[7:].strip()

    # Check revocation deny-list
    if token in DENY_LIST:
        return None, 401, "Token has been revoked"

    try:
        # Strictly pin algorithm to HS256, require 'exp' and 'sub' claims
        payload = jwt.decode(
            token,
            JWT_SECRET,
            algorithms=[JWT_ALGORITHM],
            options={
                "verify_signature": True,
                "require": ["exp", "sub", "role"]
            }
        )
        return payload, 200, "Token valid"

    except jwt.ExpiredSignatureError:
        return None, 401, "Token has expired"
    except jwt.InvalidAlgorithmError:
        return None, 401, "Invalid algorithm specified"
    except jwt.InvalidTokenError:
        return None, 401, "Invalid or forged token"


def authorize_role(payload: Optional[Dict[str, Any]], allowed_roles: List[str]) -> Tuple[bool, int, str]:
    """
    Role-Based Access Control (RBAC):
    - Missing/invalid authentication returns 401 Unauthorized.
    - Valid token with insufficient role returns 403 Forbidden.
    """
    if not payload:
        return False, 401, "Authentication required"

    user_role = payload.get("role")
    if user_role not in allowed_roles:
        return False, 403, f"Forbidden: role '{user_role}' is not authorized. Required: {allowed_roles}"

    return True, 200, "Authorized"


def revoke_token(token: str) -> None:
    """
    Revokes a token before natural expiration by adding it to the deny-list.
    Used for user logout or admin emergency invalidation.
    """
    if token.startswith("Bearer "):
        token = token[7:].strip()
    DENY_LIST.add(token)


def get_cache_key(role: str, endpoint: str, params: Optional[Dict[str, Any]] = None) -> str:
    """
    Generates a role-based cache key:
    Uses the user's *role* instead of their individual token or user ID.
    This allows all candidates (or all recruiters) querying the same parameters to share cached results.
    """
    normalized_params = json.dumps(params or {}, sort_keys=True)
    param_hash = hashlib.sha256(normalized_params.encode()).hexdigest()[:12]
    return f"cache:{role}:{endpoint}:{param_hash}"


# --- Quick Self-Test when run directly ---
if __name__ == "__main__":
    print("==================================================")
    print("Testing PyJWT HS256 Auth & Role Caching Module")
    print("==================================================")

    # 1. Generate candidate and recruiter tokens
    cand_token = generate_token(user_id=101, role="candidate")
    recr_token = generate_token(user_id=202, role="recruiter")
    print("\n1. Token Generation (HS256, 15m expiry):")
    print("   Candidate Token (preview):", cand_token[:40] + "...")
    print("   Recruiter Token (preview):", recr_token[:40] + "...")

    # 2. Verify valid token
    payload, status, msg = verify_token(cand_token)
    print(f"\n2. Valid Token Verification: Status={status}, Payload={payload}")
    assert status == 200 and payload["role"] == "candidate"

    # 3. Forged token test (tampered signature)
    tampered_token = cand_token[:-5] + "XXXXX"
    payload, status, msg = verify_token(tampered_token)
    print(f"\n3. Forged Token Test: Status={status}, Message='{msg}'")
    assert status == 401

    # 4. Role Authorization: Candidate trying to access recruiter-only endpoint
    allowed, status, msg = authorize_role(verify_token(cand_token)[0], allowed_roles=["recruiter"])
    print(f"\n4. Wrong Role Test (Candidate -> Recruiter endpoint): Status={status}, Message='{msg}'")
    assert status == 403

    # 5. Token Revocation Deny-List
    revoke_token(cand_token)
    payload, status, msg = verify_token(cand_token)
    print(f"\n5. Revocation Deny-List Test: Status={status}, Message='{msg}'")
    assert status == 401

    # 6. Role-Based Cache Key Sharing
    # Two different recruiters running the same candidate search query
    recruiter_1_key = get_cache_key(role="recruiter", endpoint="search_candidates", params={"q": "react", "loc": "NY"})
    recruiter_2_key = get_cache_key(role="recruiter", endpoint="search_candidates", params={"q": "react", "loc": "NY"})
    candidate_key   = get_cache_key(role="candidate", endpoint="search_candidates", params={"q": "react", "loc": "NY"})

    print(f"\n6. Role-Based Cache Keys:")
    print("   Recruiter 1 Key:", recruiter_1_key)
    print("   Recruiter 2 Key:", recruiter_2_key)
    print("   Candidate Key:  ", candidate_key)
    assert recruiter_1_key == recruiter_2_key, "Users with the same role must share identical cache keys!"
    assert recruiter_1_key != candidate_key, "Different roles must not share the same cache key!"

    print("\n[OK] All PyJWT authentication & role-caching tests passed successfully!")
