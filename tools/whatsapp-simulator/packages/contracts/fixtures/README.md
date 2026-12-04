# Contract fixtures (API profile v21.0)

These JSON files pin the request, response and webhook shapes that the simulator
must reproduce. They follow the structures documented in the Meta for Developers
WhatsApp Cloud API reference (Messages, Webhooks, Error codes) for profile v21.0.

Each fixture is hand-authored from the documented structure. When an observed
payload from a real Meta test account is available, add it under `observed/`
and keep it in sync with the documented shape. Treat any mismatch as a bug in
the simulator, not in the fixture, unless the Meta documentation changed.
