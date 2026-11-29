import { useQuery } from "@tanstack/react-query";
import type { ClassroomType } from "../types/classroom";
import type { UserType } from "../types/user";

export function useClassroom(classroomId?: string) {
    return useQuery<ClassroomType>({
        queryKey: ["classroom", classroomId],
        queryFn: async () => {
            const res = await fetch(`/api/classrooms/${classroomId}`);
            if (!res.ok) throw new Error(`Request failed: ${res.status}`);
            return res.json();
        },
        enabled: !!classroomId,
    });
}

export function useClassroomMembers(classroomId?: string) {
    return useQuery<UserType[]>({
        queryKey: ["classroom", "classroomId", "users"],
        queryFn: async () => {
            const res = await fetch(`/api/classrooms/${classroomId}/users`);
            if (!res.ok) throw new Error(`Request failed: ${res.status}`);
            return res.json();
        },
        enabled: !!classroomId,
    });
}