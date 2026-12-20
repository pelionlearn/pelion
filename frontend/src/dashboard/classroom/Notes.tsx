import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { useNavigate, useParams } from "react-router-dom";
import { useClassroomDocuments, useDeleteClassroomDocument, useUploadClassroomDocuments } from "../../hooks/useClassroomDocuments";

function Notes() {
    const { classroomId } = useParams();
    const navigate = useNavigate();

    const [dragging, setDragging] = useState(false);

    const { data: files, isLoading } = useClassroomDocuments(classroomId);

    const [openMenu, setOpenMenu] = useState<string | null>(null);

    const uploadFiles = useUploadClassroomDocuments(classroomId);
    const deleteFile = useDeleteClassroomDocument(classroomId);
    
    const menuRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        function handleClickOutside(e: MouseEvent) {
            if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
                setOpenMenu(null);
            }
        }

        document.addEventListener("mousedown", handleClickOutside);

        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
        };
    }, []);

    
    return (
        <motion.main
            className="flex-1 overflow-auto p-8"
            initial={{ opacity: 0, x: -50 }}
            animate={{ opacity: 1, x: 0 }}
        >
            <h1 className="text-4xl font-bold text-primary">Notes</h1>

            <div
                className={`
                    mt-8 flex h-64 w-full flex-col items-center justify-center
                    rounded-xl border-2 border-dashed transition
                    ${
                        dragging
                            ? "border-primary bg-tertiary/10"
                            : "border-dark hover:border-tertiary/50"
                    }
                `}
                onDragOver={e => {
                    e.preventDefault();
                    setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={e => {
                    e.preventDefault();
                    setDragging(false);
                    uploadFiles.reset(); // clear errors
                    uploadFiles.mutate(Array.from(e.dataTransfer.files));
                }}
            >
                {uploadFiles.isPending ? (
                    <>
                        <i className="fa-solid fa-spinner animate-spin text-4xl text-primary" />
                        <h2 className="mt-4 text-xl font-semibold">Uploading...</h2>
                    </>
                ) : (
                    <>
                        <i className="fa-solid fa-cloud-arrow-up text-4xl text-primary" />
                        <h2 className="mt-4 text-xl font-semibold">Drop your notes here</h2>
                        <p className="mt-2 text-text-secondary">Upload PDFs, images, text, markdown, or documents</p>

                        <label className="mt-5 cursor-pointer rounded-xl bg-primary px-5 py-2 font-medium text-black transition hover:opacity-80">
                            Browse Files
                            <input
                                type="file"
                                multiple
                                className="hidden"
                                accept=".pdf,.png,.jpg,.jpeg,.gif,.webp,.svg,.txt,.md,.markdown,.csv,.json,.xml,.yaml,.yml,.log,.doc,.docx"
                                onChange={e => {
                                    if (e.target.files) {
                                        uploadFiles.reset(); // clear errors
                                        uploadFiles.mutate(Array.from(e.target.files));
                                    }
                                    e.target.value = "";
                                }}
                            />
                        </label>
                    </>
                )}
            </div>

            {uploadFiles.isError && <p className="mt-3 text-sm text-red-500">{uploadFiles.error.message}</p>}

            <div className="mt-8">
                <h2 className="text-xl font-semibold mb-4">Recent Uploads</h2>

                <div ref={menuRef} className="flex flex-col gap-3">
                    {files && files?.length === 0 && (
                        <div className="flex items-center justify-center py-10 text-text-secondary">
                            <i className="fa-solid fa-file text-4xl mr-4" />
                            <span className="text-lg">No notes uploaded yet</span>
                        </div>
                    )}
                    {isLoading ? (
                        <div className="flex items-center justify-center py-10 text-text-secondary">
                            <i className="fa-solid fa-spinner animate-spin text-4xl mr-4" />
                            <span className="text-lg">Loading...</span>
                        </div>
                    ) : (
                        files?.map((doc, index) => (
                            <motion.div
                                key={doc.id}
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                transition={{
                                    delay: index * 0.05,
                                }}
                                onClick={() =>
                                    navigate(`/dashboard/classroom/${classroomId}/notes/${doc.id}`)
                                }
                                role="button"
                                tabIndex={0}
                                onKeyDown={e => {
                                    if (e.key === "Enter" || e.key === " ") {
                                        e.preventDefault();
                                        navigate(`/dashboard/classroom/${classroomId}/notes/${doc.id}`);
                                    }
                                }}
                                className="flex cursor-pointer items-center justify-between rounded-xl border border-dark bg-white/5 px-3 py-2 transition hover:border-primary/30 hover:bg-white/10"
                            >
                                <div className="flex flex-1 min-w-0 items-center justify-between">
                                    <div className="flex items-center gap-3 min-w-0">
                                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-secondary/20 text-secondary">
                                            <i className="fa-solid fa-file" />
                                        </div>

                                        <p className="truncate text-md">{doc.file_name}</p>
                                    </div>

                                    {/* <div className="hidden xl:flex items-center gap-4 text-sm text-text-secondary ml-3">
                                        <p>
                                            added {doc.date_added.toLocaleTimeString()},{" "}
                                            {doc.date_added.toLocaleDateString()}
                                        </p>

                                        <p className="w-20 text-right">{doc.size} MB</p>
                                    </div>

                                    <p className="text-sm text-text-secondary ml-3 xl:hidden">
                                        {doc.date_added.toLocaleDateString()}
                                    </p> */}
                                </div>

                                <div className="relative ml-3">
                                    <button
                                        onClick={e => {
                                            e.stopPropagation();
                                            setOpenMenu(openMenu === doc.id ? null : doc.id);
                                        }}
                                        className="rounded-xl p-2 text-text-secondary transition hover:bg-white/10 hover:text-primary"
                                    >
                                        <i className="fa-solid fa-ellipsis" />
                                    </button>

                                    {openMenu === doc.id && (
                                        <div
                                            onClick={e => e.stopPropagation()}
                                            className="absolute right-0 top-full z-20 mt-2 w-40 overflow-hidden rounded-xl border border-dark bg-background shadow-lg"
                                        >
                                            <a
                                                href={`/api/classrooms/${classroomId}/documents/${doc.id}/file`}
                                                download={doc.file_name}
                                                onClick={() => setOpenMenu(null)}
                                                className="flex items-center gap-3 px-4 py-3 text-sm transition hover:bg-white/10"
                                            >
                                                <i className="fa-solid fa-download w-4" />
                                                Download
                                            </a>

                                            <button
                                                onClick={() => {
                                                    setOpenMenu(null);
                                                    if (confirm(`Delete "${doc.file_name}"?`)) {
                                                        deleteFile.mutate(doc.id);
                                                    }
                                                }}
                                                disabled={deleteFile.isPending}
                                                className="flex w-full items-center cursor-pointer gap-3 px-4 py-3 text-sm text-error transition hover:bg-white/10 disabled:opacity-50"
                                            >
                                                <i className="fa-solid fa-trash w-4" />
                                                Delete
                                            </button>
                                        </div>
                                    )}
                                </div>
                            </motion.div>
                        ))
                    )}
                </div>
            </div>
        </motion.main>
    );
}

export default Notes;