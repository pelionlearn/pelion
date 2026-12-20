import { useUser } from "../hooks/useUsers";
import type { MessageType } from "../types/message";
import type { UserType } from "../types/user";
import Markdown from "./Markdown";

type MessageProps = {
    msg: MessageType;
    currentUser: UserType | null;
};

function Message({ msg, currentUser }: MessageProps) {
    const isOwnMessage = msg.sender_id === currentUser?.id;

    // fetch sender data
    const { data: sender } = useUser(
        msg.role === "user" && !isOwnMessage ? msg.sender_id : undefined
    );

    // decide sender name based on role and name
    const sender_name =
        msg.role === "assistant"
            ? "Tutor"
            : isOwnMessage
              ? currentUser.name
              : (sender?.name ?? "Unknown");

    return (
        <div key={msg.id} className={`flex ${isOwnMessage ? "justify-end" : "justify-start"}`}>
            <div
                className={`max-w-[70%] flex flex-col ${
                    isOwnMessage ? "items-end" : "items-start"
                }`}
            >
                <span className="text-sm text-tertiary mb-2 ml-1">
                    {sender_name} - {msg.created_at}{" "}
                </span>

                <div
                    className={`px-4 py-3 rounded-xl ${
                        isOwnMessage
                            ? "bg-primary text-black rounded-br-xs"
                            : "bg-dark text-text rounded-bl-xs"
                    }`}
                >
                    {/* TODO: render user messages with markdown, but needs remark-breaks, otherwise \n will render inline */}
                    {msg.role === "assistant" ? (
                        <Markdown className="text-md leading-relaxed wrap-break-word">
                            {msg.content}
                        </Markdown>
                    ) : (
                        <p className="text-md leading-relaxed whitespace-pre-wrap wrap-break-word">
                            {msg.content}
                        </p>
                    )}
                </div>
            </div>
        </div>
    );
}

export default Message;
