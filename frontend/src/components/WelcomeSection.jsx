import { useUser } from "@clerk/clerk-react";
import { ArrowRightIcon, SparklesIcon, ZapIcon } from "lucide-react";

function WelcomeSection({ onCreateSession }) {
    const { user } = useUser();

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

    return (
        <div className="relative overflow-hidden container mx-auto">
            <div className="flex items-center justify-between py-16">
                <div>
                    <div className="flex items-center gap-3 mb-4">
                        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-primary to-secondary flex items-center justify-center">
                            <SparklesIcon className="w-6 h-6 text-white" />
                        </div>
                        <h1 className="text-5xl font-black bg-gradient-to-r from-primary via-secondary to-accent bg-clip-text text-transparent">
                            Welcome back, {user?.firstName || "there"}!
                        </h1>
                    </div>
                    <p className="text-xl text-base-content/60 ml-16">
                        Ready to level up your coding skills?
                    </p>
                </div>
                {isOrgCreator && (
                    <button
                        onClick={onCreateSession}
                        className="group px-8 py-4 bg-gradient-to-r from-primary to-secondary rounded-2xl transition-all duration-200 hover:opacity-90"
                    >
                        <div className="flex items-center gap-3 text-white font-bold text-lg">
                            <ZapIcon className="w-6 h-6" />
                            <span>Create Session</span>
                            <ArrowRightIcon className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                        </div>
                    </button>
                )}
            </div>
        </div>
    );
}

export default WelcomeSection;
