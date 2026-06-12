import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FiEye, FiEyeOff } from "react-icons/fi";
import { isSupabaseConfigured, supabase } from "../services/supabase";

function Login() {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState("");

  const handleLogin = async (event) => {
    event.preventDefault();
    setLoading(true);
    setNotice("");

    const { error } = await supabase.auth.signInWithPassword({ email, password });

    setLoading(false);

    if (error) {
      setNotice(error.message);
      return;
    }

    navigate("/dashboard");
  };

  return (
    <main className="auth-page">
      <section className="auth-hero panel panel--hero">
        <span className="eyebrow">Document Signature App</span>
        <h1>Replace paper signing with a secure digital workflow.</h1>
        <p>
          Upload documents, send signing links, track signer activity, and generate traceable signed PDFs.
        </p>

        <div className="feature-grid">
          <article>
            <strong>Secure links</strong>
            <span>Share tokenized signing URLs with recipients.</span>
          </article>
          <article>
            <strong>Audit trails</strong>
            <span>Record every view, sign, and completion event.</span>
          </article>
          <article>
            <strong>Final PDFs</strong>
            <span>Export completed documents as signed certificates.</span>
          </article>
        </div>
      </section>

      <section className="panel auth-card">
        <div className="panel-header">
          <div>
            <span className="eyebrow">Sign in</span>
            <h2>Welcome back</h2>
          </div>
          <Link className="ghost-link" to="/register">
            Create account
          </Link>
        </div>

        {!isSupabaseConfigured ? (
          <div className="toast">
            Backend credentials are not configured yet. Add your Supabase URL and anon key to connect login to the live backend.
          </div>
        ) : null}

        <form className="form-stack" onSubmit={handleLogin}>
          <label className="field-label">
            Email
            <input
              className="input"
              type="email"
              placeholder="Email address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </label>

          <label className="field-label">
            Password
            <div className="password-field">
              <input
                className="input"
                type={showPassword ? "text" : "password"}
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <button
                className="password-toggle"
                type="button"
                onClick={() => setShowPassword((currentValue) => !currentValue)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
              >
                {showPassword ? <FiEyeOff /> : <FiEye />}
              </button>
            </div>
          </label>

            {notice ? <div className="toast">{notice}</div> : null}

          <button className="button button--primary" type="submit" disabled={loading}>
            {loading ? "Signing in..." : "Login"}
          </button>
        </form>
      </section>
    </main>
  );
}

export default Login;