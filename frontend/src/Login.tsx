import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useState } from "react";
import { Link, useNavigate } from "react-router";


function Login() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  // Handle login form submission.
  async function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setLoading(true);

    try {
      // Send login credentials to the backend.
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

      // Redirect to the Job List after successful login.
      if (response.ok) {
        navigate("/jobs", { replace: true });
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
    <div className="flex min-h-screen items-center justify-center bg-[#f5f7fb] p-4">
        <div className="box-border w-full max-w-[440px] rounded-xl bg-white p-6 sm:p-10 shadow-[0_4px_20px_rgba(0,0,0,0.08)]">
        <img
            src="/trackly-logo.svg"
            alt="Trackly"
            className="mx-auto mb-5 block h-auto w-[260px] max-w-full"
        />
        <h2 className="mb-[30px] text-center">Login</h2>

        <form onSubmit={handleSubmit}>
            <div className="mb-5 flex flex-col text-left">
            <label className="mb-2 block text-left text-[16px] font-bold text-[#354d68]" htmlFor="username">Username</label>
            <Input
                className="h-auto w-full rounded-md border border-[#b8c4d4] bg-white p-3 text-[16px] text-[#1f2937] focus-visible:outline-2 focus-visible:outline-[#354d68] focus-visible:ring-0"
                id="username"
                type="text"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                required
            />
            </div>

            <div className="mb-5 flex flex-col text-left">
            <label className="mb-2 block text-left text-[16px] font-bold text-[#354d68]" htmlFor="password">Password</label>
            <Input
                className="h-auto w-full rounded-md border border-[#b8c4d4] bg-white p-3 text-[16px] text-[#1f2937] focus-visible:outline-2 focus-visible:outline-[#354d68] focus-visible:ring-0"
                id="password"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
            />
            </div>

            <Button
            className="h-auto w-full rounded-md border-0 bg-[#354d68] p-3 text-white hover:bg-[#263b53] disabled:opacity-60"
            type="submit"
            disabled={loading}
            >
            {loading ? "Logging in..." : "Login"}
            </Button>
        </form>

        {/* Display login error messages. */}
        {message && (
            <p className="mt-[15px] text-center" role="status">
            {message}
            </p>
        )}

        <p className="mt-5 text-center text-[14px]">
            Don't have an account? <Link className="underline" to="/register">Register</Link>
        </p>
        </div>
    </div>
    );

}

export default Login;