import { useUser } from "@clerk/clerk-react";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { useNavigate } from "react-router";
import { organizationApi } from "../api/organizations";
import Navbar from "../components/Navbar";

function InvitationPage() {
    const { user } = useUser();
    const navigate = useNavigate();

    const [invitations, setInvitations] = useState([]);
    const [organizations, setOrganizations] = useState([]);
    const [editMode, setEditMode] = useState(false);
    const [userInfo, setUserInfo] = useState({
        name: "",
        email: "",
        bio: "",
    });
    const [activeSessions, setActiveSessions] = useState({});
    const [loadingSessions, setLoadingSessions] = useState({});
    const [joiningSession, setJoiningSession] = useState(null);

    useEffect(() => {
        if (user) {
            setUserInfo({
                name: `${user.firstName || ""} ${user.lastName || ""}`.trim(),
                email: user.primaryEmailAddress?.emailAddress || "",
                bio: "",
            });
            loadData();
        }
    }, [user]);

    const loadData = async () => {
        try {
            const [invitationsRes, orgsRes] = await Promise.all([
                organizationApi.getPendingInvitations(),
                organizationApi.getUserOrganizations(),
            ]);
            setInvitations(invitationsRes.invitations);
            setOrganizations(orgsRes.organizations);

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
            setActiveSessions(prev => ({
                ...prev,
                [orgId]: res.sessions
            }));
        } catch (error) {
            console.error(`Error loading sessions for org ${orgId}:`, error);
            setActiveSessions(prev => ({ ...prev, [orgId]: [] }));
        } finally {
            setLoadingSessions(prev => ({ ...prev, [orgId]: false }));
        }
    };

    const handleRespondToInvitation = async (invitationId, action) => {
        try {
            await organizationApi.respondToInvitation(invitationId, action);
            toast.success(`Invitation ${action}ed`);
            loadData();
        } catch (error) {
            toast.error(error || "Error responding to invitation");
        }
    };

    const handleUpdateProfile = async () => {
        try {
            // Add your profile update API call here
            setEditMode(false);
            toast.success("Profile updated successfully");
        } catch (error) {
            toast.error("Error updating profile");
        }
    };

    const handleJoinSession = async (sessionId, problemTitle) => {
        setJoiningSession(sessionId);
        try {
            const res = await organizationApi.joinOrganizationSession(sessionId);
            toast.success("Successfully joined session!");
            // Navigate to the session with problem title in URL
            navigate(`/session/${sessionId}/${encodeURIComponent(problemTitle)}`);
        } catch (error) {
            toast.error(error?.response?.data?.message || "Failed to join session");
        } finally {
            setJoiningSession(null);
        }
    };

    const handleLoadOrganizationProblems = async (orgId) => {
        try {
            const res = await organizationApi.getOrganizationProblems(orgId);
            setOpenSessionDialog({
                orgId,
                problems: res.problems,
            });
        } catch (error) {
            toast.error(error || "Error loading problems");
        }
    };

    if (!user) return null;

    return (
        <div className="min-h-screen bg-gray-50">
            <Navbar />
            <div className="max-w-7xl mx-auto p-4 md:p-6">
                <h1 className="text-3xl font-bold text-gray-900 mb-8">My Dashboard</h1>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Left Column - Personal Info */}
                    <div className="lg:col-span-1 space-y-6">
                        {/* Personal Information Card */}
                        <div className="bg-white rounded-xl shadow-md border border-gray-200">
                            <div className="p-6">
                                <div className="flex justify-between items-center mb-6">
                                    <h2 className="text-lg font-semibold text-gray-900">Personal Information</h2>
                                    <button
                                        onClick={() => setEditMode(!editMode)}
                                        className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full transition duration-150"
                                    >
                                        {editMode ? (
                                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                            </svg>
                                        ) : (
                                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                                            </svg>
                                        )}
                                    </button>
                                </div>

                                {editMode ? (
                                    <div className="space-y-4">
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1">
                                                Name
                                            </label>
                                            <input
                                                type="text"
                                                value={userInfo.name}
                                                onChange={(e) => setUserInfo({ ...userInfo, name: e.target.value })}
                                                className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1">
                                                Email
                                            </label>
                                            <input
                                                type="email"
                                                value={userInfo.email}
                                                onChange={(e) => setUserInfo({ ...userInfo, email: e.target.value })}
                                                className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1">
                                                Bio
                                            </label>
                                            <textarea
                                                value={userInfo.bio}
                                                onChange={(e) => setUserInfo({ ...userInfo, bio: e.target.value })}
                                                rows={3}
                                                className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                                            />
                                        </div>
                                        <button
                                            onClick={handleUpdateProfile}
                                            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2 px-4 rounded-md transition duration-200"
                                        >
                                            Save Changes
                                        </button>
                                    </div>
                                ) : (
                                    <div>
                                        <div className="flex items-center gap-4 mb-6">
                                            <div className="relative">
                                                {user.imageUrl ? (
                                                    <img
                                                        src={user.imageUrl}
                                                        alt={userInfo.name}
                                                        className="w-20 h-20 rounded-full border-2 border-white shadow"
                                                    />
                                                ) : (
                                                    <div className="w-20 h-20 rounded-full bg-blue-100 border-2 border-white shadow flex items-center justify-center">
                                                        <span className="text-2xl font-bold text-blue-600">
                                                            {userInfo.name.charAt(0)}
                                                        </span>
                                                    </div>
                                                )}
                                                <div className="absolute bottom-0 right-0 w-6 h-6 bg-green-500 rounded-full border-2 border-white"></div>
                                            </div>
                                            <div>
                                                <h3 className="text-xl font-bold text-gray-900">{userInfo.name}</h3>
                                                <p className="text-gray-600">{userInfo.email}</p>
                                                <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-blue-100 text-blue-800 mt-2">
                                                    Member
                                                </span>
                                            </div>
                                        </div>
                                        {userInfo.bio && (
                                            <div className="mt-4 p-3 bg-gray-50 rounded-lg">
                                                <p className="text-gray-700">{userInfo.bio}</p>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Pending Invitations Card */}
                        {invitations.length > 0 && (
                            <div className="bg-white rounded-xl shadow-md border border-gray-200">
                                <div className="p-6">
                                    <h2 className="text-lg font-semibold text-gray-900 mb-4">
                                        Pending Invitations ({invitations.length})
                                    </h2>
                                    <div className="space-y-3">
                                        {invitations.map((invitation) => (
                                            <div key={invitation._id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                                                <div className="flex items-center gap-3">
                                                    {invitation.organizationId?.imageUrl ? (
                                                        <img
                                                            src={invitation.organizationId.imageUrl}
                                                            alt={invitation.organizationId.name}
                                                            className="w-10 h-10 rounded-lg"
                                                        />
                                                    ) : (
                                                        <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center">
                                                            <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                                                            </svg>
                                                        </div>
                                                    )}
                                                    <div>
                                                        <p className="font-medium text-gray-900">{invitation.organizationId?.name}</p>
                                                        <p className="text-sm text-gray-600">
                                                            Invited by {invitation.inviterId?.name || "Admin"}
                                                        </p>
                                                    </div>
                                                </div>
                                                <div className="flex gap-2">
                                                    <button
                                                        onClick={() => handleRespondToInvitation(invitation._id, "accept")}
                                                        className="p-2 bg-green-100 text-green-700 hover:bg-green-200 rounded-lg transition duration-150"
                                                        title="Accept"
                                                    >
                                                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                                        </svg>
                                                    </button>
                                                    <button
                                                        onClick={() => handleRespondToInvitation(invitation._id, "reject")}
                                                        className="p-2 bg-red-100 text-red-700 hover:bg-red-200 rounded-lg transition duration-150"
                                                        title="Reject"
                                                    >
                                                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                                        </svg>
                                                    </button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Right Column - Organizations */}
                    <div className="lg:col-span-2">
                        <div className="flex justify-between items-center mb-6">
                            <h2 className="text-2xl font-bold text-gray-900">My Organizations</h2>
                            <div className="text-sm text-gray-600">
                                {organizations.length} organization{organizations.length !== 1 ? 's' : ''}
                            </div>
                        </div>

                        {organizations.length === 0 ? (
                            <div className="bg-white rounded-xl shadow-md border border-gray-200 p-8 text-center">
                                <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                                </svg>
                                <h3 className="mt-4 text-lg font-medium text-gray-900">No organizations yet</h3>
                                <p className="mt-2 text-gray-600 max-w-sm mx-auto">
                                    You haven't joined any organizations yet. Accept an invitation to get started with collaborative practice!
                                </p>
                            </div>
                        ) : (
                            <div className="space-y-6">
                                {organizations.map((org) => {
                                    const orgSessions = activeSessions[org._id] || [];
                                    const isLoading = loadingSessions[org._id];
                                    return (
                                        <div key={org._id} className="bg-white rounded-xl shadow-md border border-gray-200 overflow-hidden">
                                            <div className="p-6">
                                                {/* Organization Header */}
                                                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
                                                    <div className="flex items-center gap-4">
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
                                                        <div>
                                                            <h3 className="text-xl font-bold text-gray-900">{org.name}</h3>
                                                            <p className="text-gray-600 mt-1">{org.description}</p>
                                                            <div className="flex gap-3 mt-2">
                                                                <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-blue-100 text-blue-800">
                                                                    {org.members.length} members
                                                                </span>
                                                                <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-green-100 text-green-800">
                                                                    {org.problems.length} problems
                                                                </span>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Active Sessions Section */}
                                                <div className="border-t border-gray-200 pt-6 mb-6">
                                                    <div className="flex justify-between items-center mb-4">
                                                        <h4 className="text-sm font-semibold text-gray-900 uppercase tracking-wider">
                                                            Active Sessions
                                                        </h4>
                                                        {isLoading && (
                                                            <svg className="animate-spin h-4 w-4 text-blue-600" fill="none" viewBox="0 0 24 24">
                                                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                                            </svg>
                                                        )}
                                                    </div>

                                                    {isLoading ? (
                                                        <div className="text-center py-4">
                                                            <p className="text-gray-500">Loading sessions...</p>
                                                        </div>
                                                    ) : orgSessions.length === 0 ? (
                                                        <div className="text-center py-4 bg-gray-50 rounded-lg">
                                                            <p className="text-gray-500">No active sessions. The admin may create one soon.</p>
                                                        </div>
                                                    ) : (
                                                        <div className="space-y-3">
                                                            {orgSessions.map((session) => (
                                                                <div key={session._id} className="p-4 border border-gray-200 rounded-lg hover:border-blue-300 transition duration-150">
                                                                    <div className="flex justify-between items-start mb-2">
                                                                        <div>
                                                                            <h5 className="font-medium text-gray-900">{session.problem}</h5>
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
                                                                        <div>
                                                                            {session.participant ? (
                                                                                <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
                                                                                    Full
                                                                                </span>
                                                                            ) : (
                                                                                <button
                                                                                    onClick={() => handleJoinSession(session._id, session.problem)}
                                                                                    disabled={joiningSession === session._id}
                                                                                    className={`px-4 py-2 rounded-md text-sm font-medium ${joiningSession === session._id
                                                                                        ? "bg-blue-400 cursor-not-allowed"
                                                                                        : "bg-blue-600 hover:bg-blue-700"
                                                                                        } text-white transition duration-150 flex items-center gap-2`}
                                                                                >
                                                                                    {joiningSession === session._id ? (
                                                                                        <>
                                                                                            <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
                                                                                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                                                                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                                                                            </svg>
                                                                                            Joining...
                                                                                        </>
                                                                                    ) : (
                                                                                        "Join Session"
                                                                                    )}
                                                                                </button>
                                                                            )}
                                                                        </div>
                                                                    </div>
                                                                    {session.problemId?.category && (
                                                                        <p className="text-sm text-gray-600">
                                                                            Category: {session.problemId.category}
                                                                        </p>
                                                                    )}
                                                                </div>
                                                            ))}
                                                        </div>
                                                    )}
                                                </div>

                                                {/* Available Problems Section */}
                                                <div className="border-t border-gray-200 pt-6">
                                                    <h4 className="text-sm font-semibold text-gray-900 uppercase tracking-wider mb-4">
                                                        Available Problems
                                                    </h4>
                                                    {org.problems.length === 0 ? (
                                                        <p className="text-center text-gray-500 py-4">No problems available in this organization</p>
                                                    ) : (
                                                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                                            {org.problems.slice(0, 6).map((prob, idx) => {
                                                                // Check if there's an active session for this problem
                                                                const hasActiveSession = orgSessions?.some(
                                                                    session => session.problemId?._id?.toString() === prob.problemId?._id?.toString()
                                                                );

                                                                return (
                                                                    <div
                                                                        key={idx}
                                                                        className={`p-4 border border-gray-200 rounded-lg ${hasActiveSession
                                                                            ? "border-green-300 bg-green-50"
                                                                            : "hover:border-blue-300 hover:bg-blue-50"
                                                                            } cursor-pointer transition duration-150 group`}
                                                                    >
                                                                        <div className="flex justify-between items-start mb-2">
                                                                            <h5 className="font-medium text-gray-900 line-clamp-1 group-hover:text-blue-700">
                                                                                {prob.problemId?.title || "Problem"}
                                                                            </h5>
                                                                            <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${prob.difficulty === "easy"
                                                                                ? "bg-green-100 text-green-800"
                                                                                : prob.difficulty === "medium"
                                                                                    ? "bg-yellow-100 text-yellow-800"
                                                                                    : "bg-red-100 text-red-800"
                                                                                }`}>
                                                                                {prob.difficulty}
                                                                            </span>
                                                                        </div>
                                                                        <p className="text-sm text-gray-600 line-clamp-2">
                                                                            {prob.problemId?.category || "Practice problem"}
                                                                        </p>
                                                                        <div className="mt-3">
                                                                            {hasActiveSession ? (
                                                                                <div className="text-green-700 text-sm font-medium flex items-center gap-1">
                                                                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                                                                    </svg>
                                                                                    Active session available!
                                                                                </div>
                                                                            ) : (
                                                                                <div className="text-gray-500 text-sm">
                                                                                    Wait for admin to create session
                                                                                </div>
                                                                            )}
                                                                        </div>
                                                                    </div>
                                                                );
                                                            })}
                                                        </div>
                                                    )}
                                                    {org.problems.length > 6 && (
                                                        <div className="text-center mt-4">
                                                            <button
                                                                onClick={() => handleLoadOrganizationProblems(org._id)}
                                                                className="text-blue-600 hover:text-blue-800 font-medium text-sm"
                                                            >
                                                                View all {org.problems.length} problems →
                                                            </button>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}

export default InvitationPage;