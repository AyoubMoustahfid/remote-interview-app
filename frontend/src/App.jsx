import { useUser } from "@clerk/clerk-react";
import { useEffect } from "react";
import { Navigate, Route, Routes } from "react-router";
import HomePage from "./pages/HomePage";

import { Toaster } from "react-hot-toast";
import { sessionApi } from "./api/sessions";
import DashboardPage from "./pages/DashboardPage";
import InvitationPage from "./pages/Invitation";
import OrgManagement from "./pages/OrgManagement";
import ProblemPage from "./pages/ProblemPage";
import ProblemsPage from "./pages/ProblemsPage";
import SessionPage from "./pages/SessionPage";

function App() {
    const { isSignedIn, isLoaded, user } = useUser();

    // Sync user with backend when they sign in
    useEffect(() => {
        if (isSignedIn && user) {
            // Get all organization memberships
            const organizations = user.organizationMemberships?.map(membership => ({
                organizationId: membership.organization.id,
                organizationName: membership.organization.name,
                organizationImageUrl: membership.organization.imageUrl,
                roleName: membership.roleName,
                isPrimary: membership.organization.id === user.primaryOrganizationId // Assuming Clerk has this
            })) || [];


            sessionApi.syncUser({
                clerkId: user.id,
                email: user.primaryEmailAddress?.emailAddress,
                firstName: user.firstName,
                lastName: user.lastName,
                imageUrl: user.imageUrl,
                organizations: organizations,
                primaryOrganizationId: organizations.length > 0 ? organizations[0].organizationId : null
            }).catch((error) => {
                console.warn("User sync warning:", error.message || error);
            });
        }
    }, [isSignedIn, user]);

    // this will get rid of the flickering effect
    if (!isLoaded) return null;

    return (
        <>
            <Routes>
                <Route path="/" element={!isSignedIn ? <HomePage /> : <Navigate to={"/dashboard"} />} />
                <Route path="/dashboard" element={isSignedIn ? <DashboardPage /> : <Navigate to={"/"} />} />
                <Route path="/problems" element={isSignedIn ? <ProblemsPage /> : <Navigate to={"/"} />} />
                <Route path="/problem/:id" element={isSignedIn ? <ProblemPage /> : <Navigate to={"/"} />} />
                <Route path="/session/:id/:problem" element={isSignedIn ? <SessionPage /> : <Navigate to={"/"} />} />

                <Route path="/org-management" element={isSignedIn ? <OrgManagement /> : <Navigate to={"/"} />} />
                <Route path="/invitations" element={isSignedIn ? <InvitationPage /> : <Navigate to={"/"} />} />
            </Routes>

            <Toaster toastOptions={{ duration: 3000 }} />
        </>
    );
}

export default App;