import React, { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { signUp as signUpApi } from "../Services/UserService";
import { ROLE_OPTIONS, validateSignup } from "./Validation";
 
export default function SignUpForm() {
  const navigate = useNavigate();
 
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    profile: "",
    role: "",
  });
 
  const [touched, setTouched] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [bannerError, setBannerError] = useState("");
  const [bannerSuccess, setBannerSuccess] = useState("");
 
  const errors = useMemo(() => validateSignup(form), [form]);
  const isValid = Object.keys(errors).length === 0;
  const showErr = (name) => touched[name] && errors[name];
 
  const onChange = (e) => {
    const { name, value } = e.target;
    setForm((p) => ({ ...p, [name]: value }));
    setBannerError("");
  };
 
  const onBlur = (e) => setTouched((p) => ({ ...p, [e.target.name]: true }));
 
  const onSubmit = async (e) => {
    e.preventDefault();
    setTouched({ name: true, email: true, password: true, profile: true, role: true });
    setBannerError("");
    if (!isValid) return;
 
    setSubmitting(true);
    try {
      await signUpApi({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        profile: form.profile.trim(),
        role: form.role,
      });
      setBannerSuccess("Signup successful. Please login.");
      setBannerError("");
    } catch (err) {
      setBannerError(err?.message || "Signup failed");
    } finally {
      setSubmitting(false);
    }
  };
 
  return (
    <div className="container-fluid p-0">
      <div className="bg-warning text-dark fw-bold text-center py-2 w-100">
        Issue Tracking System
      </div>
 
      <div className="min-vh-100 d-flex align-items-center justify-content-center p-3 bg-light">
        <div className="card shadow-sm" style={{ maxWidth: 430, width: "100%" }}>
          <div className="card-body p-3 p-md-4">
            <h4 className="text-center mb-3">Signup</h4>
 
            {bannerError ? <div className="alert alert-danger py-2">{bannerError}</div> : null}
            {bannerSuccess ? <div className="alert alert-success py-2">{bannerSuccess}</div> : null}
 
            <form onSubmit={onSubmit} noValidate>
              <div className="mb-3">
                <label className="form-label">Name</label>
                <input
                  name="name"
                  className={`form-control ${showErr("name") ? "is-invalid" : ""}`}
                  value={form.name}
                  onChange={onChange}
                  onBlur={onBlur}
                  placeholder="Enter name"
                  autoComplete="name"
                />
                {showErr("name") ? <div className="invalid-feedback">{errors.name}</div> : null}
              </div>
 
              <div className="mb-3">
                <label className="form-label">Email address</label>
                <input
                  name="email"
                  className={`form-control ${showErr("email") ? "is-invalid" : ""}`}
                  value={form.email}
                  onChange={onChange}
                  onBlur={onBlur}
                  placeholder="Enter email"
                  autoComplete="email"
                />
                {showErr("email") ? <div className="invalid-feedback">{errors.email}</div> : null}
              </div>
 
              <div className="mb-3">
                <label className="form-label">Password</label>
                <input
                  type="password"
                  name="password"
                  className={`form-control ${showErr("password") ? "is-invalid" : ""}`}
                  value={form.password}
                  onChange={onChange}
                  onBlur={onBlur}
                  placeholder="Password"
                  autoComplete="new-password"
                />
                {showErr("password") ? (
                  <div className="invalid-feedback">{errors.password}</div>
                ) : null}
              </div>
 
              <div className="mb-3">
                <label className="form-label">Profile</label>
                <input
                  name="profile"
                  className={`form-control ${showErr("profile") ? "is-invalid" : ""}`}
                  value={form.profile}
                  onChange={onChange}
                  onBlur={onBlur}
                  placeholder="Provide profile image url"
                />
                {showErr("profile") ? (
                  <div className="invalid-feedback">{errors.profile}</div>
                ) : null}
              </div>
 
              <div className="mb-3">
                <label className="form-label">Role</label>
                <select
                  name="role"
                  className={`form-select ${showErr("role") ? "is-invalid" : ""}`}
                  value={form.role}
                  onChange={onChange}
                  onBlur={onBlur}
                >
                  <option value="">Select your role</option>
                  {ROLE_OPTIONS.map((r) => (
                    <option key={r.value} value={r.value}>
                      {r.label}
                    </option>
                  ))}
                </select>
                {showErr("role") ? <div className="invalid-feedback">{errors.role}</div> : null}
              </div>
 
              <button
                type="submit"
                className="btn btn-warning w-100 fw-semibold"
                disabled={!isValid || submitting}
              >
                {submitting ? "Creating..." : "Signup"}
              </button>
            </form>
 
            <div className="text-center mt-3 small text-secondary">
              Already have an account?{" "}
              <Link to="/login" className="link-primary">
                Login
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
 