# AI-generated
# had to settle for repository level testing bc pytest doesn't support async websocket testing
# the closest i could get was using httpx_ws which still didnt quite work

from fastapi import WebSocket, WebSocketDisconnect

from db import repositories
from routers.chats_websockets import chat_ws, connections


class FakeWebSocket(WebSocket):
    def __init__(self, messages):
        self.messages = list(messages)
        self.sent = []
        self.close_code = None

    async def close(self, code: int = 1000, reason: str | None = None):
        self.close_code = code

    async def accept(self):
        pass

    async def receive_json(self):
        if self.messages:
            return self.messages.pop(0)
        raise WebSocketDisconnect()

    async def send_json(self, data):
        self.sent.append(data)


class BrokenWebSocket(FakeWebSocket):
    async def send_json(self, data):
        raise RuntimeError("socket closed")


class TestChatWebSocket:
    async def _make_classroom(self, db_session, user, name="Computer Science"):
        # the API router auto-adds the owner as a member on create, but repository methods dont, so this helper does it
        classroom = await repositories.classrooms.create_classroom(
            db_session, name=name, color="#00FF00", user_id=user.id
        )
        await repositories.classroom_members.add_classroom_member(
            db_session, classroom.id, user.id
        )
        return classroom

    async def _make_chat(
        self, db_session, *, classroom_id, creator_id, name="Test chat"
    ):
        chat = await repositories.chats.create_chat(
            db_session,
            classroom_id=classroom_id,
            creator_id=creator_id,
            name=name,
            public=True,
        )
        await db_session.flush()
        return chat

    async def test_broadcast_to_other_member(self, db_session, user, outsider):
        classroom = await self._make_classroom(
            db_session, user, name="Computer Science"
        )
        await repositories.classroom_members.add_classroom_member(
            db_session, classroom.id, outsider.id
        )
        chat = await self._make_chat(
            db_session, classroom_id=classroom.id, creator_id=user.id
        )

        listener = FakeWebSocket([])
        sender = FakeWebSocket([{"content": "hello"}])

        connections.setdefault(chat.id, set()).add(listener)
        try:
            await chat_ws(sender, chat.id, user, None, db_session)

            assert len(listener.sent) == 1
            msg = listener.sent[0]
            assert msg["content"] == "hello"
            assert msg["role"] == "user"
            assert msg["chat_id"] == str(chat.id)
            assert msg["sender_id"] == str(user.id)

            assert [m["content"] for m in sender.sent] == ["hello"]
        finally:
            connections.pop(chat.id, None)

    async def test_message_not_broadcast_to_other_chat(
        self, db_session, user, outsider
    ):
        classroom = await self._make_classroom(
            db_session, user, name="Computer Science"
        )
        await repositories.classroom_members.add_classroom_member(
            db_session, classroom.id, outsider.id
        )
        chat_a = await self._make_chat(
            db_session, classroom_id=classroom.id, creator_id=user.id, name="Chat A"
        )
        chat_b = await self._make_chat(
            db_session, classroom_id=classroom.id, creator_id=user.id, name="Chat B"
        )

        listener_in_chat_a = FakeWebSocket([])
        listener_in_chat_b = FakeWebSocket([])
        sender = FakeWebSocket([{"content": "hello from A"}])

        connections.setdefault(chat_a.id, set()).add(listener_in_chat_a)
        connections.setdefault(chat_b.id, set()).add(listener_in_chat_b)
        try:
            await chat_ws(sender, chat_a.id, user, None, db_session)

            assert len(listener_in_chat_a.sent) == 1
            assert listener_in_chat_a.sent[0]["content"] == "hello from A"
            assert listener_in_chat_a.sent[0]["chat_id"] == str(chat_a.id)

            assert listener_in_chat_b.sent == []
        finally:
            connections.pop(chat_a.id, None)
            connections.pop(chat_b.id, None)

    async def test_broadcast_only_to_members_in_same_chat(
        self, db_session, user, outsider
    ):
        classroom = await self._make_classroom(
            db_session, user, name="Computer Science"
        )
        await repositories.classroom_members.add_classroom_member(
            db_session, classroom.id, outsider.id
        )
        chat_a = await self._make_chat(
            db_session, classroom_id=classroom.id, creator_id=user.id, name="Chat A"
        )
        chat_b = await self._make_chat(
            db_session, classroom_id=classroom.id, creator_id=user.id, name="Chat B"
        )

        listener_a1 = FakeWebSocket([])
        listener_a2 = FakeWebSocket([])
        listener_b = FakeWebSocket([])
        sender = FakeWebSocket([{"content": "hello A"}])

        connections.setdefault(chat_a.id, set()).add(listener_a1)
        connections.setdefault(chat_a.id, set()).add(listener_a2)
        connections.setdefault(chat_b.id, set()).add(listener_b)
        try:
            await chat_ws(sender, chat_a.id, user, None, db_session)

            assert [m["content"] for m in listener_a1.sent] == ["hello A"]
            assert [m["content"] for m in listener_a2.sent] == ["hello A"]
            assert all(
                m["chat_id"] == str(chat_a.id)
                for m in listener_a1.sent + listener_a2.sent
            )

            assert listener_b.sent == []
            assert [m["content"] for m in sender.sent] == ["hello A"]
        finally:
            connections.pop(chat_a.id, None)
            connections.pop(chat_b.id, None)

    async def test_multiple_messages_broadcast_in_order(self, db_session, user):
        classroom = await self._make_classroom(
            db_session, user, name="Computer Science"
        )
        chat = await self._make_chat(
            db_session, classroom_id=classroom.id, creator_id=user.id
        )

        listener = FakeWebSocket([])
        sender = FakeWebSocket([{"content": "first"}, {"content": "second"}])

        connections.setdefault(chat.id, set()).add(listener)
        try:
            await chat_ws(sender, chat.id, user, None, db_session)

            assert [m["content"] for m in listener.sent] == ["first", "second"]
            assert all(m["chat_id"] == str(chat.id) for m in listener.sent)
            assert [m["content"] for m in sender.sent] == ["first", "second"]
        finally:
            connections.pop(chat.id, None)

    async def test_no_other_connections_does_not_error(self, db_session, user):
        classroom = await self._make_classroom(
            db_session, user, name="Computer Science"
        )
        chat = await self._make_chat(
            db_session, classroom_id=classroom.id, creator_id=user.id
        )

        sender = FakeWebSocket([{"content": "hello"}])

        try:
            await chat_ws(sender, chat.id, user, None, db_session)

            assert [m["content"] for m in sender.sent] == ["hello"]
        finally:
            connections.pop(chat.id, None)

    async def test_disconnect_removes_sender_from_connections(self, db_session, user):
        classroom = await self._make_classroom(
            db_session, user, name="Computer Science"
        )
        chat = await self._make_chat(
            db_session, classroom_id=classroom.id, creator_id=user.id
        )

        sender = FakeWebSocket([])  # disconnects immediately (no messages)

        try:
            await chat_ws(sender, chat.id, user, None, db_session)

            assert chat.id not in connections
        finally:
            connections.pop(chat.id, None)

    async def test_disconnect_keeps_other_connections_in_same_chat(
        self, db_session, user
    ):
        classroom = await self._make_classroom(
            db_session, user, name="Computer Science"
        )
        chat = await self._make_chat(
            db_session, classroom_id=classroom.id, creator_id=user.id
        )

        listener = FakeWebSocket([])
        sender = FakeWebSocket([])  # disconnects immediately

        connections.setdefault(chat.id, set()).add(listener)
        try:
            await chat_ws(sender, chat.id, user, None, db_session)

            assert chat.id in connections
            assert listener in connections[chat.id]
            assert sender not in connections[chat.id]
        finally:
            connections.pop(chat.id, None)

    async def test_invalid_payload_does_not_kill_socket(self, db_session, user):
        classroom = await self._make_classroom(
            db_session, user, name="Computer Science"
        )
        chat = await self._make_chat(
            db_session, classroom_id=classroom.id, creator_id=user.id
        )

        sender = FakeWebSocket([{}, {"content": ""}, {"content": "ok"}])

        try:
            await chat_ws(sender, chat.id, user, None, db_session)

            assert [m["content"] for m in sender.sent] == ["ok"]
        finally:
            connections.pop(chat.id, None)

    async def test_dead_connection_is_dropped(self, db_session, user):
        classroom = await self._make_classroom(
            db_session, user, name="Computer Science"
        )
        chat = await self._make_chat(
            db_session, classroom_id=classroom.id, creator_id=user.id
        )

        dead = BrokenWebSocket([])
        live = FakeWebSocket([])
        sender = FakeWebSocket([{"content": "hello"}])

        connections.setdefault(chat.id, set()).update({dead, live})
        try:
            await chat_ws(sender, chat.id, user, None, db_session)

            assert [m["content"] for m in live.sent] == ["hello"]
            assert dead not in connections[chat.id]
        finally:
            connections.pop(chat.id, None)

    async def test_non_member_sender_is_kicked(self, db_session, user, outsider):
        classroom = await self._make_classroom(
            db_session, outsider, name="Computer Science"
        )
        chat = await self._make_chat(
            db_session, classroom_id=classroom.id, creator_id=outsider.id
        )

        listener = FakeWebSocket([])
        sender = FakeWebSocket([{"content": "sneaky"}])

        connections.setdefault(chat.id, set()).add(listener)
        try:
            await chat_ws(sender, chat.id, user, None, db_session)

            assert sender.close_code == 1008  # WS_1008_POLICY_VIOLATION
            assert listener.sent == []
            assert await repositories.chats.get_messages(db_session, chat.id) == []
        finally:
            connections.pop(chat.id, None)


# TODO: tests for private tutor chats: check authorization, tutor messaging, etc
