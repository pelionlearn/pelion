import React from "react";
import ReactDOM from "react-dom/client";
import { createBrowserRouter, Navigate, RouterProvider } from "react-router-dom";

import "./index.css";
import Home from "./Home.tsx";
import About from "./About.tsx";
import Contact from "./Contact.tsx";
import Login from "./Login.tsx";
import Dashboard from "./dashboard/Dashboard.tsx";
import Classroom from "./dashboard/classroom/Classroom.tsx";
import Tutor from "./dashboard/classroom/Tutor.tsx";
import Notes from "./dashboard/classroom/Notes.tsx";
import Chat from "./components/Chat.tsx";
import Chats from "./dashboard/classroom/Chats.tsx";
import ClassroomPageNotFound from "./dashboard/classroom/ClassroomPageNotFound.tsx";
import NotFound from "./NotFound.tsx";
import Register from "./Register.tsx";
import { AuthProvider } from "./auth.tsx";
import { ToastProvider } from "./components/toast/toast.tsx";
import ProtectedRoute from "./ProtectedRoute.tsx";
import GuestRoute from "./GuestRoute.tsx";
import VerifyEmail from "./VerifyEmail.tsx";
import ResetPassword from "./ResetPassword.tsx";
import { queryClient } from "./query-client.ts";
import { QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import Members from "./dashboard/classroom/Members.tsx";
import DocumentViewer from "./dashboard/classroom/DocumentViewer.tsx";
import RedeemInvitation from "./RedeemInvitation.tsx";

const router = createBrowserRouter([
    {
        path: "/",
        element: <Home />,
    },
    {
        path: "/about",
        element: <About />,
    },
    {
        path: "/contact",
        element: <Contact />,
    },
    {
        element: <GuestRoute />,
        children: [
            {
                path: "/login",
                element: <Login />,
            },
            {
                path: "/register",
                element: <Register />,
            },
        ],
    },
    {
        element: <ProtectedRoute />,
        children: [
            {
                path: "/dashboard",
                element: <Dashboard />,
            },
            {
                path: "/dashboard/classroom/:classroomId",
                element: <Classroom />,
                children: [
                    {
                        index: true,
                        element: <Navigate to="tutor" replace />,
                    },
                    {
                        path: "tutor",
                        element: <Tutor />,
                    },
                    {
                        path: "tutor/:chatId",
                        element: <Chat />,
                    },
                    {
                        path: "chats",
                        element: <Chats />,
                    },
                    {
                        path: "chats/:chatId",
                        element: <Chat />,
                    },
                    {
                        path: "notes",
                        element: <Notes />,
                    },
                    {
                        path: "notes/:documentId",
                        element: <DocumentViewer />,
                    },
                    {
                        path: "chat/:chatId",
                        element: <Chat />,
                    },
                    {
                        path: "members",
                        element: <Members />,
                    },
                    {
                        path: "quizzes",
                        element: <ClassroomPageNotFound />,
                    },
                ],
            },
            {
                path: "/invitations/:invitation_id",
                element: <RedeemInvitation />,
            },
        ],
    },
    {
        path: "/verify-email",
        element: <VerifyEmail />,
    },
    {
        path: "/reset-password",
        element: <ResetPassword />,
    },
    {
        path: "*",
        element: <NotFound />,
    },
]);

ReactDOM.createRoot(document.getElementById("root")!).render(
    <React.StrictMode>
        <QueryClientProvider client={queryClient}>
            <ToastProvider>
                <AuthProvider>
                    <RouterProvider router={router} />
                </AuthProvider>
            </ToastProvider>

            <ReactQueryDevtools initialIsOpen={false} />
        </QueryClientProvider>
    </React.StrictMode>
);
