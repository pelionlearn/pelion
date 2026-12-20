import ReactMarkdown from "react-markdown";

type MarkdownProps = {
    children: string;
    className?: string;
};

function Markdown({ children, className }: MarkdownProps) {
    return (
        <div className={className}>
            <ReactMarkdown
                components={{
                    h1: ({ children }) => <h1 className="mb-4 mt-6 text-2xl font-bold first:mt-0">{children}</h1>,
                    h2: ({ children }) => <h2 className="mb-3 mt-5 text-xl font-bold first:mt-0">{children}</h2>,
                    h3: ({ children }) => <h3 className="mb-2 mt-4 text-lg font-semibold first:mt-0">{children}</h3>,
                    p: ({ children }) => <p className="mb-4 leading-7 last:mb-0">{children}</p>,
                    ul: ({ children }) => <ul className="mb-4 list-disc pl-6 last:mb-0">{children}</ul>,
                    ol: ({ children }) => <ol className="mb-4 list-decimal pl-6 last:mb-0">{children}</ol>,
                    li: ({ children }) => <li className="mb-1">{children}</li>,
                    pre: ({ children }) => (
                        <pre className="mb-4 overflow-x-auto rounded-lg bg-black/15 p-3 text-sm last:mb-0">{children}</pre>
                    ),
                    code: ({ children }) => <code className="rounded bg-black/15 px-1 py-0.5 text-sm">{children}</code>,
                    a: ({ href, children }) => (
                        <a href={href} className="underline" target="_blank" rel="noreferrer">
                            {children}
                        </a>
                    ),
                    table: ({ children }) => <table className="mb-4 w-full border-collapse last:mb-0">{children}</table>,
                    th: ({ children }) => <th className="border border-current/20 bg-black/10 p-2 text-left">{children}</th>,
                    td: ({ children }) => <td className="border border-current/20 p-2">{children}</td>,
                }}
            >
                {children}
            </ReactMarkdown>
        </div>
    );
}

export default Markdown;
