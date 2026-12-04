from fastapi import APIRouter, Depends, WebSocket, WebSocketDisconnect
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from auth.authorization import require_chat_member, require_classroom_member, require_ws_chat_member
from auth.authentication import current_active_user, get_ws_user
from db import repositories
from db.database import get_db
from db.models import User
from schemas.chats import ChatMessageRead

router = APIRouter(prefix="/classrooms/{classroom_id}/chats", tags=["Chats WebSockets"])

# map chat_id to ws connections
connections: dict[UUID, set[WebSocket]] = {}

@router.websocket("/{chat_id}/ws")
async def chat_ws(
    websocket: WebSocket,
    classroom_id: UUID,
    chat_id: UUID,
    user: User = Depends(get_ws_user),
    _: None = Depends(require_ws_chat_member),
    db: AsyncSession = Depends(get_db)
):
    await websocket.accept()

    connections.setdefault(chat_id, set()).add(websocket)

    try:
        while True:
            data = await websocket.receive_json()
            content = data["content"]

            message = await repositories.chats.create_message(
                db, chat_id, user.id, "user", content
            )
            await db.commit()

            serialized_message = ChatMessageRead.model_validate(message).model_dump(mode="json")

            for conn in connections[chat_id]:
                if conn != websocket:
                    await conn.send_json(serialized_message)

    except WebSocketDisconnect:
        connections[chat_id].discard(websocket)
        if not connections[chat_id]:
            del connections[chat_id]