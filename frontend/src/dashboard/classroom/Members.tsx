import { useParams } from "react-router-dom";
import { useClassroom, useClassroomMembers, useCreateInvitation } from "../../hooks/useClassroom";
import { motion } from "motion/react";
import { useState } from "react";
import Popup from "../../components/popup/Popup";

function Members() {
    const { classroomId } = useParams();

    const { data: members } = useClassroomMembers(classroomId);

    const { data: classroom } = useClassroom(classroomId);

    const invitation = useCreateInvitation(classroomId);
    const [invitationOpen, setInvitationOpen] = useState(false);
    const [invitationLink, setInvitationLink] = useState("");

    function getInvitation() {
        if (!classroomId) return;

        invitation.mutate(undefined, {
            onSuccess: invitationId => {
                setInvitationLink(`${window.location.origin}/invitations/${invitationId}`);
                setInvitationOpen(true);
            },
        });
    }

    return (
        <motion.main
            className="flex-1 overflow-auto p-8"
            initial={{ opacity: 0, x: -50 }}
            animate={{ opacity: 1, x: 0 }}
        >
            <h1 className="text-4xl font-bold text-primary mb-8">Members</h1>

            {members &&
                [...members].reverse().map(member => (
                    <motion.div
                        key={member.id}
                        className="flex gap-6 items-center px-4 py-4 rounded-xl hover:text-primary hover:bg-dark"
                    >
                        <span className="font-medium">{member.name}</span>
                        <span className="text-gray-400">{member.email}</span>
                        {member.id === classroom?.owner && (
                            <i className="fa-solid fa-crown" title="Classroom owner" />
                        )}
                    </motion.div>
                ))}

            <motion.button
                className="rounded-xl px-4 py-2 bg-primary text-black cursor-pointer"
                onClick={getInvitation}
                disabled={invitation.isPending}
            >
                Add Member
            </motion.button>

            <Popup open={invitationOpen} onClose={() => setInvitationOpen(false)}>
                <h2 className="text-xl font-bold mb-2">Invite members</h2>

                <p className="text-gray-400 mb-4">
                    Share this link with someone to invite them to your classroom.
                </p>

                <div className="flex gap-2 items-center">
                    <input
                        type="text"
                        readOnly
                        value={invitationLink}
                        className="min-w-0 flex-1 rounded-lg bg-dark p-3 text-sm"
                    />

                    <button
                        onClick={() => navigator.clipboard.writeText(invitationLink)}
                        className="rounded-lg bg-primary px-4 py-3 text-black"
                    >
                        <i className="fa-solid fa-copy" />
                    </button>
                </div>

                <button
                    onClick={() => setInvitationOpen(false)}
                    className="mt-6 w-full rounded-lg bg-dark p-3"
                >
                    Close
                </button>
            </Popup>
        </motion.main>
    );
}

export default Members;
