import { useUser } from "@clerk/clerk-react";
import { Loader2Icon, LogOutIcon, PhoneOffIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { Panel, PanelGroup, PanelResizeHandle } from "react-resizable-panels";
import { useNavigate, useParams } from "react-router";
import { problemsApi } from "../api/problems";
import CodeEditorPanel from "../components/CodeEditorPanel";
import Navbar from "../components/Navbar";
import OutputPanel from "../components/OutputPanel";
import { PROBLEMS } from "../data/problems";
import { useEndSession, useJoinSession, useSessionById } from "../hooks/useSessions";
import { executeCode } from "../lib/piston";
import { testCode } from "../lib/testCode";
import { getDifficultyBadgeClass } from "../lib/utils";

import { StreamCall, StreamVideo } from "@stream-io/video-react-sdk";
import VideoCallUI from "../components/VideoCallUI";
import useStreamClient from "../hooks/useStreamClient";

import confetti from "canvas-confetti";
import toast from "react-hot-toast";

function SessionPage() {
    const navigate = useNavigate();
    const { id, problem } = useParams();
    const { user } = useUser();
    const [output, setOutput] = useState(null);
    const [isRunning, setIsRunning] = useState(false);

    const { data: sessionData, isLoading: loadingSession, refetch } = useSessionById(id);
    const joinSessionMutation = useJoinSession();
    const endSessionMutation = useEndSession();
    
    const session = sessionData?.session;
    const isHost = session?.host?.clerkId === user?.id;
    const isParticipant = session?.participant?.clerkId === user?.id;

    const { call, channel, chatClient, isInitializingCall, streamClient } = useStreamClient(
        session,
        loadingSession,
        isHost,
        isParticipant
    );

    const [userProblems, setUserProblems] = useState([]);
    // find the problem data based on session problem title
    const problemData =
    userProblems.find((p) => p.title === session?.problem) ||
        (session?.problem ? Object.values(PROBLEMS).find((p) => p.title === session.problem) : null);

    useEffect(() => {
    let mounted = true;
    const load = async () => {
        if (!user) return;
        try {
            // Encode the title for URL
            const encodedTitle = encodeURIComponent(problem);
            console.log('Loading problem with title:', problem);
            console.log('Encoded title:', encodedTitle);
            
            const res = await problemsApi.getProblemByTitle(encodedTitle);
            console.log('Problem response:', res);
            
            // Check the response structure
            const problemData = res.problem || res;
            const list = problemData ? [problemData] : [];
            
            if (!mounted) return;
            setUserProblems(list);
        } catch (err) {
            console.error("Failed to load user problems for session page:", err);
            // Fallback to hardcoded problems
            const fallbackProblem = Object.values(PROBLEMS).find(p => p.title === problem);
            if (fallbackProblem) {
                setUserProblems([fallbackProblem]);
            }
        }
    };
    load();
    return () => (mounted = false);
}, [user, problem]); 

    const [selectedLanguage, setSelectedLanguage] = useState("javascript");
    const [code, setCode] = useState(problemData?.starterCode?.[selectedLanguage] || "");

    // auto-join session if user is not already a participant and not the host
    useEffect(() => {
        if (!session || !user || loadingSession) return;
        if (isHost || isParticipant) return;

        joinSessionMutation.mutate(id, { onSuccess: refetch });

        // remove the joinSessionMutation, refetch from dependencies to avoid infinite loop
    }, [session, user, loadingSession, isHost, isParticipant, id]);

    // redirect the "participant" when session ends
    useEffect(() => {
        if (!session || loadingSession) return;

        if (session.status === "completed") navigate("/dashboard");
    }, [session, loadingSession, navigate]);

    // update code when problem loads or changes
    useEffect(() => {
        if (problemData?.starterCode?.[selectedLanguage]) {
            setCode(problemData.starterCode[selectedLanguage]);
        }
    }, [problemData, selectedLanguage]);

    const handleLanguageChange = (e) => {
        const newLang = e.target.value;
        setSelectedLanguage(newLang);
        // use problem-specific starter code
        const starterCode = problemData?.starterCode?.[newLang] || "";
        setCode(starterCode);
        setOutput(null);
    };

    const triggerConfetti = () => {
        confetti({
            particleCount: 80,
            spread: 250,
            origin: { x: 0.2, y: 0.6 },
        });

        confetti({
            particleCount: 80,
            spread: 250,
            origin: { x: 0.8, y: 0.6 },
        });
    };

    function extractFunctionName(code, language) {
        if (language === "javascript") {
            // Extract function name first
            let funcName = null;
            let paramCount = 0;

            // function declaration
            let m = code.match(/function\s+([a-zA-Z_$][a-zA-Z0-9_$]*)\s*\(([^)]*)\)/);
            if (m) {
                funcName = m[1];
                // Count parameters by splitting on commas and filtering out empty strings
                paramCount = m[2].trim() === '' ? 0 : m[2].split(',').length;
                return { name: funcName, paramCount: paramCount };
            }

            // var/let/const x = function(...)
            m = code.match(/(?:var|let|const)\s+([a-zA-Z_$][a-zA-Z0-9_$]*)\s*=\s*function\s*\(([^)]*)\)/);
            if (m) {
                funcName = m[1];
                paramCount = m[2].trim() === '' ? 0 : m[2].split(',').length;
                return { name: funcName, paramCount: paramCount };
            }

            // arrow function
            m = code.match(/(?:var|let|const)\s+([a-zA-Z_$][a-zA-Z0-9_$]*)\s*=\s*\(([^)]*)\)\s*=>/);
            if (m) {
                funcName = m[1];
                paramCount = m[2].trim() === '' ? 0 : m[2].split(',').length;
                return { name: funcName, paramCount: paramCount };
            }

            // Direct arrow function assignment without var/let/const
            m = code.match(/([a-zA-Z_$][a-zA-Z0-9_$]*)\s*=\s*\(([^)]*)\)\s*=>/);
            if (m) {
                funcName = m[1];
                paramCount = m[2].trim() === '' ? 0 : m[2].split(',').length;
                return { name: funcName, paramCount: paramCount };
            }

            // ES6 method syntax in class/object
            m = code.match(/([a-zA-Z_$][a-zA-Z0-9_$]*)\s*\(([^)]*)\)\s*{/);
            if (m && !code.match(/function|=>/)) {
                funcName = m[1];
                paramCount = m[2].trim() === '' ? 0 : m[2].split(',').length;
                return { name: funcName, paramCount: paramCount };
            }

            return { name: null, paramCount: 0 };
        }

        if (language === "python") {
            const m = code.match(/def\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\(([^)]*)\)/);
            if (m) {
                const paramCount = m[2].trim() === '' ? 0 : m[2].split(',').length;
                return { name: m[1], paramCount: paramCount };
            }
            return { name: null, paramCount: 0 };
        }

        if (language === "java") {
            const m = code.match(/(public|private|protected)?\s*(static)?\s*\w+\s+([a-zA-Z_$][a-zA-Z0-9_$]*)\s*\(([^)]*)\)/);
            if (m) {
                const paramCount = m[4].trim() === '' ? 0 : m[4].split(',').length;
                return { name: m[3], paramCount: paramCount };
            }
            return { name: null, paramCount: 0 };
        }

        return { name: null, paramCount: 0 };
    }

    const handleRunCode = async () => {
        setIsRunning(true);
        setOutput(null);

        const functionInfo = extractFunctionName(code, selectedLanguage);

        if (!problemData?.examples || !functionInfo.name) {
            toast.error("Missing examples or function name");
            setIsRunning(false);
            return;
        }

        // Create a better wrapper that handles the test execution properly
        const wrappedCode = await testCode(code, problemData?.examples, functionInfo)

        try {
            const result = await executeCode(selectedLanguage, wrappedCode);
            console.log('result', result);
            setOutput(result);

            if (!result.success) {
                toast.error("Code execution failed!");
                setIsRunning(false);
                return;
            }

            // Check if all tests passed
            const outputText = result.output || "";
            const lines = outputText.split('\n');

            // Look for the summary in the output
            let passedCount = 0;
            let totalCount = 0;

            for (const line of lines) {
                if (line.includes('Passed:')) {
                    const match = line.match(/Passed: (\d+)\/(\d+)/);
                    if (match) {
                        passedCount = parseInt(match[1]);
                        totalCount = parseInt(match[2]);
                    }
                }
            }

            if (totalCount > 0 && passedCount === totalCount) {
                triggerConfetti();
                toast.success("All tests passed! Great job!");
            } else if (totalCount > 0) {
                toast.error(`${passedCount}/${totalCount} tests passed. Check your output!`);
            } else {
                toast.error("Could not determine test results.");
            }

        } catch (error) {
            toast.error("Failed to execute code!");
            console.error(error);
        } finally {
            setIsRunning(false);
        }
    };

    const handleEndSession = () => {
        if (confirm("Are you sure you want to end this session? All participants will be notified.")) {
            // this will navigate the HOST to dashboard
            endSessionMutation.mutate(id, { onSuccess: () => navigate("/dashboard") });
        }
    };

    return (
        <div className="h-screen bg-base-100 flex flex-col">
            <Navbar />

            <div className="flex-1">
                <PanelGroup direction="horizontal">
                    {/* LEFT PANEL - CODE EDITOR & PROBLEM DETAILS */}
                    <Panel defaultSize={50} minSize={30}>
                        <PanelGroup direction="vertical">
                            {/* PROBLEM DSC PANEL */}
                            <Panel defaultSize={50} minSize={20}>
                                <div className="h-full overflow-y-auto bg-base-200">
                                    {/* HEADER SECTION */}
                                    <div className="p-6 bg-base-100 border-b border-base-300">
                                        <div className="flex items-start justify-between mb-3">
                                            <div>
                                                <h1 className="text-3xl font-bold text-base-content">
                                                    {session?.problem || "Loading..."}
                                                </h1>
                                                {problemData?.category && (
                                                    <p className="text-base-content/60 mt-1">{problemData.category}</p>
                                                )}
                                                <p className="text-base-content/60 mt-2">
                                                    Host: {session?.host?.name || "Loading..."} •{" "}
                                                    {session?.participant ? 2 : 1}/2 participants
                                                </p>
                                            </div>

                                            <div className="flex items-center gap-3">
                                                <span
                                                    className={`badge badge-lg ${getDifficultyBadgeClass(
                                                        session?.difficulty
                                                    )}`}
                                                >
                                                    {session?.difficulty.slice(0, 1).toUpperCase() +
                                                        session?.difficulty.slice(1) || "Easy"}
                                                </span>
                                                {isHost && session?.status === "active" && (
                                                    <button
                                                        onClick={handleEndSession}
                                                        disabled={endSessionMutation.isPending}
                                                        className="btn btn-error btn-sm gap-2"
                                                    >
                                                        {endSessionMutation.isPending ? (
                                                            <Loader2Icon className="w-4 h-4 animate-spin" />
                                                        ) : (
                                                            <LogOutIcon className="w-4 h-4" />
                                                        )}
                                                        End Session
                                                    </button>
                                                )}
                                                {session?.status === "completed" && (
                                                    <span className="badge badge-ghost badge-lg">Completed</span>
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    <div className="p-6 space-y-6">
                                        {/* problem desc */}
                                        {problemData?.description && (
                                            <div className="bg-base-100 rounded-xl shadow-sm p-5 border border-base-300">
                                                <h2 className="text-xl font-bold mb-4 text-base-content">Description</h2>
                                                <div className="space-y-3 text-base leading-relaxed">
                                                    <p className="text-base-content/90">{problemData.description.text}</p>
                                                    {problemData.description.notes?.map((note, idx) => (
                                                        <p key={idx} className="text-base-content/90">
                                                            {note}
                                                        </p>
                                                    ))}
                                                </div>
                                            </div>
                                        )}

                                        {/* examples section */}
                                        {problemData?.examples && problemData.examples.length > 0 && (
                                            <div className="bg-base-100 rounded-xl shadow-sm p-5 border border-base-300">
                                                <h2 className="text-xl font-bold mb-4 text-base-content">Examples</h2>

                                                <div className="space-y-4">
                                                    {problemData.examples.map((example, idx) => (
                                                        <div key={idx}>
                                                            <div className="flex items-center gap-2 mb-2">
                                                                <span className="badge badge-sm">{idx + 1}</span>
                                                                <p className="font-semibold text-base-content">Example {idx + 1}</p>
                                                            </div>
                                                            <div className="bg-base-200 rounded-lg p-4 font-mono text-sm space-y-1.5">
                                                                <div className="flex gap-2">
                                                                    <span className="text-primary font-bold min-w-[70px]">
                                                                        Input:
                                                                    </span>
                                                                    <span>{example.input}</span>
                                                                </div>
                                                                <div className="flex gap-2">
                                                                    <span className="text-secondary font-bold min-w-[70px]">
                                                                        Output:
                                                                    </span>
                                                                    <span>{example.output}</span>
                                                                </div>
                                                                {example.explanation && (
                                                                    <div className="pt-2 border-t border-base-300 mt-2">
                                                                        <span className="text-base-content/60 font-sans text-xs">
                                                                            <span className="font-semibold">Explanation:</span>{" "}
                                                                            {example.explanation}
                                                                        </span>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        )}

                                        {/* Constraints */}
                                        {problemData?.constraints && problemData.constraints.length > 0 && (
                                            <div className="bg-base-100 rounded-xl shadow-sm p-5 border border-base-300">
                                                <h2 className="text-xl font-bold mb-4 text-base-content">Constraints</h2>
                                                <ul className="space-y-2 text-base-content/90">
                                                    {problemData.constraints.map((constraint, idx) => (
                                                        <li key={idx} className="flex gap-2">
                                                            <span className="text-primary">•</span>
                                                            <code className="text-sm">{constraint}</code>
                                                        </li>
                                                    ))}
                                                </ul>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </Panel>

                            <PanelResizeHandle className="h-2 bg-base-300 hover:bg-primary transition-colors cursor-row-resize" />

                            <Panel defaultSize={50} minSize={20}>
                                <PanelGroup direction="vertical">
                                    <Panel defaultSize={70} minSize={30}>
                                        <CodeEditorPanel
                                            selectedLanguage={selectedLanguage}
                                            code={code}
                                            isRunning={isRunning}
                                            onLanguageChange={handleLanguageChange}
                                            onCodeChange={(value) => setCode(value)}
                                            onRunCode={handleRunCode}
                                        />
                                    </Panel>

                                    <PanelResizeHandle className="h-2 bg-base-300 hover:bg-primary transition-colors cursor-row-resize" />

                                    <Panel defaultSize={30} minSize={15}>
                                        <OutputPanel output={output} />
                                    </Panel>
                                </PanelGroup>
                            </Panel>
                        </PanelGroup>
                    </Panel>

                    <PanelResizeHandle className="w-2 bg-base-300 hover:bg-primary transition-colors cursor-col-resize" />

                    {/* RIGHT PANEL - VIDEO CALLS & CHAT */}
                    <Panel defaultSize={50} minSize={30}>
                        <div className="h-full bg-base-200 p-4 overflow-auto">
                            {isInitializingCall ? (
                                <div className="h-full flex items-center justify-center">
                                    <div className="text-center">
                                        <Loader2Icon className="w-12 h-12 mx-auto animate-spin text-primary mb-4" />
                                        <p className="text-lg">Connecting to video call...</p>
                                    </div>
                                </div>
                            ) : !streamClient || !call ? (
                                <div className="h-full flex items-center justify-center">
                                    <div className="card bg-base-100 shadow-xl max-w-md">
                                        <div className="card-body items-center text-center">
                                            <div className="w-24 h-24 bg-error/10 rounded-full flex items-center justify-center mb-4">
                                                <PhoneOffIcon className="w-12 h-12 text-error" />
                                            </div>
                                            <h2 className="card-title text-2xl">Connection Failed</h2>
                                            <p className="text-base-content/70">Unable to connect to the video call</p>
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <div className="h-full">
                                    <StreamVideo client={streamClient}>
                                        <StreamCall call={call}>
                                            <VideoCallUI chatClient={chatClient} channel={channel} />
                                        </StreamCall>
                                    </StreamVideo>
                                </div>
                            )}
                        </div>
                    </Panel>
                </PanelGroup>
            </div>
        </div>
    );
}

export default SessionPage;
