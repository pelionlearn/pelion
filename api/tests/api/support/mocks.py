import pytest


@pytest.fixture()
def emails(monkeypatch):
    sent = []

    async def fake_send_email(to, subject, content):
        sent.append({"to": to, "subject": subject, "content": content})

    monkeypatch.setattr("services.email.send_email", fake_send_email)
    return sent

