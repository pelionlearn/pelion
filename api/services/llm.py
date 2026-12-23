import os
from functools import lru_cache
from uuid import UUID

from langchain_chroma import Chroma
from langchain_openai import ChatOpenAI
from pydantic import SecretStr

from exceptions.errors import ExternalServiceError
from services.file_storage import get_chroma_client, get_embeddings


@lru_cache
def get_llm_client() -> ChatOpenAI:
    return ChatOpenAI(
        model=os.environ["LLM_TAG"],
        base_url=os.environ["OPENROUTER_BASE_URL"],
        api_key=SecretStr(os.environ["OPENROUTER_API_KEY"]),
    )


async def get_llm_response(
    prev_messages: list[dict[str, str]],
    classroom_id: UUID,
    *,
    chroma_client=None,
    embeddings=None,
    llm_client=None,
) -> str:
    chroma_client = chroma_client or get_chroma_client()
    embeddings = embeddings or get_embeddings()
    llm_client = llm_client or get_llm_client()

    assert prev_messages and prev_messages[-1]["role"] == "user"
    user_message = prev_messages[-1]["content"]

    try:
        vectorstore = Chroma(
            client=chroma_client,
            collection_name=str(classroom_id),
            embedding_function=embeddings,
        )
        results = await vectorstore.asimilarity_search(user_message, k=5)
    except Exception as exc:
        raise ExternalServiceError("Search/index service unavailable") from exc

    rag_context = "\n".join(
        f'<source id="{result.metadata.get("source", "")}">\n{result.page_content}\n</source>\n'
        for result in results
    )
    prompt = f"[Retrieved Context]\n{rag_context}\n\n[User Query]\n{user_message}"

    messages = [*prev_messages[:-1], {"role": "user", "content": prompt}]
    response = await llm_client.ainvoke(messages)

    assert isinstance(response.content, str)
    return response.content
