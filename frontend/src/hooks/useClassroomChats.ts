import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ChatType } from "../types/chat";

export type Message = {
    id: string;
    chat_id: string;
    role: string;
    content: string;
    created_at: string;
};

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
    return useQuery<Message[]>({
        queryKey: ["classroom", classroomId, "chats", chatId, "messages"],
        queryFn: async () => {
            const res = await fetch(`/api/chats/${chatId}/messages`);
            if (!res.ok) throw new Error(`Request failed: ${res.status}`);
            return res.json();
        },
        enabled: !!classroomId && !!chatId,
    });
}

export function useSendClassroomChatMessage(classroomId?: string, chatId?: string) {
    const messagesKey = ["classroom", classroomId, "chats", chatId, "messages"];
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async (message: string): Promise<Message> => {
            if (!classroomId || !chatId) {
                throw new Error("Missing classroom or chat ID");
            }

            const res = await fetch(
                `/api/classrooms/${classroomId}/chats/${chatId}/messages`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({ content: message }),
                }
            );

            if (!res.ok) throw new Error(`Request failed: ${res.status}`);
            return res.json();
        },

        onMutate: async (message) => {
            await queryClient.cancelQueries({ queryKey: messagesKey });

            const previousMessages = queryClient.getQueryData<Message[]>(messagesKey);

            const userMessage: Message = {
                id: `temp-${Date.now()}`,
                chat_id: chatId!,
                role: "user",
                content: message,
                created_at: new Date().toISOString(),
            };

            queryClient.setQueryData<Message[]>(
                messagesKey,
                (old) => [...(old ?? []), userMessage]
            );

            return { previousMessages, tempId: userMessage.id };
        },

        onSuccess: (response) => {
            queryClient.setQueryData<Message[]>(
                messagesKey,
                (old) => [...(old ?? []), response]
            );
        },

        onError: (_error, _message, context) => {
            queryClient.setQueryData(messagesKey, context?.previousMessages);
        },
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
        }
    });
}