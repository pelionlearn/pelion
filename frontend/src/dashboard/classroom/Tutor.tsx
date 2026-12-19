
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { motion } from "motion/react";
import { useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../../auth";
import { useClassroomChats, useCreateClassroomChat, useDeleteClassroomChat, selectTutorChats } from "../../hooks/useClassroomChats";

function Tutor() {
    const navigate = useNavigate();
    const { classroomId } = useParams();
    const { user } = useAuth();

    const firstName = user?.name?.split(" ")[0];

    const [message, setMessage] = useState("");
    const createChat = useCreateClassroomChat(classroomId);
    const deleteChat = useDeleteClassroomChat(classroomId);
    const { data: chats } = useClassroomChats(classroomId);
    const tutorChats = [...selectTutorChats(chats)].reverse();

    const [openMenu, setOpenMenu] = useState<string | null>(null);

    const menuRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        function handleClickOutside(e: MouseEvent) {
            if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
                setOpenMenu(null);
            }
        }

        document.addEventListener("mousedown", handleClickOutside);

        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
        };
    }, []);

    function getGreeting() {
        const hour = new Date().getHours();
        if (hour < 12) return "Good morning";
        if (hour < 18) return "Good afternoon";
        return "Good evening";
    }

    function handleAsk() {
        const trimmed = message.trim();
        if (!trimmed || !classroomId || createChat.isPending) return;

        const name = trimmed.slice(0, 13) + (trimmed.length > 13 ? "…" : "");

        createChat.mutate({ name, public: false }, {
            onSuccess: (chat) => {
                navigate(`/dashboard/classroom/${classroomId}/tutor/${chat.id}`, {
                    state: { initialMessage: trimmed },
                });
            },
        });
    }

    function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
        if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            handleAsk();
        }
    }

    return (
        <motion.main
            className="flex-1 overflow-auto p-8 max-w-7xl"
            animate={{ opacity: [0, 1], x: [-50, 0] }}
        >
            <h1 className="text-4xl font-bold text-primary">
                {getGreeting()}{firstName ? `, ${firstName}` : ""}.
            </h1>

            <p className="mt-4">Ask anything about this class.</p>

            <div className="relative mt-8">
                <textarea
                    rows={3}
                    value={message}
                    onChange={e => setMessage(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Ask anything"
                    disabled={createChat.isPending}
                    className="w-full resize-none rounded-xl border border-dark bg-white/5 p-4 text-primary placeholder:text-text-secondary focus:outline-none focus:ring-2 focus:ring-primary/25 transition disabled:opacity-50"
                />

                <button
                    onClick={handleAsk}
                    disabled={createChat.isPending || !message.trim()}
                    className="absolute cursor-pointer bottom-4 right-2 rounded-lg bg-primary px-4 py-2 font-medium text-black transition hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                    {createChat.isPending ? "Asking..." : "Ask"}
                </button>
            </div>

            {createChat.isError && (
                <p className="mt-3 text-sm text-red-500">
                    Failed to start chat. Try again.
                </p>
            )}

            <div className="mt-12 max-w-2xl">
                <h2 className="text-xl font-semibold mb-4">Your tutor chats</h2>

                {tutorChats.length === 0 ? (
                    <p className="text-text-secondary">
                        No tutor chats yet. Ask something above to start one.
                    </p>
                ) : (
                    <div ref={menuRef} className="flex flex-col gap-3">
                        {tutorChats.map(chat => (
                            <motion.div
                                key={chat.id}
                                className="flex items-center rounded-xl border border-dark bg-white/5 px-4 py-3 transition hover:border-primary/30 hover:bg-white/10"
                            >
                                <button
                                    onClick={() =>
                                        navigate(
                                            `/dashboard/classroom/${classroomId}/tutor/${chat.id}`
                                        )
                                    }
                                    className="flex flex-1 min-w-0 cursor-pointer items-center gap-3 text-left"
                                >
                                    <i className="fa-solid fa-user-tie text-primary" />
                                    <span className="truncate">{chat.name}</span>
                                </button>

                                <div className="relative ml-3">
                                    <button
                                        onClick={e => {
                                            e.stopPropagation();
                                            setOpenMenu(openMenu === chat.id ? null : chat.id);
                                        }}
                                        className="rounded-xl p-2 text-text-secondary transition hover:bg-white/10 hover:text-primary"
                                    >
                                        <i className="fa-solid fa-ellipsis" />
                                    </button>

                                    {openMenu === chat.id && (
                                        <div className="absolute right-0 top-full z-20 mt-2 w-40 overflow-hidden rounded-xl border border-dark bg-background shadow-lg">
                                            <button
                                                onClick={() => {
                                                    setOpenMenu(null);
                                                    if (confirm(`Delete "${chat.name}"?`)) {
                                                        deleteChat.mutate(chat.id);
                                                    }
                                                }}
                                                disabled={deleteChat.isPending}
                                                className="flex w-full items-center cursor-pointer gap-3 px-4 py-3 text-sm text-error transition hover:bg-white/10 disabled:opacity-50"
                                            >
                                                <i className="fa-solid fa-trash w-4" />
                                                Delete chat
                                            </button>
                                        </div>
                                    )}
                                </div>
                            </motion.div>
                        ))}
                    </div>
                )}
            </div>
        </motion.main>
    );
}

export default Tutor;
