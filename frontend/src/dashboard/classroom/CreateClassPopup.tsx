import { useState, type FormEvent } from "react";
import PopupHeader from "../../components/popup/PopupHeader";
import Popup from "../../components/popup/Popup";
import ColorPicker from "../../components/colorpicker/ColorPicker";
import { useCreateClassroom } from "../../hooks/useCurrentUser";

interface CreateClassPopupProps {
    open: boolean;
    onClose: () => void;
}

function CreateClassPopup({ open, onClose }: CreateClassPopupProps) {
    const [name, setName] = useState("");
    const [color, setColor] = useState("#6b9c6b");
    const createClassroom = useCreateClassroom();

    async function handleSubmit(e: FormEvent) {
        e.preventDefault();

        createClassroom.mutate(
            { name, color },
            {
                onSuccess: () => {
                    onClose();
                }
            }
        );
    }

    return (
        <Popup open={open} onClose={onClose}>
            <PopupHeader title="Create a class" onClose={onClose} />

            <form onSubmit={handleSubmit}>
                <label className="mb-1 block text-sm text-text-secondary">Class name</label>
                <input
                    type="text"
                    value={name}
                    onChange={e => setName(e.target.value)}
                    placeholder="e.g. AP Biology"
                    className="w-full rounded-lg px-3 py-2 outline outline-dark"
                    required
                    autoFocus
                />

                <label className="mb-1 mt-4 block text-sm text-text-secondary">Color</label>
                <ColorPicker value={color} onChange={setColor} />

                {createClassroom.isError && <p className="mt-2 text-sm text-red-500">{createClassroom.error.message}</p>}

                <div className="mt-6 flex justify-end gap-3">
                    <button
                        type="button"
                        onClick={onClose}
                        className="rounded-xl px-4 py-2 outline outline-dark cursor-pointer hover:bg-white/5"
                    >
                        Cancel
                    </button>
                    <button
                        type="submit"
                        disabled={createClassroom.isPending}
                        className="rounded-xl px-4 py-2 bg-primary text-black cursor-pointer disabled:opacity-50"
                    >
                        {createClassroom.isPending ? "Creating..." : "Create"}
                    </button>
                </div>
            </form>
        </Popup>
    );
}

export default CreateClassPopup;