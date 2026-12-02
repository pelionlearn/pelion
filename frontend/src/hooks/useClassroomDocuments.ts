import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { NoteType } from "../types/note";

export function useClassroomDocuments(classroomId?: string) {
    return useQuery<NoteType[]>({
        queryKey: ["classroom", classroomId, "documents"],
        queryFn: async () => {
            const res = await fetch(`/api/classrooms/${classroomId}/documents/`);

            if (!res.ok) {
                throw new Error(`Request failed: ${res.status}`);
            }

            return res.json();
        },
        enabled: !!classroomId,
    });
}


export function useUploadClassroomDocuments(classroomId?: string) {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async (files: File[]) => {
            if (!classroomId) throw new Error("No classroom selected");

            for (const file of files) {
                const formData = new FormData();
                formData.append("file", file);

                const response = await fetch(`/api/classrooms/${classroomId}/documents`, {
                    method: "POST",
                    body: formData,
                });

                if (!response.ok) {
                    throw new Error(`Failed to upload ${file.name}`);
                }
            }
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["classroom", classroomId, "documents"] });
        }
    });
}

export function useDeleteClassroomDocument(classroomId?: string) {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async (documentId: string) => {
            if (!classroomId) throw new Error("No classroom selected");

            const response = await fetch(`/api/classrooms/${classroomId}/documents/${documentId}`, {
                method: "DELETE",
            });

            if (!response.ok) {
                throw new Error(`Failed to delete document with ID ${documentId}`);
            }
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["classroom", classroomId, "documents"] });
        }
    });
}