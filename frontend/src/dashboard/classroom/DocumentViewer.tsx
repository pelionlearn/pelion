import { useEffect, useRef, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Document, Page, pdfjs } from "react-pdf";
import mammoth from "mammoth";
import DOMPurify from "dompurify";
import { useClassroomDocuments } from "../../hooks/useClassroomDocuments";
import Markdown from "../../components/Markdown";

import "react-pdf/dist/Page/AnnotationLayer.css";
import "react-pdf/dist/Page/TextLayer.css";

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    "pdfjs-dist/build/pdf.worker.min.mjs",
    import.meta.url
).toString();

const TEXT_EXTS = new Set([
    "txt",
    "md",
    "markdown",
    "csv",
    "tsv",
    "json",
    "xml",
    "yaml",
    "yml",
    "log",
]);

function extOf(name: string) {
    return name.split(".").pop()?.toLowerCase() ?? "";
}

function kindOf(contentType: string | null | undefined, name: string) {
    const type = (contentType ?? "").toLowerCase();
    const ext = extOf(name);

    if (type === "application/pdf" || ext === "pdf") return "pdf";
    if (
        type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
        ext === "docx"
    )
        return "docx";
    if (
        type.startsWith("image/") ||
        ["png", "jpg", "jpeg", "gif", "webp", "svg", "bmp", "avif"].includes(ext)
    )
        return "image";
    if (ext === "md" || ext === "markdown" || type === "text/markdown") return "markdown";
    if (type.startsWith("text/") || TEXT_EXTS.has(ext)) return "text";
    return "unsupported";
}

function DocumentViewerPage() {
    const { classroomId, documentId } = useParams();
    const navigate = useNavigate();

    const { data: files, isLoading } = useClassroomDocuments(classroomId);

    const [numPages, setNumPages] = useState<number>(0);
    const [containerWidth, setContainerWidth] = useState<number>(0);
    const [loadError, setLoadError] = useState<string | null>(null);

    const [textContent, setTextContent] = useState("");
    const [contentLoading, setContentLoading] = useState(false);

    const containerRef = useRef<HTMLDivElement>(null);

    const backToNotes = () => navigate(`/dashboard/classroom/${classroomId}/notes`);

    const file = files?.find(doc => doc.id === documentId);
    const kind = file ? kindOf(file.content_type, file.file_name) : "unsupported";
    const fileUrl = file ? `/api/classrooms/${classroomId}/documents/${file.id}/file` : null;

    // track the available width so PDF pages resize with the viewer
    useEffect(() => {
        const container = containerRef.current;
        if (!container) return;

        const observer = new ResizeObserver(entries => {
            setContainerWidth(entries[0].contentRect.width);
        });

        observer.observe(container);
        return () => observer.disconnect();
    }, [isLoading, file?.id]);

    // load text-based formats (txt/markdown/docx->html stored as textContent)
    useEffect(() => {
        if (!fileUrl || (kind !== "docx" && kind !== "text" && kind !== "markdown")) return;

        let cancelled = false;

        async function loadDocument() {
            setContentLoading(true);
            setLoadError(null);
            setTextContent("");

            try {
                const response = await fetch(fileUrl!);
                if (!response.ok) throw new Error("Failed to load document.");

                if (kind === "docx") {
                    const arrayBuffer = await response.arrayBuffer();
                    const result = await mammoth.convertToHtml({ arrayBuffer });
                    if (!cancelled) setTextContent(DOMPurify.sanitize(result.value));
                } else {
                    const text = await response.text();
                    if (!cancelled) setTextContent(text);
                }
            } catch (error) {
                if (!cancelled) {
                    setLoadError(
                        error instanceof Error ? error.message : "Failed to load document."
                    );
                }
            } finally {
                if (!cancelled) setContentLoading(false);
            }
        }

        loadDocument();
        return () => {
            cancelled = true;
        };
    }, [fileUrl, kind]);

    if (isLoading) {
        return (
            <main className="flex flex-1 items-center justify-center">
                <i className="fa-solid fa-spinner animate-spin text-3xl text-primary" />
            </main>
        );
    }

    if (!file) {
        return (
            <main className="flex flex-1 flex-col items-center justify-center gap-4">
                <i className="fa-solid fa-file-circle-exclamation text-4xl text-text-secondary" />
                <p className="text-text-secondary">Document not found.</p>

                <button
                    onClick={backToNotes}
                    className="rounded-xl bg-primary px-4 py-2 font-medium text-black"
                >
                    Back to Notes
                </button>
            </main>
        );
    }

    const pageWidth = Math.max(300, Math.min(containerWidth - 32, 900));

    function onDocumentLoadSuccess({ numPages }: { numPages: number }) {
        setNumPages(numPages);
        setLoadError(null);
    }

    return (
        <main className="flex min-h-0 flex-1 flex-col overflow-hidden p-5 md:p-8">
            {/* Header */}
            <div className="mb-6 flex shrink-0 items-center gap-4">
                <button
                    onClick={backToNotes}
                    aria-label="Back to notes"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-dark text-text-secondary transition hover:border-primary/40 hover:bg-white/5 hover:text-primary"
                >
                    <i className="fa-solid fa-arrow-left" />
                </button>

                <div className="min-w-0 flex-1">
                    <h1 className="truncate text-xl font-bold text-primary md:text-2xl">
                        {file.file_name}
                    </h1>
                </div>

                <a
                    href={fileUrl!}
                    download={file.file_name}
                    className="flex h-10 shrink-0 items-center gap-2 rounded-xl border border-dark px-3 text-sm font-medium text-text-secondary transition hover:border-primary/40 hover:bg-white/5 hover:text-primary md:px-4"
                >
                    <i className="fa-solid fa-download" />
                    <span className="hidden sm:inline">Download</span>
                </a>
            </div>

            {/* Viewer */}
            <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-dark bg-white/[0.025]">
                <div
                    ref={containerRef}
                    className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden bg-[#17191f] p-4"
                >
                    {kind === "pdf" ? (
                        <Document
                            key={file.id}
                            file={fileUrl!}
                            suspense={false}
                            onLoadSuccess={onDocumentLoadSuccess}
                            onLoadError={error => setLoadError(error.message)}
                            loading={
                                <div className="flex justify-center py-12 text-text-secondary">
                                    <i className="fa-solid fa-spinner animate-spin text-2xl" />
                                </div>
                            }
                            error={
                                <div className="py-12 text-center text-red-400">
                                    Failed to load PDF.
                                </div>
                            }
                        >
                            {loadError ? (
                                <p className="py-8 text-center text-red-400">{loadError}</p>
                            ) : (
                                <div className="flex flex-col items-center gap-6">
                                    {Array.from(new Array(numPages), (_, index) => (
                                        <div
                                            key={`page_${index + 1}`}
                                            className="overflow-hidden rounded-sm bg-white shadow-2xl"
                                        >
                                            <Page
                                                pageNumber={index + 1}
                                                width={pageWidth}
                                                renderTextLayer
                                                renderAnnotationLayer
                                                loading={
                                                    <div className="flex h-96 w-full items-center justify-center text-gray-500">
                                                        Loading page...
                                                    </div>
                                                }
                                            />
                                        </div>
                                    ))}
                                </div>
                            )}
                        </Document>
                    ) : kind === "image" ? (
                        <div className="flex min-h-full items-center justify-center p-4">
                            <img
                                src={fileUrl!}
                                alt={file.file_name}
                                className="max-h-full max-w-full rounded-lg object-contain shadow-2xl"
                            />
                        </div>
                    ) : kind === "docx" || kind === "text" || kind === "markdown" ? (
                        <div className="mx-auto min-h-full w-full max-w-4xl rounded-lg bg-white p-8 text-gray-900 shadow-2xl md:p-12">
                            {contentLoading ? (
                                <div className="flex justify-center py-12 text-gray-500">
                                    <i className="fa-solid fa-spinner animate-spin text-2xl" />
                                </div>
                            ) : loadError ? (
                                <p className="text-red-500">{loadError}</p>
                            ) : kind === "text" ? (
                                <pre className="whitespace-pre-wrap break-words font-mono text-sm leading-7">
                                    {textContent}
                                </pre>
                            ) : kind === "markdown" ? (
                                <Markdown>{textContent}</Markdown>
                            ) : (
                                <article
                                    className="
                                        [&_h1]:mb-4 [&_h1]:mt-6 [&_h1]:text-2xl [&_h1]:font-bold
                                        [&_h2]:mb-3 [&_h2]:mt-5 [&_h2]:text-xl [&_h2]:font-bold
                                        [&_h3]:mb-2 [&_h3]:mt-4 [&_h3]:text-lg [&_h3]:font-semibold
                                        [&_p]:mb-4 [&_p]:leading-7
                                        [&_ul]:mb-4 [&_ul]:list-disc [&_ul]:pl-6
                                        [&_ol]:mb-4 [&_ol]:list-decimal [&_ol]:pl-6
                                        [&_li]:mb-1
                                        [&_table]:mb-4 [&_table]:w-full [&_table]:border-collapse
                                        [&_td]:border [&_td]:border-gray-300 [&_td]:p-2
                                        [&_th]:border [&_th]:border-gray-300 [&_th]:bg-gray-100 [&_th]:p-2
                                        [&_img]:max-w-full
                                    "
                                    dangerouslySetInnerHTML={{ __html: textContent }}
                                />
                            )}
                        </div>
                    ) : (
                        <div className="py-12 text-center text-text-secondary">
                            Preview is not supported for this file type.
                        </div>
                    )}
                </div>
            </section>
        </main>
    );
}

export default DocumentViewerPage;
