import { useMutation } from "@tanstack/react-query";
import type { UserType } from "../types/user";

export function useLogin() {
    return useMutation({
        mutationFn: async ({ email, password }: { email: string; password: string }) => {
            const body = new URLSearchParams();
            body.append("username", email);
            body.append("password", password);

            const response = await fetch("/api/auth/login", {
                method: "POST",
                headers: {
                    "Content-Type": "application/x-www-form-urlencoded",
                },
                body,
            });

            if (response.status === 400) {
                throw new Error("Invalid Credentials");
            }
            if (!response.ok) {
                throw new Error("Login failed");
            }

            const meResponse = await fetch("/api/users/me");
            if (!meResponse.ok) {
                throw new Error("Login failed");
            }
            return (await meResponse.json()) as UserType;
        },
    });
}

export function useRegister() {
    return useMutation({
        mutationFn: async ({
            email,
            name,
            password,
        }: {
            email: string;
            name: string;
            password: string;
        }) => {
            const response = await fetch("/api/auth/register", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({ email, name, password }),
            });

            if (response.status === 400) {
                throw new Error("User already exists with this email");
            }
            if (!response.ok) {
                throw new Error("Registration failed");
            }

            const verifyResponse = await fetch("/api/auth/request-verify-token", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({ email }),
            });

            if (!verifyResponse.ok) {
                throw new Error("Account created, but verification email could not be sent");
            }
        },
    });
}

export function useForgotPassword() {
    return useMutation({
        mutationFn: async (email: string) => {
            const response = await fetch("/api/auth/forgot-password", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({ email }),
            });

            if (!response.ok) {
                throw new Error("Could not send reset email");
            }
        },
    });
}

export function useResetPassword() {
    return useMutation({
        mutationFn: async ({ token, password }: { token: string; password: string }) => {
            const response = await fetch("/api/auth/reset-password", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({ token, password }),
            });

            if (!response.ok) {
                throw new Error("Reset failed. The link may be invalid or expired.");
            }
        },
    });
}

export function useGoogleOAuth() {
    return useMutation({
        mutationFn: async () => {
            const response = await fetch("/api/auth/google/authorize");
            if (!response.ok) {
                throw new Error("Failed to initialize Google authentication");
            }
            const data = await response.json();
            return new URL(data.authorization_url, window.location.origin).toString();
        },
    });
}
