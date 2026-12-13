from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.deps import audit, get_current_user, get_owned_or_404
from app.core.rate_limit import rate_limit
from app.database.session import get_db
from app.models.models import ChatbotConversation, ChatbotMessage, User
from app.schemas.schemas import (
    ChatIn, ConversationDetailOut, ConversationOut, MessageOut,
)
from app.services.assistant import get_reply

router = APIRouter(prefix="/assistant", tags=["assistant"])


@router.post("/chat", dependencies=[Depends(rate_limit(60))])
def chat(payload: ChatIn, db: Session = Depends(get_db),
         user: User = Depends(get_current_user)):
    if payload.conversation_id is not None:
        conversation = get_owned_or_404(
            db, ChatbotConversation, payload.conversation_id, user, "Conversation"
        )
    else:
        conversation = ChatbotConversation(
            user_id=user.id, title=payload.message[:80], language=payload.language
        )
        db.add(conversation)
        db.flush()

    history = [
        {"role": message.role, "content": message.content}
        for message in conversation.messages
        if message.role in ("user", "assistant")
    ]
    reply, source = get_reply(payload.message, payload.language, history)
    db.add(ChatbotMessage(conversation_id=conversation.id, role="user",
                          content=payload.message))
    db.add(ChatbotMessage(conversation_id=conversation.id, role="assistant",
                          content=reply))
    audit(db, user.id, "chat", "chatbot_conversation", conversation.id)
    db.commit()
    return {
        "conversation_id": conversation.id,
        "reply": reply,
        "language": payload.language,
        "source": source,
    }


@router.get("/conversations", response_model=list[ConversationOut])
def list_conversations(db: Session = Depends(get_db),
                       user: User = Depends(get_current_user)):
    return db.scalars(
        select(ChatbotConversation)
        .where(ChatbotConversation.user_id == user.id)
        .order_by(ChatbotConversation.id.desc())
    ).all()


@router.get("/conversations/{conversation_id}", response_model=ConversationDetailOut)
def get_conversation(conversation_id: int, db: Session = Depends(get_db),
                     user: User = Depends(get_current_user)):
    return get_owned_or_404(
        db, ChatbotConversation, conversation_id, user, "Conversation"
    )


@router.delete("/conversations/{conversation_id}", response_model=MessageOut)
def delete_conversation(conversation_id: int, db: Session = Depends(get_db),
                        user: User = Depends(get_current_user)):
    conversation = get_owned_or_404(
        db, ChatbotConversation, conversation_id, user, "Conversation"
    )
    audit(db, user.id, "delete", "chatbot_conversation", conversation.id)
    db.delete(conversation)
    db.commit()
    return MessageOut(message="Conversation deleted successfully.")
