import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ChatType } from "../types/chat";
import type { MessageType } from "../types/message";

export function sortByCreatedAt(a: MessageType, b: MessageType) {
    return Date.parse(a.created_at) - Date.parse(b.created_at);
}

export type CreateChatInput = {
    name: string;
    public: boolean;
};

export function selectPublicChats(chats?: ChatType[]) {
    return chats?.filter(chat => chat.public) ?? [];
}

export function selectTutorChats(chats?: ChatType[]) {
    return chats?.filter(chat => !chat.public) ?? [];
}

export function useClassroomChats(classroomId?: string) {
    return useQuery<ChatType[]>({
        queryKey: ["classroom", classroomId, "chats"],
        queryFn: async () => {
            const res = await fetch(`/api/classrooms/${classroomId}/chats`);
            if (!res.ok) throw new Error(`Request failed: ${res.status}`);
            return res.json();
        },
        enabled: !!classroomId,
    });
}

export function useClassroomChat(classroomId?: string, chatId?: string) {
    return useQuery<ChatType>({
        queryKey: ["classroom", classroomId, "chats", chatId],
        queryFn: async () => {
            const res = await fetch(`/api/chats/${chatId}`);
            if (!res.ok) throw new Error(`Request failed: ${res.status}`);
            return res.json();
        },
        enabled: !!classroomId && !!chatId,
    });
}

export function useClassroomChatMessages(classroomId?: string, chatId?: string) {
    return useQuery<MessageType[]>({
        queryKey: ["classroom", classroomId, "chats", chatId, "messages"],
        queryFn: async () => {
            const res = await fetch(`/api/chats/${chatId}/messages`);
            if (!res.ok) throw new Error(`Request failed: ${res.status}`);

            const messages: MessageType[] = await res.json();
            return messages.sort(sortByCreatedAt);
        },
        enabled: !!classroomId && !!chatId,
    });
}

export function useDeleteClassroomChat(classroomId?: string) {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async (chatId: string) => {
            const response = await fetch(`/api/chats/${chatId}`, {
                method: "DELETE",
            });

            if (!response.ok) {
                throw new Error(`Failed to delete chat with ID ${chatId}`);
            }
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["classroom", classroomId, "chats"] });
        }
    });
}

export function useCreateClassroomChat(classroomId?: string) {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async ({ name, public: isPublic }: CreateChatInput): Promise<ChatType> => {
            if (!classroomId) {
                throw new Error("Missing classroom ID");
            }

            const res = await fetch(`/api/classrooms/${classroomId}/chats`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({ name, public: isPublic }),
            });

            if (!res.ok) throw new Error(`Request failed: ${res.status}`);
            return res.json();
        },
        onSuccess: () => {
            queryClient.invalidateQueries({
                queryKey: ["classroom", classroomId, "chats"],
            });
        },
    });
}
