"""Helpers for creating password reset credentials."""
import hashlib
import secrets


def generate_reset_token():
    """Return an unguessable URL-safe token and its storage-safe SHA-256 hash."""
    token = secrets.token_urlsafe(32)
    return token, hash_reset_token(token)


def hash_reset_token(token):
    return hashlib.sha256(token.encode('utf-8')).hexdigest()
