import { UserButton, useUser } from "@clerk/clerk-react";
import { BookOpenIcon, Building, CirclePlus, LayoutDashboardIcon, SparklesIcon } from "lucide-react";
import { Link, useLocation } from "react-router";

function Navbar() {
    const location = useLocation();
    const { user } = useUser()

    const isActive = (path) => location.pathname === path;

    // Check if user is an admin/owner in any organization
    const isOrgAdmin = !!(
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

    // Check if user is a member (not admin) in any organization
    const isOrgMember = !!(
        user &&
        Array.isArray(user.organizationMemberships) &&
        user.organizationMemberships.some((m) =>
            m?.role === "org:member" || 
            m?.roleName === "Member" ||
            m?.role === "member"
        ) &&
        // Ensure they're not an admin in any organization
        !isOrgAdmin
    );

    // Check if user belongs to any organization (admin or member)
    const hasOrganizationMemberships = !!(
        user &&
        Array.isArray(user.organizationMemberships) &&
        user.organizationMemberships.length > 0
    );

    return (
        <nav className="bg-base-100/80 backdrop-blur-md border-b border-primary/20 sticky top-0 z-50 shadow-lg">
            <div className="max-w-7xl mx-auto p-4 flex items-center justify-between">
                {/* LOGO */}
                <Link
                    to="/"
                    className="group flex items-center gap-3 hover:scale-105 transition-transform duration-200"
                >
                    <div className="size-10 rounded-xl bg-gradient-to-r from-primary via-secondary to-accent flex items-center justify-center shadow-lg ">
                        <SparklesIcon className="size-6 text-white" />
                    </div>

                    <div className="flex flex-col">
                        <span className="font-black text-xl bg-gradient-to-r from-primary via-secondary to-accent bg-clip-text text-transparent font-mono tracking-wider">
                            Code Review
                        </span>
                        <span className="text-xs text-base-content/60 font-medium -mt-1">Code Together</span>
                    </div>
                </Link>

                <div className="flex items-center gap-1">
                    {/* INVITATIONS LINK - Only show for members (non-admins) */}
                    {isOrgMember && (
                        <Link
                            to={"/invitations"}
                            className={`px-4 py-2.5 rounded-lg transition-all duration-200 
                                ${isActive("/invitations")
                                    ? "bg-primary text-primary-content"
                                    : "hover:bg-base-200 text-base-content/70 hover:text-base-content"
                                }
                            `}
                        >
                            <div className="flex items-center gap-x-2.5">
                                <CirclePlus className="size-4"/>
                                <span className="font-medium hidden sm:inline">Invitations</span>
                            </div>
                        </Link>
                    )}

                    {/* ORG MANAGEMENT & PROBLEMS - Only show for admins */}
                    {isOrgAdmin && (
                        <>
                            <Link
                                to={"/org-management"}
                                className={`px-4 py-2.5 rounded-lg transition-all duration-200 
                                    ${isActive("/org-management")
                                        ? "bg-primary text-primary-content"
                                        : "hover:bg-base-200 text-base-content/70 hover:text-base-content"
                                    }
                                `}
                            >
                                <div className="flex items-center gap-x-2.5">
                                    <Building className="size-4" />
                                    <span className="font-medium hidden sm:inline">Organization</span>
                                </div>
                            </Link>

                            <Link
                                to={"/problems"}
                                className={`px-4 py-2.5 rounded-lg transition-all duration-200 
                                    ${isActive("/problems")
                                        ? "bg-primary text-primary-content"
                                        : "hover:bg-base-200 text-base-content/70 hover:text-base-content"
                                    }
                                `}
                            >
                                <div className="flex items-center gap-x-2.5">
                                    <BookOpenIcon className="size-4" />
                                    <span className="font-medium hidden sm:inline">Problems</span>
                                </div>
                            </Link>
                        </>
                    )}

                    {/* DASHBOARD PAGE LINK - Show for all authenticated users */}
                    <Link
                        to={"/dashboard"}
                        className={`px-4 py-2.5 rounded-lg transition-all duration-200 
                            ${isActive("/dashboard")
                                ? "bg-primary text-primary-content"
                                : "hover:bg-base-200 text-base-content/70 hover:text-base-content"
                            }
                        `}
                    >
                        <div className="flex items-center gap-x-2.5">
                            <LayoutDashboardIcon className="size-4" />
                            <span className="font-medium hidden sm:inline">Dashboard</span>
                        </div>
                    </Link>

                    {/* INVITATIONS LINK - Alternative: Show if user has any org memberships but not admin */}
                    {/* Uncomment this if you want to show invitations to all org members (including admins for receiving invites) */}
                    {/* 
                    {hasOrganizationMemberships && (
                        <Link
                            to={"/invitations"}
                            className={`px-4 py-2.5 rounded-lg transition-all duration-200 
                                ${isActive("/invitations")
                                    ? "bg-primary text-primary-content"
                                    : "hover:bg-base-200 text-base-content/70 hover:text-base-content"
                                }
                            `}
                        >
                            <div className="flex items-center gap-x-2.5">
                                <CirclePlus className="size-4"/>
                                <span className="font-medium hidden sm:inline">Invitations</span>
                            </div>
                        </Link>
                    )}
                    */}

                    <div className="ml-4 mt-2 flex gap-3 items-center">
                        <UserButton />
                        {/* <OrganizationSwitcher /> */}
                    </div>
                </div>
            </div>
        </nav>
    );
}
export default Navbar;