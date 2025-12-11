import { useUser } from "@clerk/clerk-react";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { organizationApi } from "../api/organizations";
import { problemsApi } from "../api/problems";
import Navbar from "../components/Navbar";
import { generateOrgId } from "../lib/utils";

function OrgManagement() {
    const { user } = useUser();
    const [organizations, setOrganizations] = useState([]);
    const [problems, setProblems] = useState([]);
    const [activeTab, setActiveTab] = useState("organizations");
    const [openCreateDialog, setOpenCreateDialog] = useState(false);
    const [openInviteDialog, setOpenInviteDialog] = useState(null);
    const [openMembersDialog, setOpenMembersDialog] = useState(null);
    const [openAddProblemDialog, setOpenAddProblemDialog] = useState(null);
    const [loadingSessions, setLoadingSessions] = useState({});
    const [creatingSession, setCreatingSession] = useState({});


    // Form states
    const [newOrg, setNewOrg] = useState({
        clerkOrganizationId: generateOrgId(),
        name: "",
        description: "",
        imageUrl: "",
    });
    const [inviteData, setInviteData] = useState({
        email: "",
        message: "",
    });
    const [selectedProblem, setSelectedProblem] = useState("");

    useEffect(() => {
        if (user) {
            loadData();
        }
    }, [user]);

    const loadData = async () => {
        try {
            const [orgsRes, problemsRes] = await Promise.all([
                organizationApi.getAdminOrganizations(),
                problemsApi.getUserProblems(user.id),
            ]);
            setOrganizations(orgsRes.organizations);
            setProblems(problemsRes.problems);
            
            // Load active sessions for each organization
            orgsRes.organizations.forEach(org => {
                loadOrganizationSessions(org._id);
            });
        } catch (error) {
            toast.error("Error loading data");
        }
    };

    const loadOrganizationSessions = async (orgId) => {
        try {
            setLoadingSessions(prev => ({ ...prev, [orgId]: true }));
            const res = await organizationApi.getOrganizationActiveSessions(orgId);
            // Update the organization with active sessions
            setOrganizations(prevOrgs => 
                prevOrgs.map(org => 
                    org._id === orgId 
                    ? { ...org, activeSessions: res.sessions || [] }
                    : org
                )
            );
        } catch (error) {
            console.error(`Error loading sessions for org ${orgId}:`, error);
            setOrganizations(prevOrgs => 
                prevOrgs.map(org => 
                    org._id === orgId 
                    ? { ...org, activeSessions: [] }
                    : org
                )
            );
        } finally {
            setLoadingSessions(prev => ({ ...prev, [orgId]: false }));
        }
    };

    const handleCreateOrganization = async () => {
        try {
            await organizationApi.createOrganization(newOrg);
            setOpenCreateDialog(false);
            setNewOrg({ clerkOrganizationId: "", name: "", description: "", imageUrl: "" });
            loadData();
            toast.success("Organization created successfully");
        } catch (error) {
            toast.error(error || "Error creating organization");
        }
    };

    const handleInviteMember = async (orgId) => {
        try {
            if(!inviteData.email){
                toast.error('Input Email required')
                return false
            }
            const resInvitee = await organizationApi.inviteMember({
                organizationId: orgId,
                ...inviteData,
            });

            if(!resInvitee.success){
                toast.error('Error sending Invitation')
                return false
            }

            setOpenInviteDialog(null);
            setInviteData({ email: "", message: "" });
            toast.success("Invitation sent successfully");
        } catch (error) {
            toast.error(error || "Error sending invitation");
        }
    };

    const handleAddProblem = async (orgId) => {
        try {
            await organizationApi.addProblemToOrganization({
                organizationId: orgId,
                problemId: selectedProblem,
            });
            setOpenAddProblemDialog(null);
            setSelectedProblem("");
            toast.success("Problem added to organization");
            loadData(); // Refresh to show updated problems
        } catch (error) {
            toast.error(error || "Error adding problem");
        }
    };

    const handleRemoveMember = async (orgId, memberId, memberName) => {
        if (!window.confirm(`Are you sure you want to remove ${memberName}?`)) return;

        try {
            await organizationApi.removeMemberFromOrganization(orgId, memberId);
            loadData();
            toast.success("Member removed successfully");
        } catch (error) {
            toast.error(error || "Error removing member");
        }
    };

    const handleCreateOrganizationSession = async (orgId, problem) => {
        console.log('problem', problem)
        if (!problem || !problem._id) {
            toast.error("Invalid problem data");
            return;
        }

        setCreatingSession(prev => ({ ...prev, [`${orgId}_${problem._id}`]: true }));

        try {
            const res = await organizationApi.createOrganizationSession({
                organizationId: orgId,
                problemId: problem._id,
            });
            
            toast.success("Organization session created successfully!");
            
            // Refresh the sessions for this organization
            await loadOrganizationSessions(orgId);
            
            // Navigate to the session if you want the admin to join immediately
            // window.location.href = `/session/${res.session._id}`;
            
        } catch (error) {
            const errorMessage = error || "Error creating session";
            toast.error(errorMessage);
            
            // If there's already an active session, show it
            if (error.existingSession) {
                toast.success(`There's already an active session for this problem. Session ID: ${error.response.data.existingSession._id}`);
            }
        } finally {
            setCreatingSession(prev => ({ ...prev, [`${orgId}_${problem._id}`]: false }));
        }
    };

    // Check if a problem already has an active session
    const hasActiveSession = (org, problemId) => {
        if (!org.activeSessions) return false;
        return org.activeSessions.some(session => 
            session.problemId?._id?.toString() === problemId?.toString()
        );
    };

    if (!user) return null;

    return (
        <div className="min-h-screen bg-gray-50">
            <Navbar/>
            <div className="max-w-7xl mx-auto p-4 md:p-6">
                {/* Header */}
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
                    <h1 className="text-3xl font-bold text-gray-900">Organization Management</h1>
                    <button
                        onClick={() => setOpenCreateDialog(true)}
                        className="bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2 px-4 rounded-lg flex items-center gap-2 transition duration-200"
                    >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                        </svg>
                        Create Organization
                    </button>
                </div>

                {/* Tabs */}
                <div className="border-b border-gray-200 mb-6">
                    <nav className="flex space-x-8">
                        <button
                            onClick={() => setActiveTab("organizations")}
                            className={`py-2 px-1 border-b-2 font-medium text-sm ${activeTab === "organizations"
                                    ? "border-blue-500 text-blue-600"
                                    : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                                }`}
                        >
                            My Organizations
                        </button>
                        <button
                            onClick={() => setActiveTab("problems")}
                            className={`py-2 px-1 border-b-2 font-medium text-sm ${activeTab === "problems"
                                    ? "border-blue-500 text-blue-600"
                                    : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                                }`}
                        >
                            All Problems
                        </button>
                    </nav>
                </div>

                {/* Content */}
                {activeTab === "organizations" && (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {organizations.map((org) => (
                            <div key={org._id} className="bg-white rounded-xl shadow-md overflow-hidden border border-gray-200">
                                <div className="p-6">
                                    {/* Organization Header */}
                                    <div className="flex items-start gap-4 mb-4">
                                        {org.imageUrl ? (
                                            <img
                                                src={org.imageUrl}
                                                alt={org.name}
                                                className="w-16 h-16 rounded-lg object-cover"
                                            />
                                        ) : (
                                            <div className="w-16 h-16 rounded-lg bg-blue-100 flex items-center justify-center">
                                                <svg className="w-8 h-8 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                                                </svg>
                                            </div>
                                        )}
                                        <div className="flex-1">
                                            <h3 className="text-lg font-semibold text-gray-900">{org.name}</h3>
                                            <p className="text-sm text-gray-600 mt-1 line-clamp-2">{org.description}</p>
                                            <div className="flex items-center gap-2 mt-2">
                                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                                                    {org.members.length} members
                                                </span>
                                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                                                    {org.problems.length} problems
                                                </span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Active Sessions Section */}
                                    <div className="mb-6">
                                        <div className="flex justify-between items-center mb-3">
                                            <h4 className="text-sm font-medium text-gray-900">Active Sessions</h4>
                                            {loadingSessions[org._id] && (
                                                <svg className="animate-spin h-4 w-4 text-blue-600" fill="none" viewBox="0 0 24 24">
                                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                                </svg>
                                            )}
                                        </div>
                                        
                                        {loadingSessions[org._id] ? (
                                            <div className="text-center py-4">
                                                <p className="text-gray-500">Loading sessions...</p>
                                            </div>
                                        ) : org.activeSessions && org.activeSessions.length > 0 ? (
                                            <div className="space-y-2">
                                                {org.activeSessions.map((session) => (
                                                    <div key={session._id} className="p-3 bg-green-50 border border-green-200 rounded-lg">
                                                        <div className="flex justify-between items-start">
                                                            <div>
                                                                <p className="text-sm font-medium text-gray-900">{session.problem}</p>
                                                                <div className="flex items-center gap-2 mt-1">
                                                                    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${session.difficulty === "easy"
                                                                            ? "bg-green-100 text-green-800"
                                                                            : session.difficulty === "medium"
                                                                                ? "bg-yellow-100 text-yellow-800"
                                                                                : "bg-red-100 text-red-800"
                                                                        }`}>
                                                                        {session.difficulty}
                                                                    </span>
                                                                    <span className="text-xs text-gray-500">
                                                                        Hosted by: {session.host?.name}
                                                                    </span>
                                                                </div>
                                                            </div>
                                                            {session.participant ? (
                                                                <span className="inline-flex items-center px-2 py-1 rounded text-xs font-medium bg-gray-100 text-gray-800">
                                                                    Full
                                                                </span>
                                                            ) : (
                                                                <span className="inline-flex items-center px-2 py-1 rounded text-xs font-medium bg-blue-100 text-blue-800">
                                                                    Waiting for participant
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        ) : (
                                            <div className="text-center py-4 bg-gray-50 rounded-lg">
                                                <p className="text-gray-500">No active sessions. Create one for members to join!</p>
                                            </div>
                                        )}
                                    </div>

                                    {/* Problems List */}
                                    <div className="mt-6">
                                        <h4 className="text-sm font-medium text-gray-900 mb-3">Organization Problems</h4>
                                        <div className="space-y-2">
                                            {org.problems.slice(0, 3).map((prob, idx) => {
                                                const hasSession = hasActiveSession(org, prob.problemId?._id);
                                                const isLoading = creatingSession[`${org._id}_${prob.problemId?._id}`];
                                                return (
                                                    <div
                                                        key={idx}
                                                        className={`p-3 rounded-lg transition duration-150 ${hasSession
                                                                ? "bg-green-50 border border-green-200"
                                                                : "bg-gray-50 hover:bg-gray-100"
                                                            }`}
                                                    >
                                                        <div className="flex items-center justify-between">
                                                            <div className="flex-1">
                                                                <p className="text-sm font-medium text-gray-900">
                                                                    {prob.problemId?.title || "Problem"}
                                                                </p>
                                                                <div className="flex items-center gap-2 mt-1">
                                                                    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${prob.difficulty === "easy"
                                                                            ? "bg-green-100 text-green-800"
                                                                            : prob.difficulty === "medium"
                                                                                ? "bg-yellow-100 text-yellow-800"
                                                                                : "bg-red-100 text-red-800"
                                                                        }`}>
                                                                        {prob.difficulty}
                                                                    </span>
                                                                    {hasSession && (
                                                                        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-green-100 text-green-800">
                                                                            Active Session
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            </div>
                                                            <div className="ml-2">
                                                                {isLoading ? (
                                                                    <button
                                                                        disabled
                                                                        className="p-2 text-gray-400 cursor-not-allowed"
                                                                    >
                                                                        <svg className="animate-spin h-5 w-5" fill="none" viewBox="0 0 24 24">
                                                                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                                                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                                                        </svg>
                                                                    </button>
                                                                ) : hasSession ? (
                                                                    <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                                                                        Session Active
                                                                    </span>
                                                                ) : (
                                                                    <button
                                                                        onClick={() => handleCreateOrganizationSession(org._id, prob.problemId)}
                                                                        className="p-2 text-blue-600 hover:text-blue-800 hover:bg-blue-50 rounded-full transition duration-150"
                                                                        title="Create Session"
                                                                    >
                                                                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                                                                        </svg>
                                                                    </button>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                            {org.problems.length === 0 && (
                                                <p className="text-sm text-gray-500 italic text-center py-4">No problems added yet</p>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                {/* Actions */}
                                <div className="border-t border-gray-200 px-6 py-4 bg-gray-50">
                                    <div className="flex flex-wrap gap-2">
                                        <button
                                            onClick={() => setOpenMembersDialog(org)}
                                            className="flex-1 inline-flex items-center justify-center gap-2 px-3 py-2 border border-gray-300 shadow-sm text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                                        >
                                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197m13.67 3.645a21.953 21.953 0 01-7.67 1.552" />
                                            </svg>
                                            Members
                                        </button>
                                        <button
                                            onClick={() => setOpenInviteDialog(org._id)}
                                            className="flex-1 inline-flex items-center justify-center gap-2 px-3 py-2 border border-gray-300 shadow-sm text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                                        >
                                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                                            </svg>
                                            Invite
                                        </button>
                                        <button
                                            onClick={() => setOpenAddProblemDialog(org._id)}
                                            className="flex-1 inline-flex items-center justify-center gap-2 px-3 py-2 border border-gray-300 shadow-sm text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                                        >
                                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                            </svg>
                                            Add Problem
                                        </button>
                                    </div>
                                </div>
                            </div>
                        ))}

                        {organizations.length === 0 && (
                            <div className="col-span-full">
                                <div className="text-center py-12">
                                    <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                                    </svg>
                                    <h3 className="mt-2 text-sm font-medium text-gray-900">No organizations</h3>
                                    <p className="mt-1 text-sm text-gray-500">Get started by creating a new organization.</p>
                                    <div className="mt-6">
                                        <button
                                            onClick={() => setOpenCreateDialog(true)}
                                            className="inline-flex items-center px-4 py-2 border border-transparent shadow-sm text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                                        >
                                            <svg className="-ml-1 mr-2 h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                                            </svg>
                                            New Organization
                                        </button>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {activeTab === "problems" && (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {problems.map((problem) => (
                            <div key={problem._id} className="bg-white rounded-xl shadow-md overflow-hidden border border-gray-200">
                                <div className="p-6">
                                    <h3 className="text-lg font-semibold text-gray-900 mb-2">{problem.title}</h3>
                                    <div className="flex items-center gap-2 mb-4">
                                        <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium 
                                                ${problem.difficulty === "Easy" ? "bg-green-100 text-green-800" : 
                                                problem.difficulty === "Medium" ? "bg-yellow-100 text-yellow-800" : 
                                                "bg-red-100 text-red-800"
                                                }`
                                            }
                                        >
                                            {problem.difficulty}
                                        </span>
                                        <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-blue-100 text-blue-800">
                                            {problem.category}
                                        </span>
                                    </div>
                                    <p className="text-gray-600 text-sm line-clamp-3 mb-4">
                                        {problem.description?.text?.substring(0, 150)}...
                                    </p>
                                    <div className="flex justify-end">
                                        <a
                                            href={`/problem/${problem._id}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="text-blue-600 hover:text-blue-800 font-medium text-sm"
                                        >
                                            View Details →
                                        </a>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Create Organization Dialog */}
            {openCreateDialog && (
                <div className="fixed inset-0 bg-gray-500 bg-opacity-75 flex items-center justify-center p-4 z-50">
                    <div className="bg-white rounded-lg shadow-xl max-w-md w-full">
                        <div className="p-6">
                            <h3 className="text-lg font-medium text-gray-900 mb-4">Create New Organization</h3>
                            <div className="space-y-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                        Clerk Organization ID
                                    </label>
                                    <input
                                        type="text"
                                        value={newOrg.clerkOrganizationId}
                                        onChange={(e) => setNewOrg({ ...newOrg, clerkOrganizationId: e.target.value })}
                                        className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                                        placeholder="org_..."
                                        disabled
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                        Organization Name
                                    </label>
                                    <input
                                        type="text"
                                        value={newOrg.name}
                                        onChange={(e) => setNewOrg({ ...newOrg, name: e.target.value })}
                                        className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                                        placeholder="Enter organization name"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                        Description
                                    </label>
                                    <textarea
                                        value={newOrg.description}
                                        onChange={(e) => setNewOrg({ ...newOrg, description: e.target.value })}
                                        rows={3}
                                        className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                                        placeholder="Describe your organization"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                        Image URL
                                    </label>
                                    <input
                                        type="text"
                                        value={newOrg.imageUrl}
                                        onChange={(e) => setNewOrg({ ...newOrg, imageUrl: e.target.value })}
                                        className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                                        placeholder="https://example.com/image.jpg"
                                    />
                                </div>
                            </div>
                        </div>
                        <div className="bg-gray-50 px-6 py-4 rounded-b-lg flex justify-end space-x-3">
                            <button
                                onClick={() => setOpenCreateDialog(false)}
                                className="px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleCreateOrganization}
                                className="px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                            >
                                Create
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Invite Member Dialog */}
            {openInviteDialog && (
                <div className="fixed inset-0 bg-gray-500 bg-opacity-75 flex items-center justify-center p-4 z-50">
                    <div className="bg-white rounded-lg shadow-xl max-w-md w-full">
                        <div className="p-6">
                            <h3 className="text-lg font-medium text-gray-900 mb-4">Invite Member</h3>
                            <div className="space-y-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                        Member Email
                                    </label>
                                    <input
                                        type="email"
                                        value={inviteData.email}
                                        onChange={(e) => setInviteData({ ...inviteData, email: e.target.value })}
                                        className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                                        placeholder="member@example.com"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                        Message (Optional)
                                    </label>
                                    <textarea
                                        value={inviteData.message}
                                        onChange={(e) => setInviteData({ ...inviteData, message: e.target.value })}
                                        rows={3}
                                        className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                                        placeholder="Add a personal message..."
                                    />
                                </div>
                            </div>
                        </div>
                        <div className="bg-gray-50 px-6 py-4 rounded-b-lg flex justify-end space-x-3">
                            <button
                                onClick={() => {
                                    setOpenInviteDialog(null);
                                    setInviteData({ email: "", message: "" });
                                }}
                                className="px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={() => handleInviteMember(openInviteDialog)}
                                className="px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                            >
                                Send Invitation
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Members Dialog */}
            {openMembersDialog && (
                <div className="fixed inset-0 bg-gray-500 bg-opacity-75 flex items-center justify-center p-4 z-50">
                    <div className="bg-white rounded-lg shadow-xl max-w-lg w-full max-h-[80vh] overflow-hidden flex flex-col">
                        <div className="p-6">
                            <h3 className="text-lg font-medium text-gray-900 mb-4">
                                {openMembersDialog.name} - Members
                            </h3>
                            <div className="overflow-y-auto max-h-[50vh]">
                                {openMembersDialog.members.length === 0 ? (
                                    <p className="text-center text-gray-500 py-8">No members yet</p>
                                ) : (
                                    <div className="space-y-3">
                                        {openMembersDialog.members.map((member) => (
                                            <div key={member.userId._id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                                                <div className="flex items-center gap-3">
                                                    {member.userId.profileImage ? (
                                                        <img
                                                            src={member.userId.profileImage}
                                                            alt={member.userId.name}
                                                            className="w-10 h-10 rounded-full"
                                                        />
                                                    ) : (
                                                        <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center">
                                                            <span className="text-blue-600 font-medium">
                                                                {member.userId.name.charAt(0)}
                                                            </span>
                                                        </div>
                                                    )}
                                                    <div>
                                                        <p className="font-medium text-gray-900">{member.userId.name}</p>
                                                        <p className="text-sm text-gray-600">{member.userId.email}</p>
                                                        <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium mt-1 ${member.role === "admin"
                                                                ? "bg-purple-100 text-purple-800"
                                                                : "bg-green-100 text-green-800"
                                                            }`}>
                                                            {member.role}
                                                        </span>
                                                    </div>
                                                </div>
                                                {member.role !== "admin" && (
                                                    <button
                                                        onClick={() => handleRemoveMember(openMembersDialog._id, member.userId._id, member.userId.name)}
                                                        className="p-2 text-red-600 hover:text-red-800 hover:bg-red-50 rounded-full transition duration-150"
                                                        title="Remove Member"
                                                    >
                                                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                                        </svg>
                                                    </button>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                        <div className="bg-gray-50 px-6 py-4 rounded-b-lg">
                            <button
                                onClick={() => setOpenMembersDialog(null)}
                                className="w-full px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Add Problem Dialog */}
            {openAddProblemDialog && (
                <div className="fixed inset-0 bg-gray-500 bg-opacity-75 flex items-center justify-center p-4 z-50">
                    <div className="bg-white rounded-lg shadow-xl max-w-md w-full">
                        <div className="p-6">
                            <h3 className="text-lg font-medium text-gray-900 mb-4">Add Problem to Organization</h3>
                            <div className="space-y-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                        Select Problem
                                    </label>
                                    <select
                                        value={selectedProblem}
                                        onChange={(e) => setSelectedProblem(e.target.value)}
                                        className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                                    >
                                        <option value="">Choose a problem</option>
                                        {problems.map((problem) => (
                                            <option key={problem._id} value={problem._id}>
                                                {problem.title} ({problem.difficulty})
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                {selectedProblem && (
                                    <div className="p-3 bg-blue-50 rounded-md">
                                        <p className="text-sm text-blue-800">
                                            This problem will be available to all organization members for practice sessions.
                                        </p>
                                    </div>
                                )}
                            </div>
                        </div>
                        <div className="bg-gray-50 px-6 py-4 rounded-b-lg flex justify-end space-x-3">
                            <button
                                onClick={() => {
                                    setOpenAddProblemDialog(null);
                                    setSelectedProblem("");
                                }}
                                className="px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={() => handleAddProblem(openAddProblemDialog)}
                                disabled={!selectedProblem}
                                className={`px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white ${selectedProblem
                                        ? "bg-blue-600 hover:bg-blue-700"
                                        : "bg-gray-300 cursor-not-allowed"
                                    } focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500`}
                            >
                                Add Problem
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default OrgManagement;