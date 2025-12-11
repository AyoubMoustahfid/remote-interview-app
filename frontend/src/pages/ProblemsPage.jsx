import { useUser } from "@clerk/clerk-react";
import { ChevronRightIcon, Code2Icon, RefreshCwIcon } from "lucide-react";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Link } from "react-router";
import { problemsApi } from "../api/problems";
import Navbar from "../components/Navbar";
import { getDifficultyBadgeClass } from "../lib/utils";

function ProblemsPage() {
  const { user } = useUser();
  const [problems, setProblems] = useState([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [selectedTopic, setSelectedTopic] = useState("binary-search-tree");

  const topics = [
    { value: "binary-search-tree", label: "Binary Search Tree" },
    { value: "graph", label: "Graph" },
    { value: "dynamic-programming", label: "Dynamic Programming" },
    { value: "sorting", label: "Sorting" },
    { value: "array", label: "Array" },
    { value: "linked-list", label: "Linked List" },
    { value: "hash-table", label: "Hash Table" },
  ];

  // Determine if the current user is the creator/owner of the organization.
  // Prefer explicit organization membership roles from Clerk when available.
  // We check in this order:
  // 1. `user.publicMetadata.isOrgCreator` boolean (if your app sets it on creation)
  // 2. `user.organizationMemberships` entries for `org:owner` or `org:admin` / roleName 'Owner'
  // 3. fallback to `user.publicMetadata` role(s)
  const isOrgCreator = !!(
    user &&
    (
      // explicit flag set by your app
      user.publicMetadata?.isOrgCreator === true ||
      // check Clerk organization memberships (most reliable for org roles)
      (Array.isArray(user.organizationMemberships) &&
        user.organizationMemberships.some((m) =>
          m?.role === "org:owner" || m?.role === "org:admin" || m?.roleName === "Owner"
        )) ||
      // fallback: public metadata/admin roles
      user.publicMetadata?.organizationRole === "owner" ||
      user.publicMetadata?.role === "admin" ||
      (Array.isArray(user.publicMetadata?.roles) && user.publicMetadata.roles.includes("admin"))
    )
  );

  const loadProblems = async () => {
    if (!user || !isOrgCreator) return;
    try {
      const res = await problemsApi.getUserProblems(user.id);
      const list = Array.isArray(res) ? res : res.problems || [];
      setProblems(list);
    } catch (err) {
      console.error("Failed to load problems:", err);
      toast.error("Failed to load problems");
    }
  };

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      if (!user || !isOrgCreator) return;
      try {
        const res = await problemsApi.getUserProblems(user.id);
        const list = Array.isArray(res) ? res : res.problems || [];
        if (!mounted) return;
        setProblems(list);
      } catch (err) {
        console.error("Failed to load problems:", err);
      }
    };
    load();
    return () => (mounted = false);
  }, [user]);

  const handleGenerateProblems = async () => {
    if (!user) return;
    try {
      setIsGenerating(true);
      await problemsApi.generateProblems(user.id, selectedTopic);
      toast.success("Problems generated successfully!");
      await loadProblems();
    } catch (err) {
      console.error("Failed to generate problems:", err);
      toast.error("Failed to generate problems");
    } finally {
      setIsGenerating(false);
    }
  };

  const easyProblemsCount = problems.filter((p) => p.difficulty === "Easy").length;
  const mediumProblemsCount = problems.filter((p) => p.difficulty === "Medium").length;
  const hardProblemsCount = problems.filter((p) => p.difficulty === "Hard").length;

  return (
    <div className="min-h-screen bg-base-200">
      <Navbar />

      <div className="max-w-6xl mx-auto px-4 py-12">
          {!isOrgCreator ? (
          <div className="min-h-[60vh] flex items-center justify-center">
            <div className="card bg-base-100 p-8 w-full max-w-lg text-center">
              <h2 className="text-2xl font-bold mb-2">Access denied</h2>
              <p className="text-base-content/70 mb-4">You do not have permission to view this page.</p>
            </div>
          </div>
        ) : (
          <>
            {/* HEADER */}
            <div className="mb-8 flex items-center justify-between gap-4">
              <div>
                <h1 className="text-4xl font-bold mb-2">Practice Problems</h1>
                <p className="text-base-content/70">Sharpen your coding skills with these curated problems</p>
              </div>
              <div className="flex gap-2 items-center">
                <select
                  className="select select-sm select-bordered"
                  value={selectedTopic}
                  onChange={(e) => setSelectedTopic(e.target.value)}
                >
                  {topics.map((topic) => (
                    <option key={topic.value} value={topic.value}>
                      {topic.label}
                    </option>
                  ))}
                </select>
                <button
                  className={`btn btn-outline gap-2 ${isGenerating ? "loading" : ""}`}
                  onClick={handleGenerateProblems}
                  disabled={isGenerating}
                >
                  {!isGenerating && <RefreshCwIcon className="size-5" />}
                  {isGenerating ? "Generating..." : "Generate Problems"}
                </button>
              </div>
            </div>

            {/* PROBLEMS LIST */}
            <div className="space-y-4">
              {problems.map((problem) => (
                <Link
                  key={problem._id}
                  to={`/problem/${problem._id}`}
                  className="card bg-base-100 hover:scale-[1.01] transition-transform"
                >
                  <div className="card-body">
                    <div className="flex items-center justify-between gap-4">
                      {/* LEFT SIDE */}
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-2">
                          <div className="size-12 rounded-lg bg-primary/10 flex items-center justify-center">
                            <Code2Icon className="size-6 text-primary" />
                          </div>
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <h2 className="text-xl font-bold">{problem.title}</h2>
                              <span className={`badge ${getDifficultyBadgeClass(problem.difficulty)}`}>
                                {problem.difficulty}
                              </span>
                            </div>
                            <p className="text-sm text-base-content/60"> {problem.category}</p>
                          </div>
                        </div>
                        <p className="text-base-content/80 mb-3">{problem.description.text}</p>
                      </div>
                      {/* RIGHT SIDE */}

                      <div className="flex items-center gap-2 text-primary">
                        <span className="font-medium">Solve</span>
                        <ChevronRightIcon className="size-5" />
                      </div>
                    </div>
                  </div>
                </Link>
              ))}
            </div>

            {/* STATS FOOTER */}
            <div className="mt-12 card bg-base-100 shadow-lg">
              <div className="card-body">
                <div className="stats stats-vertical lg:stats-horizontal">
                  <div className="stat">
                    <div className="stat-title">Total Problems</div>
                    <div className="stat-value text-primary">{problems.length}</div>
                  </div>

                  <div className="stat">
                    <div className="stat-title">Easy</div>
                    <div className="stat-value text-success">{easyProblemsCount}</div>
                  </div>
                  <div className="stat">
                    <div className="stat-title">Medium</div>
                    <div className="stat-value text-warning">{mediumProblemsCount}</div>
                  </div>
                  <div className="stat">
                    <div className="stat-title">Hard</div>
                    <div className="stat-value text-error">{hardProblemsCount}</div>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
export default ProblemsPage;
