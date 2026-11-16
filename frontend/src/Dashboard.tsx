
import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import "./Login.css";

function Dashboard() {
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/auth/me", {
      credentials: "include",
    })
      .then(async (response) => {
        if (!response.ok) {
          navigate("/login", { replace: true });
          return;
        }

        const data = await response.json();
        setUsername(data.user.username);
      })
      .catch(() => {
        navigate("/login", { replace: true });
      })
      .finally(() => {
        setLoading(false);
      });
  }, [navigate]);

  async function handleLogout() {
    try {
      const response = await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error("Logout failed");
      }

      navigate("/login", { replace: true });
    } catch {
      alert("Logout failed. Please try again.");
    }
  }

  if (loading) {
    return <p>Loading...</p>;
  }

  if (!username) {
    return null;
  }

  return (
    <div className="login-page">
      <div className="login-card">
        <h1>Trackly</h1>
        <h2>Dashboard</h2>
        <p>Welcome, {username}!</p>

        <button
          className="login-button"
          onClick={handleLogout}
        >
          Logout
        </button>
      </div>
    </div>
  );
}

export default Dashboard;
