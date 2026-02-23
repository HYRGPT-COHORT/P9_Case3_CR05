import React, { useEffect, useState, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import IssueService from "../Services/IssueService";
import ProjectService from "../Services/ProjectService";
import { getAllUsers } from "../Services/UserService";
import { useAuth } from "../Context/AuthContext";
import { OwnerHeader, OwnerSidebar } from "../Common/NavBar";
 
function isPositiveInteger(v) {
  return /^[1-9]\d*$/.test(String(v));
}
 
function validate(values) {
  const errs = {};
  const s = String(values.summary || "").trim();
  if (!s) errs.summary = "Summary is required";
  else if (s.length < 5) errs.summary = "Min length is 5";
  else if (s.length > 100) errs.summary = "Max length is 100";
  else {
    const re = /^[A-Za-z0-9 _\/|.\-]+$/;
    if (!re.test(s)) errs.summary = "Invalid characters in summary";
  }
 
  if (!values.type) errs.type = "Type is required";
  if (!values.project) errs.project = "Project is required";
  if (!values.priority) errs.priority = "Priority is required";
  if (!values.assignee) errs.assignee = "Assignee is required";
 
  const desc = String(values.description || "").trim();
  if (!desc) errs.description = "Description is required";
  else if (desc.length < 10) errs.description = "The description must be at least 10 characters";
  else if (desc.length > 500) errs.description = "Max length is 500";
 
  // Sprint and storyPoint are optional — validate only when provided
  if (values.sprint && !isPositiveInteger(values.sprint)) errs.sprint = "Sprint must be a positive integer";
  if (values.storyPoint && !isPositiveInteger(values.storyPoint)) errs.storyPoint = "Story Point must be a positive integer";
 
  const allowedStatus = ["TODO", "DEVELOPMENT", "TESTING", "COMPLETED", "IN_PROGRESS", "DONE"];
  if (!values.status || !allowedStatus.includes(String(values.status))) errs.status = "Status is required";
 
  if (values.tags && String(values.tags).length > 100) errs.tags = "Max length is 100";
 
  return errs;
}
 
export default function EditIssue() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
 
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
 
  const [projects, setProjects] = useState([]);
  const [users, setUsers] = useState([]);
  const [issuesCount, setIssuesCount] = useState(0);
 
  const [form, setForm] = useState({
    summary: "",
    project: "",
    description: "",
    priority: "",
    type: "",
    assignee: "",
    tags: "",
    sprint: "",
    storyPoint: "",
    status: ""
  });
 
  const [fieldErrors, setFieldErrors] = useState({});
 
  useEffect(() => {
    let alive = true;
    async function load() {
      setLoading(true);
      try {
        const ownerIdRaw = user?.userId ?? user?.id;
        const ownerId = ownerIdRaw != null ? Number(ownerIdRaw) : NaN;
 
        const calls = [
          IssueService.getIssueById(id),
          getAllUsers()
        ];
        if (Number.isFinite(ownerId)) {
          calls.push(ProjectService.getProjectsByOwnerId(ownerId));
          calls.push(IssueService.getIssuesByOwnerId(ownerId));
        }
 
        const [issRes, usersRes, projectsRes, ownerIssuesRes] = await Promise.all(calls);
        if (!alive) return;
        const iss = issRes.data || {};
        setForm({
          summary: iss.summary || "",
          project: iss.project != null ? String(iss.project) : "",
          description: iss.description || "",
          priority: iss.priority || "",
          type: iss.type || "",
          assignee: iss.assignee != null ? String(iss.assignee) : "",
          tags: iss.tags || "",
          sprint: iss.sprint != null ? String(iss.sprint) : "",
          storyPoint: iss.storyPoint != null ? String(iss.storyPoint) : "",
          status: iss.status || ""
        });
 
        setUsers(usersRes.data || []);
 
        const extractArray = (resp) => {
          const d = resp?.data;
          if (!d) return [];
          if (Array.isArray(d)) return d;
          if (Array.isArray(d.content)) return d.content;
          if (Array.isArray(d.projects)) return d.projects;
          return [];
        };
 
        setProjects(extractArray(projectsRes));
        setIssuesCount(extractArray(ownerIssuesRes).length || 0);
      } catch (e) {
        if (!alive) return;
        setError(e?.response?.data || e?.message || "Failed to load issue");
      } finally {
        if (!alive) return;
        setLoading(false);
      }
    }
    load();
    return () => (alive = false);
  }, [id, user?.userId]);
 
  const isValid = useMemo(() => Object.keys(validate(form)).length === 0, [form]);
 
  const handleFieldChange = (k, v) => {
    setForm((s) => {
      const updated = { ...s, [k]: v };
      setFieldErrors(validate(updated));
      return updated;
    });
  };
 
  const onSubmit = async (e) => {
    e?.preventDefault?.();
    const errs = validate(form);
    setFieldErrors(errs);
    if (Object.keys(errs).length) return;
    setSubmitting(true);
    setError("");
    try {
      const payload = {
        project: form.project ? Number(form.project) : null,
        summary: String(form.summary),
        description: form.description || null,
        priority: form.priority || null,
        type: form.type || null,
        assignee: form.assignee ? Number(form.assignee) : null,
        tags: form.tags || null,
        sprint: form.sprint ? Number(form.sprint) : null,
        storyPoint: form.storyPoint ? Number(form.storyPoint) : null,
        status: form.status || null
      };
 
      const cleanedPayload = Object.fromEntries(
        Object.entries(payload).filter(([k, v]) => v !== null && v !== "")
      );
      console.debug("Updating issue", id, cleanedPayload);
      await IssueService.updateIssue(id, cleanedPayload);
      navigate(`/owner/issue/${id}`);
    } catch (e) {
      setError(e?.response?.data || e?.message || "Update failed");
    } finally {
      setSubmitting(false);
    }
  };
 
  return (
    <div className="vh-100 d-flex">
      <OwnerSidebar user={user} projectsCount={projects.length} issuesCreatedCount={issuesCount} />
      <div className="flex-grow-1 d-flex flex-column">
        <OwnerHeader title="Edit Issue" />
        <div className="flex-grow-1 p-3 bg-light overflow-auto">
          {loading ? <div className="alert alert-info">Loading...</div> : null}
          {error ? <div className="alert alert-danger">{String(error)}</div> : null}
          {!loading && !error && (
            <div className="container-fluid">
              <div className="card p-4 form-card">
                <div className="fw-semibold mb-3">Edit Issue</div>
                <form onSubmit={onSubmit}>
                  <div className="row g-3">
                    <div className="col-md-6">
                      <label className="form-label">Summary</label>
                      <input className={`form-control ${fieldErrors.summary? 'is-invalid':''}`} value={form.summary} onChange={(e)=>handleFieldChange('summary', e.target.value)} />
                      {fieldErrors.summary && <div className="invalid-feedback">{fieldErrors.summary}</div>}
                    </div>
 
                    <div className="col-md-6">
                      <label className="form-label">Type</label>
                      <select className={`form-select ${fieldErrors.type? 'is-invalid':''}`} value={form.type} onChange={(e)=>handleFieldChange('type', e.target.value)}>
                        <option value="">Select type</option>
                        <option value="BUG">BUG</option>
                        <option value="STORY">STORY</option>
                        <option value="TASK">TASK</option>
                        <option value="FEATURE">FEATURE</option>
                      </select>
                      {fieldErrors.type && <div className="invalid-feedback">{fieldErrors.type}</div>}
                    </div>
 
                    <div className="col-md-6">
                      <label className="form-label">Project</label>
                      <select className={`form-select ${fieldErrors.project? 'is-invalid':''}`} value={form.project} onChange={(e)=>handleFieldChange('project', e.target.value)}>
                        <option value="">Select project</option>
                        {projects.map(p => <option key={p.id} value={String(p.id)}>{p.projectName || p.name || `#${p.id}`}</option>)}
                      </select>
                      {fieldErrors.project && <div className="invalid-feedback">{fieldErrors.project}</div>}
                    </div>
 
                    <div className="col-md-6">
                      <label className="form-label">Priority</label>
                      <select className={`form-select ${fieldErrors.priority? 'is-invalid':''}`} value={form.priority} onChange={(e)=>handleFieldChange('priority', e.target.value)}>
                        <option value="">Select priority</option>
                        <option value="LOW">LOW</option>
                        <option value="MEDIUM">MEDIUM</option>
                        <option value="HIGH">HIGH</option>
                        <option value="CRITICAL">CRITICAL</option>
                      </select>
                      {fieldErrors.priority && <div className="invalid-feedback">{fieldErrors.priority}</div>}
                    </div>
 
                    <div className="col-12">
                      <label className="form-label">Description</label>
                      <textarea className={`form-control ${fieldErrors.description? 'is-invalid':''}`} rows={4} value={form.description} onChange={(e)=>handleFieldChange('description', e.target.value)} />
                      {fieldErrors.description && <div className="invalid-feedback">{fieldErrors.description}</div>}
                    </div>
 
                    <div className="col-md-4">
                      <label className="form-label">Assignee</label>
                      <select className={`form-select ${fieldErrors.assignee? 'is-invalid':''}`} value={form.assignee} onChange={(e)=>handleFieldChange('assignee', e.target.value)}>
                        <option value="">Select assignee</option>
                        {users.map(u => <option key={u.userId} value={String(u.userId)}>{u.name || u.email}</option>)}
                      </select>
                      {fieldErrors.assignee && <div className="invalid-feedback">{fieldErrors.assignee}</div>}
                    </div>
 
                    <div className="col-md-4">
                      <label className="form-label">Tags</label>
                      <input className={`form-control ${fieldErrors.tags? 'is-invalid':''}`} value={form.tags} onChange={(e)=>handleFieldChange('tags', e.target.value)} />
                      {fieldErrors.tags && <div className="invalid-feedback">{fieldErrors.tags}</div>}
                    </div>
 
                    <div className="col-md-4">
                      <label className="form-label">Sprint</label>
                      <input className={`form-control ${fieldErrors.sprint? 'is-invalid':''}`} value={form.sprint} onChange={(e)=>handleFieldChange('sprint', e.target.value)} />
                      {fieldErrors.sprint && <div className="invalid-feedback">{fieldErrors.sprint}</div>}
                    </div>
 
                    <div className="col-md-4">
                      <label className="form-label">Story Point</label>
                      <input className={`form-control ${fieldErrors.storyPoint? 'is-invalid':''}`} value={form.storyPoint} onChange={(e)=>handleFieldChange('storyPoint', e.target.value)} />
                      {fieldErrors.storyPoint && <div className="invalid-feedback">{fieldErrors.storyPoint}</div>}
                    </div>
 
                    <div className="col-md-4">
                      <label className="form-label">Status</label>
                      <select className={`form-select ${fieldErrors.status? 'is-invalid':''}`} value={form.status} onChange={(e)=>handleFieldChange('status', e.target.value)}>
                        <option value="">Select status</option>
                        <option value="TODO">TODO</option>
                        <option value="DEVELOPMENT">DEVELOPMENT</option>
                        <option value="TESTING">TESTING</option>
                        <option value="COMPLETED">COMPLETED</option>
                      </select>
                      {fieldErrors.status && <div className="invalid-feedback">{fieldErrors.status}</div>}
                    </div>
 
                    <div className="col-12 d-flex justify-content-center mt-3">
                      <button className="btn btn-create me-2 btn-warning" type="submit" disabled={!isValid || submitting}>{submitting? 'Saving...':'EDIT'}</button>
                      <button type="button" className="btn btn-reset btn-warning" onClick={() => { /* reset to original by refetching */ navigate(-1); }}>CANCEL</button>
                    </div>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}