import { useEffect, useRef, useState, type FormEvent } from "react";
import { motion } from "motion/react";
import { useNavigate, useParams } from "react-router-dom";
import {
    useClassroomChats,
    useCreateClassroomChat,
    useDeleteClassroomChat,
    selectPublicChats,
} from "../../hooks/useClassroomChats";
import { useClassroom } from "../../hooks/useClassroom";
import { useAuth } from "../../auth";
import Popup from "../../components/popup/Popup";
import PopupHeader from "../../components/popup/PopupHeader";

function Chats() {
    const { classroomId } = useParams();
    const navigate = useNavigate();

    const { user } = useAuth();
    const { data: classroom } = useClassroom(classroomId);
    const isOwner = !!user && classroom?.owner === user.id;

    const { data: chats, isLoading } = useClassroomChats(classroomId);
    const publicChats = [...selectPublicChats(chats)].reverse();

    const createChat = useCreateClassroomChat(classroomId);
    const deleteChat = useDeleteClassroomChat(classroomId);
    const [createOpen, setCreateOpen] = useState(false);
    const [name, setName] = useState("");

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

    function openCreate() {
        createChat.reset();
        setName("");
        setCreateOpen(true);
    }

    function handleCreate(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        const trimmed = name.trim();
        if (!trimmed || createChat.isPending) return;

        createChat.mutate(
            { name: trimmed, public: true },
            {
                onSuccess: chat => {
                    setCreateOpen(false);
                    setName("");
                    navigate(`/dashboard/classroom/${classroomId}/chats/${chat.id}`);
                },
            }
        );
    }

    return (
        <motion.main
            className="flex-1 overflow-auto p-8"
            initial={{ opacity: 0, x: -50 }}
            animate={{ opacity: 1, x: 0 }}
        >
            <div className="flex max-w-3xl items-center justify-between">
                <h1 className="text-4xl font-bold text-primary">Class chats</h1>

                <button
                    onClick={openCreate}
                    className="cursor-pointer rounded-xl bg-primary px-4 py-2 font-medium text-black transition hover:opacity-90"
                >
                    <i className="fa-solid fa-plus mr-2" />
                    New chat
                </button>
            </div>

            <div ref={menuRef} className="mt-8 flex max-w-3xl flex-col gap-3">
                {isLoading ? (
                    <div className="flex items-center justify-center py-10 text-text-secondary">
                        <i className="fa-solid fa-spinner animate-spin text-4xl mr-4" />
                        <span className="text-lg">Loading...</span>
                    </div>
                ) : publicChats.length === 0 ? (
                    <div className="flex items-center text-text-secondary">
                        <span className="text-lg">No class chats yet</span>
                    </div>
                ) : (
                    publicChats.map(chat => (
                        <motion.div
                            key={chat.id}
                            className="flex items-center rounded-xl border border-dark bg-white/5 px-4 py-3 transition hover:border-primary/30 hover:bg-white/10"
                        >
                            <button
                                onClick={() =>
                                    navigate(`/dashboard/classroom/${classroomId}/chats/${chat.id}`)
                                }
                                className="flex flex-1 min-w-0 cursor-pointer items-center gap-3 text-left"
                            >
                                <i className="fa-solid fa-comments text-primary" />
                                <span className="truncate">{chat.name}</span>
                            </button>

                            {isOwner && (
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
                            )}
                        </motion.div>
                    ))
                )}
            </div>

            <Popup open={createOpen} onClose={() => setCreateOpen(false)}>
                <PopupHeader title="New class chat" onClose={() => setCreateOpen(false)} />

                <form onSubmit={handleCreate} className="flex flex-col gap-4">
                    <input
                        type="text"
                        value={name}
                        onChange={e => setName(e.target.value)}
                        placeholder="Chat name"
                        autoFocus
                        className="rounded-lg bg-dark p-3 text-sm outline-none focus:ring-2 focus:ring-primary/25"
                    />

                    {createChat.isError && (
                        <p className="text-sm text-red-500">Failed to create chat. Try again.</p>
                    )}

                    <button
                        type="submit"
                        disabled={createChat.isPending || !name.trim()}
                        className="cursor-pointer rounded-lg bg-primary p-3 font-medium text-black transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        {createChat.isPending ? "Creating..." : "Create chat"}
                    </button>
                </form>
            </Popup>
        </motion.main>
    );
}

export default Chats;
