import { useQuery } from "@tanstack/react-query";
import type { UserType } from "../types/user";

export function useUser(userId?: string) {
    return useQuery<UserType>({
        queryKey: ["user", userId],
        queryFn: async () => {
            const res = await fetch(`/api/users/${userId}`);
            if (!res.ok) throw new Error(`Request failed: ${res.status}`);
            return res.json();
        },
        enabled: !!userId,
    });
}
