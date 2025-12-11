import { useUser } from "@clerk/clerk-react";
import { Code2Icon, LoaderIcon, PlusIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { problemsApi } from "../api/problems";

function CreateSessionModal({
    isOpen,
    onClose,
    roomConfig,
    setRoomConfig,
    onCreateRoom,
    isCreating,
}) {
    const { user } = useUser();
    const [problems, setProblems] = useState([]);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        let mounted = true;
        const load = async () => {
            if (!user) return;
            setLoading(true);
            try {
                const data = await problemsApi.getUserProblems(user.id);
                if (mounted) setProblems(Array.isArray(data) ? data : data.problems || []);
            } catch (err) {
                console.error("Failed to load problems:", err);
            } finally {
                if (mounted) setLoading(false);
            }
        };

        load();
        return () => (mounted = false);
    }, [user]);

    if (!isOpen) return null;

    return (
        <div className="modal modal-open">
            <div className="modal-box max-w-2xl">
                <h3 className="font-bold text-2xl mb-6">Create New Session</h3>

                <div className="space-y-8">
                    {/* PROBLEM SELECTION */}
                    <div className="space-y-2">
                        <label className="label">
                            <span className="label-text font-semibold">Select Problem</span>
                            <span className="label-text-alt text-error">*</span>
                        </label>

                        <select
                            className="select w-full"
                            value={roomConfig.problem}
                            onChange={(e) => {
                                const selectedProblem = problems.find((p) => p.title === e.target.value);
                                setRoomConfig({
                                    difficulty: selectedProblem?.difficulty || "Easy",
                                    problem: e.target.value,
                                });
                            }}
                        >
                            <option value="" disabled>
                                {loading ? "Loading problems..." : "Choose a coding problem..."}
                            </option>

                            {problems.map((problem) => (
                                <option key={problem.id || problem._id || problem.title} value={problem.title}>
                                    {problem.title} ({problem.difficulty})
                                </option>
                            ))}
                        </select>
                    </div>

                    {/* ROOM SUMMARY */}
                    {roomConfig.problem && (
                        <div className="alert alert-success">
                            <Code2Icon className="size-5" />
                            <div>
                                <p className="font-semibold">Room Summary:</p>
                                <p>
                                    Problem: <span className="font-medium">{roomConfig.problem}</span>
                                </p>
                                <p>
                                    Max Participants: <span className="font-medium">2 (1-on-1 session)</span>
                                </p>
                            </div>
                        </div>
                    )}
                </div>

                <div className="modal-action">
                    <button className="btn btn-ghost" onClick={onClose}>
                        Cancel
                    </button>

                    <button
                        className="btn btn-primary gap-2"
                        onClick={onCreateRoom}
                        disabled={isCreating || !roomConfig.problem}
                    >
                        {isCreating ? (
                            <LoaderIcon className="size-5 animate-spin" />
                        ) : (
                            <PlusIcon className="size-5" />
                        )}

                        {isCreating ? "Creating..." : "Create"}
                    </button>
                </div>
            </div>
            <div className="modal-backdrop" onClick={onClose}></div>
        </div>
    );
}
export default CreateSessionModal;
