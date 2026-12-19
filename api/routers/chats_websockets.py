from uuid import UUID

from fastapi import APIRouter, Depends, WebSocket, WebSocketDisconnect, status
from sqlalchemy.ext.asyncio import AsyncSession

from auth.authentication import get_ws_user
from auth.authorization import require_ws_chat_member
from db import repositories
from db.database import get_db
from db.models import User
from schemas.chats import ChatMessageCreate, ChatMessageRead
from exceptions import errors
from services.llm import get_llm_response

router = APIRouter(tags=["Chats WebSockets"])

HISTORY_LIMIT = 5

# map chat_id to ws connections
# TODO: in process only, move to redis later
connections: dict[UUID, set[WebSocket]] = {}


async def broadcast(chat_id: UUID, message: ChatMessageRead, sender: WebSocket) -> bool:
    data = message.model_dump(mode="json")
    for conn in list(connections.get(chat_id, ())):
        try:
            await conn.send_json(data)
        except Exception:
            connections.get(chat_id, set()).discard(conn)
            if conn is sender:
                return False
    return True


@router.websocket("/chats/{chat_id}/ws")
async def chat_ws(
    websocket: WebSocket,
    chat_id: UUID,
    user: User = Depends(get_ws_user),
    _: None = Depends(require_ws_chat_member),
    db: AsyncSession = Depends(get_db),
):
    await websocket.accept()

    connections.setdefault(chat_id, set()).add(websocket)

    try:
        while True:
            try:
                payload = ChatMessageCreate.model_validate(
                    await websocket.receive_json()
                )
            except WebSocketDisconnect:
                break
            except (KeyError, ValueError):
                continue  # dont drop if theres a single bad frame

            # check chat exists every message
            chat = await repositories.chats.get_chat(db, chat_id)
            if chat is None:
                raise errors.NotFoundError("Chat could not be found")

            # check for classroom membership on every message
            if not await repositories.classroom_members.is_classroom_member(
                db, chat.classroom_id, user.id
            ):
                await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
                return

            message = await repositories.chats.create_message(
                db, chat_id, user.id, "user", payload.content
            )
            await db.commit()  # need to commit, otherwise just flushes and ws never commits messages to db until after disconnect

            if not await broadcast(
                chat_id, ChatMessageRead.model_validate(message), websocket
            ):
                return

            if not chat.public:
                history = await repositories.chats.get_messages(
                    db, chat_id, limit=HISTORY_LIMIT
                )

                reply = await get_llm_response(
                    [
                        {"role": m.role, "content": m.content}
                        for m in history
                        if m.role in ("user", "assistant")
                    ],
                    chat.classroom_id,
                )

                assistant = await repositories.chats.create_message(
                    db, chat_id, None, "assistant", reply
                )
                await db.commit()

                await broadcast(
                    chat_id, ChatMessageRead.model_validate(assistant), websocket
                )
    except WebSocketDisconnect:
        pass
    finally:
        # remove connections after disconnect, delete chat from mapping if no other peers
        peers = connections.get(chat_id)
        if peers is not None:
            peers.discard(websocket)
            if not peers:
                connections.pop(chat_id, None)
