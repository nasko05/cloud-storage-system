"""End-to-end passkey tests driven by a software authenticator.

``soft_authenticator`` performs real attestation/assertion crypto, so these
exercise the full ceremony through the four endpoints (not mocked verification).
The two helpers below translate between the byte-shaped objects
``soft_authenticator`` speaks and the base64url JSON the browser (and our
endpoints) exchange.
"""

from __future__ import annotations

import base64

from conftest import auth_header, register_and_login
from soft_authenticator import SoftWebauthnDevice

from app.ratelimit import login_rate_limiter
from app.security import create_signed_token

ORIGIN = "http://localhost:5173"


def _b64(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64decode(value: str) -> bytes:
    return base64.urlsafe_b64decode(value + "=" * (-len(value) % 4))


def _options_to_device(options: dict) -> dict:
    """Turn the endpoint's JSON options into the byte form soft_authenticator wants."""
    pk = dict(options)
    pk["challenge"] = _b64decode(pk["challenge"])
    if "user" in pk:
        pk = {**pk, "user": {**pk["user"], "id": _b64decode(pk["user"]["id"])}}
    return {"publicKey": pk}


def _attestation_to_json(att: dict) -> dict:
    return {
        "id": att["id"].rstrip(b"=").decode("ascii"),
        "rawId": _b64(att["rawId"]),
        "response": {
            "clientDataJSON": _b64(att["response"]["clientDataJSON"]),
            "attestationObject": _b64(att["response"]["attestationObject"]),
            "transports": ["internal"],
        },
        "type": att["type"],
        "clientExtensionResults": {},
    }


def _assertion_to_json(assn: dict) -> dict:
    return {
        "id": assn["id"].rstrip(b"=").decode("ascii"),
        "rawId": _b64(assn["rawId"]),
        "response": {
            "authenticatorData": _b64(assn["response"]["authenticatorData"]),
            "clientDataJSON": _b64(assn["response"]["clientDataJSON"]),
            "signature": _b64(assn["response"]["signature"]),
            "userHandle": _b64(assn["response"]["userHandle"]),
        },
        "type": assn["type"],
        "clientExtensionResults": {},
    }


def _register_passkey(
    client, token, device: SoftWebauthnDevice, name: str | None = None, origin: str = ORIGIN
):
    headers = auth_header(token)
    req_headers = {**headers, "Origin": origin}
    opts = client.post("/v2/auth/passkey/register/options", headers=req_headers).json()
    att = device.create(_options_to_device(opts["options"]), origin)
    return client.post(
        "/v2/auth/passkey/register/verify",
        json={
            "credential": _attestation_to_json(att),
            "challengeToken": opts["challengeToken"],
            "name": name,
        },
        headers=req_headers,
    )


def _login_passkey(client, device: SoftWebauthnDevice, origin: str = ORIGIN):
    req_headers = {"Origin": origin}
    opts = client.post("/v2/auth/passkey/login/options", headers=req_headers).json()
    assn = device.get(_options_to_device(opts["options"]), origin)
    return client.post(
        "/v2/auth/passkey/login/verify",
        json={"credential": _assertion_to_json(assn), "challengeToken": opts["challengeToken"]},
        headers=req_headers,
    )


def setup_function() -> None:
    login_rate_limiter.reset()


def test_register_options_requires_auth(client):
    assert client.post("/v2/auth/passkey/register/options").status_code == 401


def test_full_passkey_flow(client):
    token, user_id, email = register_and_login(client)
    device = SoftWebauthnDevice()

    reg = _register_passkey(client, token, device, name="My Laptop")
    assert reg.status_code == 201, reg.text
    assert reg.json()["registered"] is True

    login = _login_passkey(client, device)
    assert login.status_code == 200, login.text
    body = login.json()
    assert body["userId"] == user_id
    assert body["email"] == email

    # The minted token is a real access token usable on protected endpoints.
    resp = client.get("/v2/folders/root/children", headers=auth_header(body["token"]))
    assert resp.status_code == 200


def test_passkey_works_on_custom_domain(client):
    # No DRIVE_WEBAUTHN_* config is set, so the RP ID / origin must be derived
    # from the request's Origin header — this is what makes passkeys work on
    # whatever domain the app is actually served from.
    token, user_id, _ = register_and_login(client)
    device = SoftWebauthnDevice()
    origin = "https://drive.example.com"

    reg = _register_passkey(client, token, device, origin=origin)
    assert reg.status_code == 201, reg.text
    assert device.rp_id == "drive.example.com"

    login = _login_passkey(client, device, origin=origin)
    assert login.status_code == 200, login.text
    assert login.json()["userId"] == user_id


def test_invalid_challenge_token_rejected(client):
    token, _, _ = register_and_login(client)
    device = SoftWebauthnDevice()
    opts = client.post("/v2/auth/passkey/register/options", headers=auth_header(token)).json()
    att = device.create(_options_to_device(opts["options"]), ORIGIN)
    resp = client.post(
        "/v2/auth/passkey/register/verify",
        json={"credential": _attestation_to_json(att), "challengeToken": "not-a-real-token"},
        headers=auth_header(token),
    )
    assert resp.status_code == 400


def test_register_rejects_token_for_other_user(client):
    token_a, _, _ = register_and_login(client)
    _, user_b_id, _ = register_and_login(client)
    device = SoftWebauthnDevice()
    opts = client.post("/v2/auth/passkey/register/options", headers=auth_header(token_a)).json()
    att = device.create(_options_to_device(opts["options"]), ORIGIN)
    # A challenge token minted for a different user must not be accepted.
    forged = create_signed_token(
        {"ch": opts["options"]["challenge"], "uid": user_b_id, "typ": "reg"}, expires_in=300
    )
    resp = client.post(
        "/v2/auth/passkey/register/verify",
        json={"credential": _attestation_to_json(att), "challengeToken": forged},
        headers=auth_header(token_a),
    )
    assert resp.status_code == 400


def test_multiple_passkeys_per_user(client):
    token, user_id, _ = register_and_login(client)
    dev1, dev2 = SoftWebauthnDevice(), SoftWebauthnDevice()
    assert _register_passkey(client, token, dev1).status_code == 201
    assert _register_passkey(client, token, dev2).status_code == 201

    assert _login_passkey(client, dev1).json()["userId"] == user_id
    assert _login_passkey(client, dev2).json()["userId"] == user_id


def test_unknown_credential_rejected(client):
    register_and_login(client)
    # A device that was never registered cannot log in.
    stranger = SoftWebauthnDevice()
    stranger.cred_init("localhost", b"ghost")
    resp = _login_passkey(client, stranger)
    assert resp.status_code == 401


def test_replayed_assertion_rejected(client):
    token, _, _ = register_and_login(client)
    device = SoftWebauthnDevice()
    _register_passkey(client, token, device)

    opts = client.post("/v2/auth/passkey/login/options").json()
    assn = device.get(_options_to_device(opts["options"]), ORIGIN)
    payload = {"credential": _assertion_to_json(assn), "challengeToken": opts["challengeToken"]}

    first = client.post("/v2/auth/passkey/login/verify", json=payload)
    assert first.status_code == 200
    # Replaying the same assertion fails the sign-count (clone) check.
    replay = client.post("/v2/auth/passkey/login/verify", json=payload)
    assert replay.status_code == 401


# --- Listing and removing passkeys -------------------------------------------

def test_list_passkeys_returns_only_the_users_own(client):
    token, _, _ = register_and_login(client)
    other_token, _, _ = register_and_login(client)
    phone, laptop = SoftWebauthnDevice(), SoftWebauthnDevice()
    assert _register_passkey(client, token, phone, name="iPhone · Safari").status_code == 201
    assert _register_passkey(client, token, laptop, name="Mac · Firefox").status_code == 201
    assert _register_passkey(client, other_token, SoftWebauthnDevice()).status_code == 201

    resp = client.get("/v2/auth/passkey", headers=auth_header(token))
    assert resp.status_code == 200
    passkeys = resp.json()["passkeys"]
    assert [p["name"] for p in passkeys] == ["iPhone · Safari", "Mac · Firefox"]
    assert passkeys[0]["credentialId"] == _b64(phone.credential_id)
    assert passkeys[0]["createdAt"] is not None
    assert passkeys[0]["lastUsedAt"] is None

    # Signing in records when the passkey was last used.
    assert _login_passkey(client, phone).status_code == 200
    used = client.get("/v2/auth/passkey", headers=auth_header(token)).json()["passkeys"]
    assert used[0]["lastUsedAt"] is not None


def test_delete_passkey_stops_it_signing_in(client):
    token, _, _ = register_and_login(client)
    device = SoftWebauthnDevice()
    _register_passkey(client, token, device)
    passkey_id = client.get("/v2/auth/passkey", headers=auth_header(token)).json()["passkeys"][0]["id"]

    resp = client.delete(f"/v2/auth/passkey/{passkey_id}", headers=auth_header(token))
    assert resp.status_code == 200
    assert resp.json() == {"deleted": True, "id": passkey_id}
    assert client.get("/v2/auth/passkey", headers=auth_header(token)).json()["passkeys"] == []
    assert _login_passkey(client, device).status_code == 401

    # Once removed, the same authenticator can be registered again.
    assert _register_passkey(client, token, SoftWebauthnDevice()).status_code == 201


def test_cannot_delete_another_users_passkey(client):
    owner, _, _ = register_and_login(client)
    _register_passkey(client, owner, SoftWebauthnDevice())
    passkey_id = client.get("/v2/auth/passkey", headers=auth_header(owner)).json()["passkeys"][0]["id"]

    intruder, _, _ = register_and_login(client)
    assert client.delete(f"/v2/auth/passkey/{passkey_id}", headers=auth_header(intruder)).status_code == 404
    assert client.delete("/v2/auth/passkey/does-not-exist", headers=auth_header(owner)).status_code == 404
    assert len(client.get("/v2/auth/passkey", headers=auth_header(owner)).json()["passkeys"]) == 1


def test_listing_and_deleting_passkeys_require_auth(client):
    assert client.get("/v2/auth/passkey").status_code == 401
    assert client.delete("/v2/auth/passkey/anything").status_code == 401
