"""Minimal software WebAuthn authenticator for the passkey tests.

It makes a real P-256 credential and signs real assertions, so the tests run the
full ceremony through py_webauthn's verification. It supports only what the
tests need: ES256 keys, "none" attestation and one credential per device.
"""

from __future__ import annotations

import base64
import hashlib
import json
import os
import struct

import cbor2
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.asymmetric import ec

_ES256 = -7
_FLAG_USER_PRESENT = 0x01
_FLAG_ATTESTED_DATA = 0x40


def _b64(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


class SoftWebauthnDevice:
    """Simulates navigator.credentials.create()/get() with one built-in authenticator."""

    def __init__(self) -> None:
        self.credential_id = b""
        self.private_key = ec.generate_private_key(ec.SECP256R1())
        self.aaguid = bytes(16)
        self.rp_id = ""
        self.user_handle = b""
        self.sign_count = 0

    def cred_init(self, rp_id: str, user_handle: bytes) -> None:
        """Make a new credential for rp_id under user_handle."""
        self.credential_id = os.urandom(32)
        self.private_key = ec.generate_private_key(ec.SECP256R1())
        self.rp_id = rp_id
        self.user_handle = user_handle

    def create(self, options: dict, origin: str) -> dict:
        """Return a new PublicKeyCredential with a "none" attestation."""
        pk = options["publicKey"]
        if {"alg": _ES256, "type": "public-key"} not in pk["pubKeyCredParams"]:
            raise ValueError("pubKeyCredParams does not offer ES256")
        self.cred_init(pk["rp"]["id"], pk["user"]["id"])

        attested_data = (
            self.aaguid + struct.pack(">H", len(self.credential_id)) + self.credential_id + self._cose_public_key()
        )
        auth_data = self._auth_data(_FLAG_USER_PRESENT | _FLAG_ATTESTED_DATA) + attested_data
        return {
            "id": base64.urlsafe_b64encode(self.credential_id),
            "rawId": self.credential_id,
            "response": {
                "clientDataJSON": self._client_data("webauthn.create", pk["challenge"], origin),
                "attestationObject": cbor2.dumps({"fmt": "none", "attStmt": {}, "authData": auth_data}),
            },
            "type": "public-key",
        }

    def get(self, options: dict, origin: str) -> dict:
        """Return an assertion signed with the device's credential."""
        pk = options["publicKey"]
        if pk["rpId"] != self.rp_id:
            raise ValueError("rpId does not match the device's credential")
        self.sign_count += 1

        client_data = self._client_data("webauthn.get", pk["challenge"], origin)
        auth_data = self._auth_data(_FLAG_USER_PRESENT)
        signed = auth_data + hashlib.sha256(client_data).digest()
        return {
            "id": base64.urlsafe_b64encode(self.credential_id),
            "rawId": self.credential_id,
            "response": {
                "authenticatorData": auth_data,
                "clientDataJSON": client_data,
                "signature": self.private_key.sign(signed, ec.ECDSA(hashes.SHA256())),
                "userHandle": self.user_handle,
            },
            "type": "public-key",
        }

    def _client_data(self, kind: str, challenge: bytes, origin: str) -> bytes:
        return json.dumps({"type": kind, "challenge": _b64(challenge), "origin": origin}).encode()

    def _auth_data(self, flags: int) -> bytes:
        """rpIdHash || flags || signCount (big-endian), per the WebAuthn spec."""
        rp_id_hash = hashlib.sha256(self.rp_id.encode()).digest()
        return rp_id_hash + bytes([flags]) + struct.pack(">I", self.sign_count)

    def _cose_public_key(self) -> bytes:
        """The credential public key as a COSE_Key: EC2 (kty 2), ES256, curve P-256 (crv 1)."""
        numbers = self.private_key.public_key().public_numbers()
        return cbor2.dumps(
            {
                1: 2,
                3: _ES256,
                -1: 1,
                -2: numbers.x.to_bytes(32, "big"),
                -3: numbers.y.to_bytes(32, "big"),
            }
        )
