// ProblemPage.jsx (full updated)

import { useUser } from "@clerk/clerk-react";
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { problemsApi } from "../api/problems";
import Navbar from "../components/Navbar";

import { Panel, PanelGroup, PanelResizeHandle } from "react-resizable-panels";
import CodeEditorPanel from "../components/CodeEditorPanel";
import OutputPanel from "../components/OutputPanel";
import ProblemDescription from "../components/ProblemDescription";
import { executeCode } from "../lib/piston";
import { testCode } from "../lib/testCode";

import confetti from "canvas-confetti";
import toast from "react-hot-toast";

function ProblemPage() {
    const { id } = useParams();
    const navigate = useNavigate();
    const { user } = useUser();

    const [userProblems, setUserProblems] = useState([]);
    const [isLoadingProblems, setIsLoadingProblems] = useState(false);
    const [selectedLanguage, setSelectedLanguage] = useState("javascript");
    const [code, setCode] = useState("");
    const [output, setOutput] = useState(null);
    const [isRunning, setIsRunning] = useState(false);

    const currentProblem = userProblems.find((p) => p._id === id) || null;

    useEffect(() => {
        let mounted = true;
        async function loadProblems() {
            if (!user) return;
            setIsLoadingProblems(true);
            try {
                const res = await problemsApi.getUserProblems(user.id);
                const list = Array.isArray(res) ? res : res.problems || [];
                if (mounted) setUserProblems(list);
            } catch (err) {
                toast.error("Failed to load problems");
            } finally {
                if (mounted) setIsLoadingProblems(false);
            }
        }
        loadProblems();
        return () => (mounted = false);
    }, [user]);

    useEffect(() => {
        if (currentProblem?.starterCode?.[selectedLanguage]) {
            setCode(currentProblem.starterCode[selectedLanguage]);
            setOutput(null);
        }
    }, [currentProblem, selectedLanguage]);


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

        if (!currentProblem?.examples || !functionInfo.name) {
            toast.error("Missing examples or function name");
            setIsRunning(false);
            return;
        }

        // Create a better wrapper that handles the test execution properly
        const wrappedCode = await testCode(code, currentProblem?.examples, functionInfo)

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

    return (
        <div className="h-screen bg-base-100 flex flex-col">
            <Navbar />

            <div className="flex-1">
                <PanelGroup direction="horizontal">
                    <Panel defaultSize={40} minSize={30}>
                        {isLoadingProblems ? (
                            <div className="flex items-center justify-center h-full">
                                <span className="loading loading-spinner loading-lg"></span>
                            </div>
                        ) : currentProblem ? (
                            <ProblemDescription
                                problem={currentProblem}
                                currentProblemId={id}
                                onProblemChange={(id) => navigate(`/problem/${id}`)}
                                allProblems={userProblems}
                            />
                        ) : (
                            <div className="flex items-center justify-center h-full p-4">
                                <p>Problem not found</p>
                            </div>
                        )}
                    </Panel>

                    <PanelResizeHandle className="w-2 bg-base-300 hover:bg-primary transition-colors cursor-col-resize" />

                    <Panel defaultSize={60} minSize={30}>
                        <PanelGroup direction="vertical">
                            <Panel defaultSize={70} minSize={30}>
                                <CodeEditorPanel
                                    selectedLanguage={selectedLanguage}
                                    code={code}
                                    isRunning={isRunning}
                                    onLanguageChange={(e) =>
                                        setSelectedLanguage(e.target.value)
                                    }
                                    onCodeChange={setCode}
                                    onRunCode={handleRunCode}
                                />
                            </Panel>

                            <PanelResizeHandle className="h-2 bg-base-300 hover:bg-primary transition-colors cursor-row-resize" />

                            <Panel defaultSize={30} minSize={30}>
                                <OutputPanel output={output} />
                            </Panel>
                        </PanelGroup>
                    </Panel>
                </PanelGroup>
            </div>
        </div>
    );
}

export default ProblemPage;
