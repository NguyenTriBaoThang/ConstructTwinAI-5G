# Security Policy

## Reporting Vulnerabilities

If you discover a security vulnerability in ConstructTwinAI-5G, please open a private security advisory on GitHub or contact the project maintainer directly instead of filing a public issue with exploit details.

## Security Defaults

- Passwords hashed with **Argon2id**.
- Short-lived JWT access tokens + rotating refresh tokens with family replay revocation.
- Optional TOTP multi-factor authentication.
- All protected endpoints enforce RBAC and tenant isolation on the backend.
- Facial recognition and autonomous machinery control are **disabled by default**.
- Never commit `.env`, API keys, certificates, proprietary BIM files, or personal site videos.
