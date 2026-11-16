import "./Sidebar.css";

type SidebarProps = {
    currentPage: "jobs" | "progress";
};

export default function Sidebar({ currentPage }: SidebarProps) {
    return (
        <aside className="trackly-app-sidebar">
            <div className="trackly-app-brand">
                <img src="/trackly-logo.svg" alt="Trackly" />
                <small>Application Tracker</small>
            </div>

            <nav aria-label="Trackly navigation">
                <a href="/" aria-current={currentPage === "jobs" ? "page" : undefined}>
                    <svg viewBox="0 0 16 16" aria-hidden="true">
                        <rect x="2.5" y="2.5" width="11" height="11" rx="1.5" />
                        <path d="M5 6h6M5 8h6M5 10h6" />
                    </svg>
                    Job List
                </a>

                <a href="/progress" aria-current={currentPage === "progress" ? "page" : undefined}>
                    <svg viewBox="0 0 16 16" aria-hidden="true">
                        <circle cx="8" cy="8" r="5.5" />
                        <path d="M8 5v3h2.5" />
                    </svg>
                    Application Progress
                </a>
            </nav>
        </aside>
    );
}