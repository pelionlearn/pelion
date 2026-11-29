import { useParams } from "react-router-dom";
import { useClassroom, useClassroomMembers } from "../../hooks/useClassroom";
import { motion } from "motion/react";

function Members() {
    const { classroomId } = useParams();
    
    const { data: members } = useClassroomMembers(classroomId);

    const { data: classroom } = useClassroom(classroomId);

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
        </motion.main>
    );
}

export default Members;