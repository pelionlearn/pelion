from uuid import UUID

from fastapi import APIRouter, Depends, WebSocket, WebSocketDisconnect
from sqlalchemy.ext.asyncio import AsyncSession

from auth.authentication import get_ws_user
from auth.authorization import require_ws_chat_member
from db import repositories
from db.database import get_db
from db.models import User
from schemas.chats import ChatMessageCreate, ChatMessageRead

router = APIRouter(tags=["Chats WebSockets"])

# map chat_id to ws connections
# TODO: in process only, move to redis later
connections: dict[UUID, set[WebSocket]] = {}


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

            message = await repositories.chats.create_message(
                db, chat_id, user.id, "user", payload.content
            )
            await db.commit()  # need to commit, otherwise just flushes and ws never commits messages to db until after disconnect

            serialized_message = ChatMessageRead.model_validate(message).model_dump(
                mode="json"
            )

            for conn in list(connections.get(chat_id, ())):
                try:
                    await conn.send_json(serialized_message)
                except Exception:
                    connections.get(chat_id, set()).discard(conn)
                    if conn is websocket:
                        return
    except WebSocketDisconnect:
        pass
    finally:
        # remove connections after disconnect, delete chat from mapping if no other peers
        peers = connections.get(chat_id)
        if peers is not None:
            peers.discard(websocket)
            if not peers:
                connections.pop(chat_id, None)
