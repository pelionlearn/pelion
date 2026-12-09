import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";

export default function RedeemInvitation() {
    const [status, setStatus] = useState<string>("Accepting invitation...");
    const { invitation_id } = useParams<{ invitation_id: string }>();
    const redeemed = useRef(false);

    useEffect(() => {
        if (!invitation_id || redeemed.current) return;

        redeemed.current = true;

        async function redeem() {
            try {
                const response = await fetch(`/api/invitations/${invitation_id}/redeem`, {
                    method: "POST",
                    credentials: "include",
                }); // returns classroom_id of invitation

                if (!response.ok) {
                    setStatus("Invitation expired or invalid");
                    return;
                }

                setStatus("Invitation accepted!");
            } catch {
                setStatus("Something went wrong.");
            }
        }
        redeem();
    }, [invitation_id]);

    return (
        <div>
            <div className="fixed -z-10 bg-background top-0 left-0 w-screen h-screen flex flex-col items-center"></div>
            <div className="relative z-10">
                <h1 className="text-text font-arvo text-xl md:text-xl p-20 text-center whitespace-pre-line">
                    {status}
                </h1>
            </div>
        </div>
    );
}
