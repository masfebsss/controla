"""Helper uji: cetak token sesi Clerk (dev) untuk email tertentu. Hanya untuk preview/testing.

Pakai: python backend/tests/clerk_token.py [email] [--ticket]
"""

import json
import os
import sys
import urllib.parse
import urllib.request


def _secret() -> str:
    if os.environ.get("CLERK_SECRET_KEY"):
        return os.environ["CLERK_SECRET_KEY"]
    for path in ("/app/backend/.env",):
        if os.path.exists(path):
            for line in open(path):
                if line.startswith("CLERK_SECRET_KEY="):
                    return line.split("=", 1)[1].strip().strip('"')
    raise SystemExit("CLERK_SECRET_KEY tidak tersedia")


SK = _secret()
H = {"Authorization": "Bearer " + SK, "Content-Type": "application/json", "User-Agent": "emergent-test"}


def _req(path: str, body: dict | None = None):
    req = urllib.request.Request("https://api.clerk.com/v1" + path, headers=H,
                                 data=json.dumps(body).encode() if body is not None else None,
                                 method="POST" if body is not None else "GET")
    return json.load(urllib.request.urlopen(req))


def user_for(email: str) -> dict:
    found = _req("/users?email_address=" + urllib.parse.quote(email, safe=""))
    if found:
        return found[0]
    return _req("/users", {"email_address": [email], "password": "Test-pass-12345!", "skip_password_checks": True})


if __name__ == "__main__":
    email = next((a for a in sys.argv[1:] if not a.startswith("--")), "jane+clerk_test@example.com")
    u = user_for(email)
    if "--ticket" in sys.argv:
        print(_req("/sign_in_tokens", {"user_id": u["id"], "expires_in_seconds": 1800})["token"])
    else:
        s = _req("/sessions", {"user_id": u["id"]})
        print(_req(f"/sessions/{s['id']}/tokens", {"expires_in_seconds": 1800})["jwt"])
