import { motion } from "motion/react";
import { useLocation, useParams } from "react-router-dom";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
    sortByCreatedAt,
    useClassroomChat,
    useClassroomChatMessages,
} from "../../hooks/useClassroomChats";
import type { MessageType } from "../../types/message";
import { useAuth } from "../../auth";

const emptyMessages: MessageType[] = [];

function Chat() {
    const initialLoad = useRef(true);
    const initialMessageSent = useRef(false);
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const { classroomId, chatId } = useParams<{ classroomId: string; chatId: string }>();
    const location = useLocation();

    const [userText, setUserText] = useState("");

    const { user } = useAuth();

    const { data: chat } = useClassroomChat(classroomId, chatId);

    // fetch messages
    const { data: chatMessages } = useClassroomChatMessages(classroomId, chatId);
    const messages = chatMessages ?? emptyMessages;

    const queryClient = useQueryClient();
    const socketRef = useRef<WebSocket | null>(null);

    const send = useCallback((content: string) => {
        const socket = socketRef.current;
        if (!socket) return;

        const frame = JSON.stringify({ content });

        if (socket.readyState === WebSocket.OPEN) {
            socket.send(frame);
            return;
        }

        // initial message can arrive before the handshake finishes, this will send it once the handshakes done
        socket.addEventListener("open", () => socket.send(frame), { once: true });
    }, []);

    const messagesLoaded = chatMessages !== undefined;

    // connect to ws, update messages query cache when new messages come in
    useEffect(() => {
        if (!classroomId || !chatId || !messagesLoaded) return;

        const messagesKey = ["classroom", classroomId, "chats", chatId, "messages"];
        const protocol = window.location.protocol === "https:" ? "wss:" : "ws:"; // secure websockets if on secure http
        const socket = new WebSocket(`${protocol}//${window.location.host}/api/chats/${chatId}/ws`);
        socketRef.current = socket;

        socket.onmessage = event => {
            const message = JSON.parse(event.data) as MessageType;

            queryClient.setQueryData<MessageType[]>(messagesKey, current => {
                if (!current) return [message];
                if (current.some(existing => existing.id === message.id)) return current;
                return [...current, message].sort(sortByCreatedAt);
            });
        };

        return () => {
            socket.close();
            socketRef.current = null;
            // invalidate cache so it refetches on the next mount
            queryClient.invalidateQueries({ queryKey: messagesKey });
        };
    }, [classroomId, chatId, messagesLoaded, queryClient]);

    useEffect(() => {
        initialLoad.current = true;
        initialMessageSent.current = false;
    }, [classroomId, chatId]);

    useEffect(() => {
        if (!chatMessages) return;

        const initialMessage = (location.state as { initialMessage?: string } | null)
            ?.initialMessage;

        if (initialMessage && !initialMessageSent.current) {
            initialMessageSent.current = true;
            send(initialMessage);
            window.history.replaceState({}, "");
        }
    }, [chatMessages, send]);

    const handleSend = (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        if (userText == "" || !socketRef.current) return;

        const message = userText;
        setUserText("");
        send(message);
    };

    // auto scroll when a new message appears
    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({
            behavior: initialLoad.current ? "instant" : "smooth",
        });

        initialLoad.current = false;
    }, [messages]);

    return (
        <motion.main
            key={chatId}
            className="flex-1 flex flex-col min-h-0"
            initial={{ opacity: 0, x: -50 }}
            animate={{ opacity: 1, x: 0 }}
        >
            <div className="px-8 pt-6 pb-5 border-b border-white/10">
                <div className="flex items-center gap-3">
                    <h2 className="text-primary text-xl font-semibold">{chat?.name || chatId}</h2>

                    {chat && (
                        <span className="rounded-md bg-dark px-2 py-0.5 text-xs font-medium text-primary">
                            {chat.public ? "Public" : "Tutor"}
                        </span>
                    )}
                </div>

                <p className="text-sm mt-1 text-primary">Pelion · You</p>
            </div>

            <div className="flex-1 overflow-y-auto px-8 py-6 space-y-5">
                {messages
                    .filter(msg => msg.role != "rag")
                    .map(msg => (
                        <div
                            key={msg.id}
                            className={`flex ${msg.sender_id == user?.id ? "justify-end" : "justify-start"}`}
                        >
                            <div
                                className={`max-w-[70%] flex flex-col ${
                                    msg.sender_id == user?.id ? "items-end" : "items-start"
                                }`}
                            >
                                <span className="text-sm text-tertiary mb-2 ml-1">
                                    {msg.role} - {msg.created_at}{" "}
                                    {/* TODO: replace role with username if role is user, format date better */}
                                </span>

                                <div
                                    className={`px-4 py-3 rounded-xl ${
                                        msg.sender_id == user?.id
                                            ? "bg-primary text-black rounded-br-xs"
                                            : "bg-dark text-text rounded-bl-xs"
                                    }`}
                                >
                                    <p className="text-md leading-relaxed whitespace-pre-wrap wrap-break-word">
                                        {msg.content}
                                    </p>
                                </div>
                            </div>
                        </div>
                    ))}
                <div ref={messagesEndRef} />
            </div>

            <div className="px-8 pb-6 pt-3 text-lg">
                <form
                    className="flex items-center gap-3 border border-white/10 rounded-2xl px-4 py-3"
                    onSubmit={handleSend}
                >
                    <input
                        type="text"
                        placeholder="Type a message..."
                        className="text-md flex-1 bg-transparent outline-none text-primary placeholder:text-primary/25"
                        value={userText}
                        onChange={e => setUserText(e.target.value)}
                    />

                    <button
                        type="submit"
                        className="text-md cursor-pointer px-2 py-1 rounded-xl text-primary hover:opacity-70 hover:bg-primary/25 transition-opacity"
                    >
                        <i className="fa-solid fa-arrow-right-long" />
                    </button>
                </form>
            </div>
        </motion.main>
    );
}

export default Chat;
