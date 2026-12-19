import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ClassroomType } from "../types/classroom";
import { useAuth } from "../auth";

export function useMyClassrooms() {
    const { user } = useAuth();
    return useQuery<ClassroomType[]>({
        queryKey: ["users", "me", "classrooms"],
        queryFn: async () => {
            const res = await fetch("/api/users/me/classrooms");
            if (!res.ok) throw new Error(`Request failed: ${res.status}`);
            return res.json();
        },
        enabled: !!user,
    });
}

export function useDeleteClassroom() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async (classroomId: string) => {
            const res = await fetch(`/api/classrooms/${classroomId}`, {
                method: "DELETE",
            });

            if (!res.ok) throw new Error(`Request failed: ${res.status}`);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["users", "me", "classrooms"] });
        }
    });
}

export function useLeaveClassroom() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async (classroomId: string) => {
            const res = await fetch(`/api/classrooms/${classroomId}/users/me`, {
                method: "DELETE",
            });

            if (!res.ok) throw new Error(`Request failed: ${res.status}`);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["users", "me", "classrooms"] });
        }
    });
}

export function useCreateClassroom() {
    const { user } = useAuth();
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async (classroom: { name: string; color: string }) => {
            if (!user) {
                throw new Error("User not authenticated");
            }
            
            const res = await fetch("/api/classrooms", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(classroom),
            });

            if (!res.ok) throw new Error(`Request failed: ${res.status}`);
            return res.json();
        },
        onSuccess: async () => {
            queryClient.invalidateQueries({ queryKey: ["users", "me", "classrooms"] });
        }          
    });
}