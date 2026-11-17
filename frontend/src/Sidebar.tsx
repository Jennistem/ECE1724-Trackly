
import "./Sidebar.css";

type SidebarProps = {
    currentPage: "jobs" | "progress" | "analytics";
};

export default function Sidebar({ currentPage }: SidebarProps) {
    return (
        <aside className="trackly-app-sidebar">
            <div className="trackly-app-brand">
                <img src="/trackly-logo.svg" alt="Trackly" />
                <small>Application Tracker</small>
            </div>

            <nav aria-label="Trackly navigation">
                <a
                    href="/"
                    aria-current={currentPage === "jobs" ? "page" : undefined}
                >
                    <svg viewBox="0 0 16 16" aria-hidden="true">
                        <rect x="2.5" y="2.5" width="11" height="11" rx="1.5" />
                        <path d="M5 6h6M5 8h6M5 10h6" />
                    </svg>
                    Job List
                </a>

                <a
                    href="/progress"
                    aria-current={currentPage === "progress" ? "page" : undefined}
                >
                    <svg viewBox="0 0 16 16" aria-hidden="true">
                        <circle cx="8" cy="8" r="5.5" />
                        <path d="M8 5v3h2.5" />
                    </svg>
                    Application Progress
                </a>

                <a
                    href="/analytics"
                    aria-current={currentPage === "analytics" ? "page" : undefined}
                >
                    <svg viewBox="0 0 16 16" aria-hidden="true">
                        <path d="M2.5 13.5V2.5" />
                        <path d="M2.5 13.5h11" />
                        <rect x="4.5" y="8.5" width="2" height="3" rx="0.4" />
                        <rect x="7.5" y="5.5" width="2" height="6" rx="0.4" />
                        <rect x="10.5" y="3.5" width="2" height="8" rx="0.4" />
                    </svg>
                    Outcome Analytics
                </a>
            </nav>
        </aside>
    );
}
