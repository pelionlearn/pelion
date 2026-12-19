import { useState, type ChangeEvent } from "react";
import Navbar from "./Navbar.tsx";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "./auth.tsx";
import { useToast } from "./components/toast/toast.tsx";
import { useForgotPassword, useGoogleOAuth, useLogin } from "./hooks/useAuthMutations.ts";

function Login() {
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");

    const { setUser } = useAuth();
    const navigate = useNavigate();
    const toast = useToast();

    const loginMutation = useLogin();
    const forgotPasswordMutation = useForgotPassword();
    const googleMutation = useGoogleOAuth();

    function handleLogin(e: ChangeEvent<HTMLFormElement>) {
        e.preventDefault();
        loginMutation.mutate(
            { email: username, password },
            {
                onSuccess: user => {
                    toast.success("Logged In");
                    setUser(user);
                    navigate("/dashboard");
                },
                onError: error => {
                    toast.error(error.message);
                },
            }
        );
    }

    function handleLoginWithGoogle() {
        googleMutation.mutate(undefined, {
            onSuccess: authUrl => {
                window.location.href = authUrl;
            },
            onError: error => {
                toast.error(error.message);
            },
        });
    }

    function handleForgotPassword() {
        if (!username.trim()) {
            toast.error("Enter your email first");
            return;
        }

        forgotPasswordMutation.mutate(username, {
            onSuccess: () => {
                toast.success("Reset Password Email Sent: please check your email");
            },
            onError: error => {
                toast.error(error.message);
            },
        });
    }

    return (
        <div className="top-0 left-0 min-w-screen min-h-screen">
            <div className="relative z-10">
                <Navbar />
            </div>

            <div className="flex items-center justify-center px-6 mt-20">
                <div className="w-full max-w-md p-6 bg-background border border-dark rounded-2xl text-text">
                    <h2 className="text-2xl font-bold my-6 text-center">Log into Pelion</h2>
                    <form onSubmit={handleLogin} className="mb-4">
                        <div className="py-2">
                            <div className="relative">
                                <i
                                    className="fa-regular fa-envelope absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary"
                                    aria-hidden="true"
                                />
                                <input
                                    type="email"
                                    placeholder="Email"
                                    className="pl-10 px-3 py-2 w-full outline outline-dark rounded-lg"
                                    onChange={e => setUsername(e.target.value)}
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
                                    placeholder="Password"
                                    className="pl-10 px-3 py-2 w-full outline outline-dark rounded-lg"
                                    onChange={e => setPassword(e.target.value)}
                                    required
                                />
                            </div>
                        </div>
                        <div className="flex justify-center mt-2">
                            <button
                                type="submit"
                                disabled={loginMutation.isPending}
                                className="w-full py-3 bg-primary text-dark rounded-2xl cursor-pointer hover:-translate-y-0.5 transition-all duration-200 disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:translate-y-0"
                            >
                                {loginMutation.isPending ? "Logging in..." : "Login"}
                            </button>
                        </div>
                    </form>

                    <div className="flex justify-center mt-4 gap-4 mb-4">
                        <button
                            type="button"
                            onClick={handleForgotPassword}
                            disabled={forgotPasswordMutation.isPending}
                            className="w-full py-3 bg-background text-text rounded-2xl outline outline-dark cursor-pointer hover:-translate-y-0.5 transition-all duration-200 disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:translate-y-0"
                        >
                            {forgotPasswordMutation.isPending ? "Sending..." : "Forgot Password"}
                        </button>
                        <Link
                            to="/register"
                            className="w-full text-center py-3 bg-background text-text rounded-2xl outline outline-dark cursor-pointer hover:-translate-y-0.5 transition-all duration-200"
                        >
                            Register
                        </Link>
                    </div>

                    <hr className="border-dark" />

                    <div className="flex justify-center mt-4 gap-4">
                        <button
                            type="button"
                            onClick={handleLoginWithGoogle}
                            disabled={googleMutation.isPending}
                            className="w-full py-3 bg-background text-text rounded-2xl outline outline-dark cursor-pointer hover:-translate-y-0.5 transition-all duration-200 disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:translate-y-0"
                        >
                            <i className="fa-brands fa-google mr-2" />
                            {googleMutation.isPending ? "Redirecting..." : "Google"}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default Login;
