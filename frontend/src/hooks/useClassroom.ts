import { useQuery } from "@tanstack/react-query";
import type { ClassroomType } from "../types/classroom";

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