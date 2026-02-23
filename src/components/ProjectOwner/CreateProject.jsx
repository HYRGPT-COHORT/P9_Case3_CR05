import React, { useEffect, useMemo, useRef, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import ProjectService from "../Services/ProjectService";
import { getAllUsers } from "../Services/UserService";
import IssueService from "../Services/IssueService";
import { useAuth } from "../Context/AuthContext";
import { OwnerHeader, OwnerSidebar } from "../Common/NavBar";
 
function getErrMsg(err) {
  const d = err?.response?.data;
  if (!d) return "Request failed";
  if (typeof d === "string") return d;
  if (typeof d?.message === "string") return d.message;
  return "Request failed";
}
 
// allowed specials: _ / | . -
const PROJECT_NAME_RE = /^[A-Za-z0-9 _/|.-]+$/;
 
function validate({ projectName, projectOwner, startDate, endDate }) {
  const errors = {};
 
  const name = String(projectName || "").trim();
  if (!name) errors.projectName = "Project Name is required";
  else if (name.length > 150) errors.projectName = "Max length is 150";
  else if (!PROJECT_NAME_RE.test(name)) errors.projectName = "Invalid characters";
 
  if (!projectOwner) errors.projectOwner = "Project Owner is required";
 
  if (startDate && endDate && String(endDate) < String(startDate)) {
    errors.endDate = "End Date should not be less than Start Date";
  }
 
  return errors;
}
 
// Header and Sidebar from Common/OwnerLayout
 
export default function CreateProject() {
  const navigate = useNavigate();
  const { user: currentUser, logout: onLogout } = useAuth();
 
  const projectNameRef = useRef(null);
  const projectOwnerRef = useRef(null);
  const startDateRef = useRef(null);
  const endDateRef = useRef(null);
 
  const [owners, setOwners] = useState([]);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting] = useState(false);
 
  const [projectsCount, setProjectsCount] = useState(0);
  const [issuesCreatedCount, setIssuesCreatedCount] = useState(0);
 
  useEffect(() => {
    let alive = true;
 
    async function loadSidebarCounts() {
      try {
        const ownerId = currentUser?.userId ?? currentUser?.id;
        const [pRes, iRes] = await Promise.all([
          ProjectService.getProjectsByOwnerId(ownerId),
          IssueService.getIssuesByOwnerId(ownerId)
        ]);
        if (!alive) return;
        setProjectsCount((pRes.data || []).length);
        setIssuesCreatedCount((iRes.data || []).length);
      } catch {
        if (!alive) return;
        setProjectsCount(0);
        setIssuesCreatedCount(0);
      }
    }
 
    loadSidebarCounts();
    return () => {
      alive = false;
    };
  }, [currentUser?.userId ?? currentUser?.id]);
 
  useEffect(() => {
    let alive = true;
 
    async function loadOwners() {
      try {
        const res = await getAllUsers();
        if (!alive) return;
        const all = res.data || [];
        const ownerUsers = all.filter((u) => String(u.role || "").toUpperCase() === "OWNER");
        const isOwner = String(currentUser?.role || "").toUpperCase() === "OWNER";
        if (isOwner) {
          const ownerId = currentUser?.userId ?? currentUser?.id;
          const self = ownerUsers.find((u) => String(u.userId) === String(ownerId));
          if (self) setOwners([self]);
          else
            setOwners([
              { userId: ownerId, name: currentUser?.name || "", email: currentUser?.email || "" }
            ]);
        } else {
          setOwners(ownerUsers);
        }
      } catch {
        if (!alive) return;
        setOwners([]);
      }
    }
 
    loadOwners();
    return () => {
      alive = false;
    };
  }, [currentUser]);
 
  const readForm = () => ({
    projectName: projectNameRef.current?.value || "",
    projectOwner: projectOwnerRef.current?.value || "",
    startDate: startDateRef.current?.value || "",
    endDate: endDateRef.current?.value || ""
  });
 
  const recomputeValidation = () => {
    const v = validate(readForm());
    setErrors(v);
    return v;
  };
 
  const canSubmit = useMemo(() => Object.keys(errors).length === 0, [errors]);
 
  useEffect(() => {
    // initial validation state (disabled)
    setErrors(validate(readForm()));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
 
  const onReset = () => {
    setServerError("");
    if (projectNameRef.current) projectNameRef.current.value = "";
    if (projectOwnerRef.current) projectOwnerRef.current.value = "";
    if (startDateRef.current) startDateRef.current.value = "";
    if (endDateRef.current) endDateRef.current.value = "";
    setErrors(validate(readForm()));
  };
 
  const onSubmit = async (e) => {
    e.preventDefault();
    setServerError("");
 
    const v = recomputeValidation();
    if (Object.keys(v).length) return;
 
    setSubmitting(true);
    try {
      const f = readForm();
      const payload = {
        projectName: String(f.projectName).trim(),
        projectOwner: Number(f.projectOwner),
        startDate: f.startDate || null,
        endDate: f.endDate || null
      };
 
      const res = await ProjectService.createProject(payload);
      // navigate back to dashboard and include state so the dashboard can show the created project and message
      const refreshTs = Date.now();
      navigate(`/owner/dashboard`, {
        state: {
          refresh: refreshTs,
          createdProject: res?.data,
          message: "Project created successfully"
        }
      });
    } catch (err) {
      setServerError(getErrMsg(err));
    } finally {
      setSubmitting(false);
    }
  };
 
  const isOwner = String(currentUser?.role || "").toUpperCase() === "OWNER";
 
  return (
    <div className="vh-100 d-flex">
      <OwnerSidebar
        user={currentUser}
        projectsCount={projectsCount}
        issuesCreatedCount={issuesCreatedCount}
        onLogout={onLogout}
      />
 
      <div className="flex-grow-1 d-flex flex-column">
        <OwnerHeader />
 
        <div className="flex-grow-1 p-3 bg-light overflow-auto">
          <div className="card">
            <div className="card-body">
              <div className="fw-semibold mb-3">Create Project</div>
 
              {serverError ? <div className="alert alert-danger">{serverError}</div> : null}
 
              <form onSubmit={onSubmit} onInput={recomputeValidation} noValidate>
                <div className="row g-3">
                  <div className="col-12 col-lg-6">
                    <label className="form-label">Project Name</label>
                    <input
                      ref={projectNameRef}
                      className="form-control"
                      placeholder="Enter project name"
                    />
                   
 
                    <label className="form-label mt-3">Project Start Date</label>
                    <input ref={startDateRef} type="date" className="form-control" />
                  </div>
 
                  <div className="col-12 col-lg-6">
                    <label className="form-label">Project Owner</label>
                    <select
                      ref={projectOwnerRef}
                      className="form-select"
                      defaultValue={isOwner ? String(currentUser?.userId ?? currentUser?.id) : ""}
                      disabled={isOwner}
                    >
                      {!isOwner && (
                        <option value="" disabled>
                          Select
                        </option>
                      )}
                      {owners.map((o) => (
                        <option key={o.userId} value={o.userId}>
                          {o.name}
                        </option>
                      ))}
                    </select>
                   
 
                    <label className="form-label mt-3">Project End Date</label>
                    <input
                      ref={endDateRef}
                      type="date"
                      className={`form-control ${errors.endDate ? "is-invalid" : ""}`}
                    />
                    {errors.endDate ? <div className="invalid-feedback">{errors.endDate}</div> : null}
                  </div>
                </div>
 
                <div className="d-flex gap-2 mt-4">
                  <button
                    type="submit"
                    className="btn btn-warning"
                    disabled={submitting || !canSubmit}
                  >
                    {submitting ? "Creating..." : "CREATE"}
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline-secondary btn-warning"
                    onClick={onReset}
                    disabled={submitting}
                  >
                    RESET
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
 
      </div>
    </div>
  );
}
 