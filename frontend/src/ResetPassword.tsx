import { useState, type ChangeEvent } from "react";
import { Link } from "react-router-dom";
import Navbar from "./Navbar.tsx";
import { useResetPassword } from "./hooks/useAuthMutations.ts";

export default function ResetPassword() {
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState(false);
    const token = new URLSearchParams(window.location.search).get("token");
    const resetMutation = useResetPassword();

    function handleReset(e: ChangeEvent<HTMLFormElement>) {
        e.preventDefault();
        if (!token || resetMutation.isPending) return;
        if (password !== confirmPassword) {
            setError("Passwords do not match.");
            return;
        }

        setError(null);
        resetMutation.mutate(
            { token, password },
            {
                onSuccess: () => {
                    setSuccess(true);
                },
                onError: err => {
                    setError(err.message);
                },
            }
        );
    }

    return (
        <div className="top-0 left-0 min-w-screen min-h-screen">
            <div className="relative z-10">
                <Navbar />
            </div>

            <div className="flex items-center justify-center px-6 mt-20">
                <div className="w-full max-w-md p-6 bg-background border border-dark rounded-2xl text-text">
                    <h2 className="text-2xl font-bold my-6 text-center">Reset password</h2>

                    {!token ? (
                        <div className="text-center">
                            <p className="mb-6 text-text-secondary">Invalid reset link.</p>
                            <Link
                                to="/login"
                                className="block w-full text-center py-3 bg-background text-text rounded-2xl outline outline-dark cursor-pointer hover:-translate-y-0.5 transition-all duration-200"
                            >
                                Back to Login
                            </Link>
                        </div>
                    ) : success ? (
                        <div className="text-center">
                            <p className="mb-6 whitespace-pre-line">
                                Your password has been reset.{"\n"}You can now log in to Pelion.
                            </p>
                            <Link
                                to="/login"
                                className="block w-full text-center py-3 bg-primary text-dark rounded-2xl cursor-pointer hover:-translate-y-0.5 transition-all duration-200"
                            >
                                Go to Login
                            </Link>
                        </div>
                    ) : (
                        <form onSubmit={handleReset} className="mb-2">
                            <div className="py-2">
                                <div className="relative">
                                    <i
                                        className="fa-solid fa-key absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary"
                                        aria-hidden="true"
                                    />
                                    <input
                                        type="password"
                                        placeholder="New password"
                                        className="pl-10 px-3 py-2 w-full outline outline-dark rounded-lg"
                                        value={password}
                                        onChange={e => setPassword(e.target.value)}
                                        required
                                    />
                                </div>
                            </div>
                            <div className="py-2">
                                <div className="relative">
                                    <i
                                        className="fa-solid fa-key absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary"
                                        aria-hidden="true"
                                    />
                                    <input
                                        type="password"
                                        placeholder="Confirm password"
                                        className="pl-10 px-3 py-2 w-full outline outline-dark rounded-lg"
                                        value={confirmPassword}
                                        onChange={e => setConfirmPassword(e.target.value)}
                                        required
                                    />
                                </div>
                            </div>

                            {error && <p className="text-error text-sm mt-2">{error}</p>}

                            <div className="flex justify-center mt-4">
                                <button
                                    type="submit"
                                    disabled={resetMutation.isPending}
                                    className="w-full py-3 bg-primary text-dark rounded-2xl cursor-pointer hover:-translate-y-0.5 transition-all duration-200 disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:translate-y-0"
                                >
                                    {resetMutation.isPending ? "Resetting..." : "Reset Password"}
                                </button>
                            </div>

                            <div className="flex justify-center mt-4">
                                <Link
                                    to="/login"
                                    className="w-full text-center py-3 bg-background text-text rounded-2xl outline outline-dark cursor-pointer hover:-translate-y-0.5 transition-all duration-200"
                                >
                                    Back to Login
                                </Link>
                            </div>
                        </form>
                    )}
                </div>
            </div>
        </div>
    );
}
