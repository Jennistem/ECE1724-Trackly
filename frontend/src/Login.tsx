import "./Login.css";
import { useState } from "react";
import { Link, useNavigate } from "react-router";


function Login() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  async function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setLoading(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          username,
          password,
        }),
      });

      const data = await response.json();

      if (response.ok) {
        navigate("/dashboard", { replace: true });
      } else {
        setMessage(data.error || "Invalid username or password.");
      }
    } catch {
      setMessage("Cannot connect to the server.");
    } finally {
      setLoading(false);
    }
  }

  
    return (
    <div className="login-page">
        <div className="login-card">
        <img
            src="/trackly-logo_M.svg"
            alt="Trackly"
            className="trackly-logo-image"
        />
        <h2>Login</h2>

        <form onSubmit={handleSubmit}>
            <div className="login-field">
            <label htmlFor="username">Username</label>
            <input
                id="username"
                type="text"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                required
            />
            </div>

            <div className="login-field">
            <label htmlFor="password">Password</label>
            <input
                id="password"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
            />
            </div>

            <button
            className="login-button"
            type="submit"
            disabled={loading}
            >
            {loading ? "Logging in..." : "Login"}
            </button>
        </form>

        {message && (
            <p className="login-message" role="status">
            {message}
            </p>
        )}

        <p className="login-register">
            Don't have an account? <Link to="/register">Register</Link>
        </p>
        </div>
    </div>
    );

}

export default Login;
