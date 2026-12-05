import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { createPortal } from "react-dom";
import {
  Eye,
  EyeOff,
  Settings,
  Upload,
  Download,
  Trash2,
} from "lucide-react";
import "./Sidebar.css";
import { Button } from "@/components/ui/button";

type SidebarProps = {
    currentPage: "jobs" | "progress" | "analytics";
};

type AccountForm = "username" | "password" | "avatar" | null;

export default function Sidebar({ currentPage }: SidebarProps) {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const detailJobId = Number(searchParams.get("jobId"));
    // Keep Job List active when opening job details from it.
    const openedFromJobList =
        currentPage === "progress" &&
        searchParams.get("from") === "jobs" &&
        Number.isSafeInteger(detailJobId) &&
        detailJobId > 0;
    const activePage = openedFromJobList ? "jobs" : currentPage;
    const [username, setUsername] = useState("");
    const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
    const [avatarError, setAvatarError] = useState("");
    const [avatarSaving, setAvatarSaving] = useState(false);
    const avatarInputRef = useRef<HTMLInputElement>(null);
    const [menuOpen, setMenuOpen] = useState(false);
    const [mobileNavOpen, setMobileNavOpen] = useState(false);
    const menuRef = useRef<HTMLDivElement>(null);

    const [accountForm, setAccountForm] = useState<AccountForm>(null);
    const [newUsername, setNewUsername] = useState("");
    const [currentPassword, setCurrentPassword] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [showCurrentPassword, setShowCurrentPassword] = useState(false);
    const [showNewPassword, setShowNewPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [saving, setSaving] = useState(false);

    // Check the current user session.
    useEffect(() => {
        fetch("/api/auth/me", {
            credentials: "include",
        })
            .then((res) => {
                if (!res.ok) {
                    navigate("/login", { replace: true });
                    return null;
                }
                return res.json();
            })
            .then((data) => {
                if (data) {
                    setUsername(data.user?.username ?? data.username ?? "");
                }
            })
            .catch(() => {
                navigate("/login", { replace: true });
            });
    }, [navigate]);

    // Load the current profile photo.
    useEffect(() => {
        let objectUrl: string | null = null;
        let cancelled = false;

        fetch("/api/auth/avatar", { credentials: "include" })
            .then(async (response) => {
                if (!response.ok) return null;
                return response.blob();
            })
            .then((blob) => {
                if (blob && !cancelled) {
                    objectUrl = URL.createObjectURL(blob);
                    setAvatarUrl(objectUrl);
                }
            })
            .catch(() => {
                if (!cancelled) {
                    setAvatarError("Failed to load profile photo.");
                }
            });

        // Clean up the temporary photo URL.
        return () => {
            cancelled = true;
            if (objectUrl) URL.revokeObjectURL(objectUrl);
        };
    }, []);

    // Close the account menu when clicking outside.
    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (
                menuRef.current &&
                !menuRef.current.contains(event.target as Node)
            ) {
                setMenuOpen(false);
            }
        }

        document.addEventListener("mousedown", handleClickOutside);

        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
        };
    }, []);

    // Reset form fields when opening account settings.
    function openAccountForm(form: AccountForm) {
        setAccountForm(form);
        setAvatarError("");
        setNewUsername(username);
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
        setError("");
        setSuccess("");
        setMenuOpen(false);
        setShowCurrentPassword(false);
        setShowNewPassword(false);
        setShowConfirmPassword(false);
    }

    // Update the username.
    async function handleChangeUsername(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setError("");
        setSuccess("");

        if (!newUsername.trim()) {
            setError("Please enter a username.");
            return;
        }

        setSaving(true);

        try {
            const response = await fetch("/api/auth/username", {
                method: "PATCH",
                headers: {
                    "Content-Type": "application/json",
                },
                credentials: "include",
                body: JSON.stringify({
                    username: newUsername.trim(),
                }),
            });

            const data = await response.json();

            if (!response.ok) {
                setError(data.error || "Failed to update username.");
                return;
            }

            setUsername(data.user.username);
            setSuccess("Username updated successfully!");

            setTimeout(() => {
                setAccountForm(null);
                setSuccess("");
            }, 1500);
        } catch {
            setError("Failed to update username.");
        } finally {
            setSaving(false);
        }
    }

    // Validate and update the password.
    async function handleChangePassword(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setError("");
        setSuccess("");

        if (newPassword.length < 8) {
            setError("New password must be at least 8 characters.");
            return;
        }

        if (newPassword !== confirmPassword) {
            setError("New passwords do not match.");
            return;
        }

        setSaving(true);

        try {
            const response = await fetch("/api/auth/password", {
                method: "PATCH",
                headers: {
                    "Content-Type": "application/json",
                },
                credentials: "include",
                body: JSON.stringify({
                    currentPassword,
                    newPassword,
                }),
            });

            const data = await response.json();

            if (!response.ok) {
                setError(data.error || "Failed to update password.");
                return;
            }

            setCurrentPassword("");
            setNewPassword("");
            setConfirmPassword("");
            setSuccess("Password updated successfully!");

            setTimeout(() => {
                setAccountForm(null);
                setSuccess("");
            }, 1500);
        } catch {
            setError("Failed to update password.");
        } finally {
            setSaving(false);
        }
    }

    // Validate and upload a new profile photo.
    async function handleAvatarUpload(file: File) {
        setAvatarError("");
        setSuccess("");

        if (file.size > 2 * 1024 * 1024) {
            setAvatarError("Image must be 2 MB or smaller.");
            return;
        }

        const formData = new FormData();
        formData.append("avatar", file);

        setAvatarSaving(true);

        try {
            const response = await fetch("/api/auth/avatar", {
                method: "POST",
                credentials: "include",
                body: formData,
            });

            if (!response.ok) {
                const data = await response.json();
                throw new Error(data.error || "Upload failed.");
            }

            // Reload the profile photo after uploading.
            const imageResponse = await fetch("/api/auth/avatar", {
                credentials: "include",
            });

            if (!imageResponse.ok) {
                throw new Error("Failed to load profile photo.");
            }

            const blob = await imageResponse.blob();
            const newUrl = URL.createObjectURL(blob);

            setAvatarUrl((previous) => {
                if (previous) URL.revokeObjectURL(previous);
                return newUrl;
            });

            setSuccess("Profile photo updated successfully!");
        } catch (error) {
            setAvatarError(
                error instanceof Error ? error.message : "Upload failed."
            );
        } finally {
            setAvatarSaving(false);
            if (avatarInputRef.current) {
                avatarInputRef.current.value = "";
            }
        }
    }

    // Remove the current profile photo.
    async function handleAvatarDelete() {
        setAvatarError("");
        setSuccess("");
        setAvatarSaving(true);

        try {
            const response = await fetch("/api/auth/avatar", {
                method: "DELETE",
                credentials: "include",
            });

            if (!response.ok) {
                throw new Error("Failed to remove profile photo.");
            }

            setAvatarUrl((previous) => {
                if (previous) URL.revokeObjectURL(previous);
                return null;
            });

            setSuccess("Profile photo removed successfully!");
        } catch {
            setAvatarError("Failed to remove profile photo.");
        } finally {
            setAvatarSaving(false);
        }
    }

    // End the user session and return to login.
    async function handleLogout() {
        try {
            const response = await fetch("/api/auth/logout", {
                method: "POST",
                credentials: "include",
            });

            if (!response.ok) {
                alert("Logout failed. Please try again.");
                return;
            }

            navigate("/login", { replace: true });
        } catch {
            alert("Logout failed. Please try again.");
        }
    }

    return (
        <>
            <aside className="trackly-app-sidebar sticky top-0 self-start shrink-0 z-[100] h-dvh font-[-apple-system,BlinkMacSystemFont,'Segoe_UI',sans-serif] text-[14px] leading-[1.6] tracking-normal [color-scheme:light]">
                <div>
                    <div className="trackly-app-brand">
                        <img src="/trackly-logo.svg" alt="Trackly" />
                        <small>Application Tracker</small>
                    </div>

                    <button
                        type="button"
                        className="trackly-mobile-menu-button"
                        aria-label={mobileNavOpen ? "Close navigation" : "Open navigation"}
                        aria-expanded={mobileNavOpen}
                        aria-controls="trackly-navigation"
                        onClick={() => setMobileNavOpen((open) => !open)}
                    >
                        {mobileNavOpen ? "✕" : "☰"}
                    </button>
                    <nav id="trackly-navigation" className={mobileNavOpen ? "trackly-nav-open" : ""} aria-label="Trackly navigation">
                        <a
                            href="/jobs"
                            aria-current={activePage === "jobs" ? "page" : undefined}
                        >
                            <svg viewBox="0 0 16 16" aria-hidden="true">
                                <rect x="2.5" y="2.5" width="11" height="11" rx="1.5" />
                                <path d="M5 6h6M5 8h6M5 10h6" />
                            </svg>
                            Job List
                        </a>

                        <a
                            href="/progress"
                            aria-current={activePage === "progress" ? "page" : undefined}
                        >
                            <svg viewBox="0 0 16 16" aria-hidden="true">
                                <circle cx="8" cy="8" r="5.5" />
                                <path d="M8 5v3h2.5" />
                            </svg>
                            Application Progress
                        </a>

                        <a
                            href="/analytics"
                            aria-current={activePage === "analytics" ? "page" : undefined}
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
                </div>

                <div className="trackly-account" ref={menuRef}>
                    {menuOpen && (
                        <div className="trackly-account-menu">
                            <div className="trackly-account-menu-title">
                                Account Settings
                            </div>

                            <button
                                type="button"
                                onClick={() => openAccountForm("username")}
                            >
                                Change Username
                            </button>

                            <button
                                type="button"
                                onClick={() => openAccountForm("password")}
                            >
                                Change Password
                            </button>

                            <button
                                type="button"
                                onClick={() => openAccountForm("avatar")}
                            >
                                Profile Photo
                            </button>

                            <div className="trackly-account-divider" />

                            <button
                                type="button"
                                className="trackly-logout-button"
                                onClick={handleLogout}
                            >
                                Logout
                            </button>
                        </div>
                    )}

                    <div
                        className="trackly-account-trigger"
                        style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "12px",
                            cursor: "default",
                        }}
                    >
                        <span
                            className="trackly-account-avatar"
                            style={{ flexShrink: 0 }}
                        >
                            {avatarUrl ? (
                                <img
                                    src={avatarUrl}
                                    alt="Profile"
                                    style={{
                                        width: "100%",
                                        height: "100%",
                                        borderRadius: "50%",
                                        objectFit: "cover",
                                    }}
                                />
                            ) : (
                                username
                                    ? username.charAt(0).toUpperCase()
                                    : "U"
                            )}
                        </span>

                        <span
                            className="trackly-account-name flex-1 min-w-0 truncate text-[14px] font-medium"
                            style={{ flex: 1, minWidth: 0 }}
                        >
                            {username || "Account"}
                        </span>

                        <button
                            type="button"
                            onClick={() => setMenuOpen((previous) => !previous)}
                            aria-expanded={menuOpen}
                            aria-label="Account settings"
                            title="Account settings"
                            style={{
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                flexShrink: 0,
                                padding: "6px",
                                border: "none",
                                background: "transparent",
                                color: "inherit",
                                cursor: "pointer",
                                borderRadius: "8px",
                            }}
                        >
                            <Settings size={20} />
                        </button>
                    </div>
                </div>
            </aside>

            {/* Render account settings in a separate modal. */}
            {accountForm && createPortal(
                <div
                    className="trackly-modal-overlay"
                    onMouseDown={(event) => {
                        if (
                            event.target === event.currentTarget &&
                            !saving &&
                            !avatarSaving
                        ) {
                            setAccountForm(null);
                            setError("");
                        }
                    }}
                >
                    <div
                        className="trackly-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-label={
                            accountForm === "username"
                                ? "Change Username"
                                : accountForm === "password"
                                    ? "Change Password"
                                    : "Profile Photo"
                        }
                    >
                        <div className="trackly-modal-header">
                            <h2>
                                {accountForm === "username"
                                    ? "Change Username"
                                    : accountForm === "password"
                                        ? "Change Password"
                                        : "Profile Photo"}
                            </h2>

                            <button
                                type="button"
                                className="trackly-modal-close"
                                onClick={() => {
                                    setAccountForm(null);
                                    setError("");
                                }}
                                disabled={saving || avatarSaving}
                                aria-label="Close"
                            >
                                ×
                            </button>
                        </div>

                        {accountForm === "avatar" && (
                            <div className="trackly-account-form flex flex-col gap-2.5">
                                <div
                                    style={{
                                        textAlign: "center",
                                        marginBottom: "16px",
                                    }}
                                >
                                    <div
                                        className="trackly-account-avatar"
                                        style={{
                                            width: "100px",
                                            height: "100px",
                                            margin: "0 auto 10px",
                                            fontSize: "36px",
                                        }}
                                    >
                                        {avatarUrl ? (
                                            <img
                                                src={avatarUrl}
                                                alt="Current profile photo"
                                                style={{
                                                    width: "100%",
                                                    height: "100%",
                                                    borderRadius: "50%",
                                                    objectFit: "cover",
                                                }}
                                            />
                                        ) : (
                                            username
                                                ? username.charAt(0).toUpperCase()
                                                : "U"
                                        )}
                                    </div>

                                    <p>Current Profile Photo</p>
                                </div>

                                <input
                                    ref={avatarInputRef}
                                    type="file"
                                    accept=".jpg,.jpeg,.png,.webp"
                                    style={{ display: "none" }}
                                    onChange={(event) => {
                                        const file = event.target.files?.[0];
                                        if (file) {
                                            void handleAvatarUpload(file);
                                        }
                                    }}
                                />

                                <Button
                                    type="button"
                                    className="trackly-photo-change"
                                    disabled={avatarSaving}
                                    onClick={() => avatarInputRef.current?.click()}
                                >
                                    <Upload size={18} />
                                    {avatarSaving ? "Uploading..." : "Change Photo"}
                                </Button>

                                {avatarUrl && (
                                    <div className="trackly-photo-secondary-actions">
                                        <Button
                                            type="button"
                                            className="trackly-photo-download"
                                            disabled={avatarSaving}
                                            onClick={() => {
                                                const link = document.createElement("a");
                                                link.href = avatarUrl;
                                                link.download = "profile-photo";
                                                link.click();
                                            }}
                                        >
                                            <Download size={17} />
                                            Download
                                        </Button>

                                        <Button
                                            type="button"
                                            className="trackly-photo-remove"
                                            disabled={avatarSaving}
                                            onClick={() => void handleAvatarDelete()}
                                        >
                                            <Trash2 size={17} />
                                            Remove
                                        </Button>
                                    </div>
                                )}

                                {avatarError && (
                                    <p
                                        className="trackly-account-error"
                                        role="alert"
                                    >
                                        {avatarError}
                                    </p>
                                )}

                                {success && (
                                    <p
                                        className="trackly-account-success"
                                        role="status"
                                    >
                                        {success}
                                    </p>
                                )}
                            </div>
                        )}

                        {accountForm === "username" && (
                            <form
                                className="trackly-account-form flex flex-col gap-2.5"
                                onSubmit={handleChangeUsername}
                            >
                                <label htmlFor="new-username">
                                    New Username
                                </label>

                                <input
                                    id="new-username"
                                    type="text"
                                    value={newUsername}
                                    maxLength={50}
                                    autoComplete="username"
                                    onChange={(event) =>
                                        setNewUsername(event.target.value)
                                    }
                                    required
                                />

                                {error && (
                                    <p
                                        className="trackly-account-error"
                                        role="alert"
                                    >
                                        {error}
                                    </p>
                                )}

                                {success && (
                                    <p
                                        className="trackly-account-success"
                                        role="status"
                                    >
                                        {success}
                                    </p>
                                )}

                                <div className="trackly-modal-actions">
                                    <button
                                        type="button"
                                        onClick={() => setAccountForm(null)}
                                        disabled={saving}
                                    >
                                        Cancel
                                    </button>

                                    <button type="submit" disabled={saving}>
                                        {saving ? "Saving..." : "Save Changes"}
                                    </button>
                                </div>
                            </form>
                        )}

                        {accountForm === "password" && (
                            <form
                                className="trackly-account-form flex flex-col gap-2.5"
                                onSubmit={handleChangePassword}
                            >
                                <label htmlFor="current-password">
                                    Current Password
                                </label>

                                <div className="trackly-password-field">
                                    <input
                                        id="current-password"
                                        type={
                                            showCurrentPassword
                                                ? "text"
                                                : "password"
                                        }
                                        value={currentPassword}
                                        autoComplete="current-password"
                                        onChange={(event) =>
                                            setCurrentPassword(event.target.value)
                                        }
                                        required
                                    />

                                    <button
                                        type="button"
                                        className="trackly-password-toggle"
                                        onClick={() =>
                                            setShowCurrentPassword(!showCurrentPassword)
                                        }
                                        aria-label={
                                            showCurrentPassword
                                                ? "Hide password"
                                                : "Show password"
                                        }
                                    >
                                        {showCurrentPassword
                                            ? <EyeOff size={18} />
                                            : <Eye size={18} />}
                                    </button>
                                </div>

                                <label htmlFor="new-password">
                                    New Password
                                </label>

                                <div className="trackly-password-field">
                                    <input
                                        id="new-password"
                                        type={
                                            showNewPassword
                                                ? "text"
                                                : "password"
                                        }
                                        value={newPassword}
                                        autoComplete="new-password"
                                        minLength={8}
                                        onChange={(event) =>
                                            setNewPassword(event.target.value)
                                        }
                                        required
                                    />

                                    <button
                                        type="button"
                                        className="trackly-password-toggle"
                                        onClick={() =>
                                            setShowNewPassword(!showNewPassword)
                                        }
                                        aria-label={
                                            showNewPassword
                                                ? "Hide password"
                                                : "Show password"
                                        }
                                    >
                                        {showNewPassword
                                            ? <EyeOff size={18} />
                                            : <Eye size={18} />}
                                    </button>
                                </div>

                                <label htmlFor="confirm-password">
                                    Confirm New Password
                                </label>

                                <div className="trackly-password-field">
                                    <input
                                        id="confirm-password"
                                        type={
                                            showConfirmPassword
                                                ? "text"
                                                : "password"
                                        }
                                        value={confirmPassword}
                                        autoComplete="new-password"
                                        onChange={(event) =>
                                            setConfirmPassword(event.target.value)
                                        }
                                        required
                                    />

                                    <button
                                        type="button"
                                        className="trackly-password-toggle"
                                        onClick={() =>
                                            setShowConfirmPassword(!showConfirmPassword)
                                        }
                                        aria-label={
                                            showConfirmPassword
                                                ? "Hide password"
                                                : "Show password"
                                        }
                                    >
                                        {showConfirmPassword
                                            ? <EyeOff size={18} />
                                            : <Eye size={18} />}
                                    </button>
                                </div>

                                {error && (
                                    <p
                                        className="trackly-account-error"
                                        role="alert"
                                    >
                                        {error}
                                    </p>
                                )}

                                <div className="trackly-modal-actions">
                                    <button
                                        type="button"
                                        onClick={() => setAccountForm(null)}
                                        disabled={saving}
                                    >
                                        Cancel
                                    </button>

                                    <button type="submit" disabled={saving}>
                                        {saving ? "Saving..." : "Save Changes"}
                                    </button>
                                </div>
                            </form>
                        )}
                    </div>
                </div>,
                document.body
            )}
        </>
    );
}
