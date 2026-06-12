import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FiEye, FiEyeOff } from "react-icons/fi";
import { isSupabaseConfigured, supabase } from "../services/supabase";

function Register() {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState("");

  const passwordHasUppercase = /[A-Z]/.test(password);
  const passwordHasLowercase = /[a-z]/.test(password);
  const passwordHasNumber = /\d/.test(password);
  const passwordHasSymbol = /[^A-Za-z0-9]/.test(password);
  const isStrongPassword =
    password.length >= 8 &&
    passwordHasUppercase &&
    passwordHasLowercase &&
    passwordHasNumber &&
    passwordHasSymbol;

  const handleRegister = async (event) => {
    event.preventDefault();

    if (password !== confirmPassword) {
      setNotice("Passwords do not match.");
      return;
    }

    if (!isStrongPassword) {
      setNotice("Use at least 8 characters with upper and lower case letters, a number, and a symbol.");
      return;
    }

    setLoading(true);
    setNotice("");

    const { data, error } = await supabase.auth.signUp({ email, password });

    setLoading(false);

    if (error) {
      setNotice(error.message);
      return;
    }

    if (data?.session) {
      navigate("/dashboard", { replace: true });
      return;
    }

    setNotice("Account created. Check your email to verify the account, then sign in.");
  };

  return (
    <main className="auth-page auth-page--register">
      <section className="panel auth-card auth-card--wide">
        <div className="panel-header">
          <div>
            <span className="eyebrow">Create account</span>
            <h2>Start signing documents</h2>
          </div>
          <Link className="ghost-link" to="/">
            Back to login
          </Link>
        </div>

        {!isSupabaseConfigured ? (
          <div className="toast">
            Backend credentials are not configured yet. Add your Supabase URL and anon key to connect registration to the live backend.
          </div>
        ) : null}

        <form className="form-stack" onSubmit={handleRegister}>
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
                placeholder="Create a secure password"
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

          <p className="field-hint">
            Use at least 8 characters with upper and lower case letters, a number, and a symbol.
          </p>

          <label className="field-label">
            Re-enter password
            <div className="password-field">
              <input
                className="input"
                type={showConfirmPassword ? "text" : "password"}
                placeholder="Re-enter your password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
              <button
                className="password-toggle"
                type="button"
                onClick={() => setShowConfirmPassword((currentValue) => !currentValue)}
                aria-label={showConfirmPassword ? "Hide password" : "Show password"}
                aria-pressed={showConfirmPassword}
              >
                {showConfirmPassword ? <FiEyeOff /> : <FiEye />}
              </button>
            </div>
          </label>

          {notice ? <div className="toast">{notice}</div> : null}

          <button className="button button--primary" type="submit" disabled={loading}>
            {loading ? "Creating account..." : "Register"}
          </button>
        </form>
      </section>

      <section className="auth-hero panel panel--aside">
        <span className="eyebrow">Enterprise features</span>
        <h1>Built for secure collaboration and legal traceability.</h1>
        <ul className="checklist">
          <li>Document ownership and access control</li>
          <li>Signing links and sequential approvals</li>
          <li>Signer verification and audit history</li>
        </ul>
      </section>
    </main>
  );
}

export default Register;