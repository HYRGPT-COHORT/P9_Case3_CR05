import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import IssueService from "../Services/IssueService";
import { useAuth } from "../Context/AuthContext";
import { OwnerHeader } from "../Common/NavBar";
 
const STATUS_MAP = [
  { key: "TODO", label: "TO-DO" },
  { key: "DEVELOPMENT", label: "DEVELOPMENT" },
  { key: "TESTING", label: "TESTING" },
  { key: "COMPLETED", label: "COMPLETED" }
];
 
export default function AssigneeIssueDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
 
  const [issue, setIssue] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [errorRaw, setErrorRaw] = useState(null);
  const [status, setStatus] = useState("");
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [issuesAssignedCount, setIssuesAssignedCount] = useState(0);
  const [visibleCount, setVisibleCount] = useState(0);

  // If the dashboard set a transient error (no issues for assignee), read and surface it here
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem('assigneeIssueError');
      if (raw) {
        let parsed;
        try {
          parsed = JSON.parse(raw);
        } catch (parseErr) {
          parsed = raw;
        }
        const msg = parsed && typeof parsed === 'object' && parsed.message ? String(parsed.message) : String(parsed);
        setError(msg);
        setErrorRaw(typeof parsed === 'object' ? parsed : null);
        sessionStorage.removeItem('assigneeIssueError');
      }
    } catch (e) {
      // ignore storage errors
    }
  }, [id]);
 
  useEffect(() => {
    let alive = true;
    async function load() {
      setLoading(true);
      try {
        const res = await IssueService.getIssueById(id);
        if (!alive) return;
        const iss = res.data || null;
        setIssue(iss);
        setStatus(iss?.status || "TODO");
      } catch (e) {
        if (!alive) return;
        console.error('Failed to load issue', e, e?.response?.data);
        setError(formatError(e) || "Failed to load issue");
        setErrorRaw(e?.response ? { status: e.response.status, data: e.response.data } : e);
      } finally {
        if (!alive) return;
        setLoading(false);
      }
    }
    load();
    return () => (alive = false);
  }, [id]);
 
  // load assigned issues counts for sidebar (Issues Assigned / Visible)
  useEffect(() => {
    let alive = true;
    async function loadCounts() {
      try {
        const uid = user?.userId ?? user?.id;
        if (!uid) {
          setIssuesAssignedCount(0);
          setVisibleCount(0);
          return;
        }
        const res = await IssueService.getIssuesByAssigneeId(uid);
        if (!alive) return;
        const list = res.data || [];
        setIssuesAssignedCount(list.length);
        // no search/filter on detail page, visible equals total assigned
        setVisibleCount(list.length);
      } catch (err) {
        if (!alive) return;
        setIssuesAssignedCount(0);
        setVisibleCount(0);
      }
    }
    loadCounts();
    return () => (alive = false);
  }, [user?.userId ?? user?.id]);
 
  const onStatusChange = (v) => {
    setStatus(v);
    setDirty(true);
  };
 
  const onSave = async () => {
    if (!dirty) return;
    setSaving(true);
    setError("");
    try {
      // Build a cleaned payload to match the server's expected shape (same as owner edit)
      const payload = {
        project: issue.project != null ? Number(issue.project) : null,
        summary: issue.summary || null,
        description: issue.description || null,
        priority: issue.priority || null,
        type: issue.type || null,
        assignee: issue.assignee != null ? Number(issue.assignee) : null,
        tags: issue.tags || null,
        sprint: issue.sprint != null ? Number(issue.sprint) : null,
        storyPoint: issue.storyPoint != null ? Number(issue.storyPoint) : null,
        status: status || null
      };
 
      const cleanedPayload = Object.fromEntries(
        Object.entries(payload).filter(([k, v]) => v !== null && v !== "")
      );
 
      // Debug: log outgoing payload so backend expectation mismatches can be diagnosed
      console.debug('[IssueDetail] PUT payload ->', cleanedPayload);
 
      const resp = await IssueService.updateIssue(id, cleanedPayload);
      console.debug('[IssueDetail] PUT response ->', resp && resp.data ? resp.data : resp);
      // refresh and navigate back to the dashboard showing the chosen status
      const res = await IssueService.getIssueById(id);
      const updated = res.data || null;
      setIssue(updated);
      setDirty(false);
      navigate(`/assignee/dashboard?status=${encodeURIComponent(status)}`, { state: { updatedIssue: updated } });
    } catch (e) {
      // Log detailed error info for debugging
      console.error('[IssueDetail] Update failed - error object:', e);
      if (e?.response) {
        console.error('[IssueDetail] response.status:', e.response.status);
        console.error('[IssueDetail] response.data:', e.response.data);
      }
      if (e?.request) console.error('[IssueDetail] request:', e.request);
      if (e?.config) console.error('[IssueDetail] config:', e.config);
 
      setError(formatError(e) || "Update failed");
      setErrorRaw(e?.response ? { status: e.response.status, data: e.response.data } : e);
 
      // If server returned 5xx, attempt fallback with the full issue payload (some backends require full object)
      try {
        const statusCode = e?.response?.status || 0;
        if (statusCode >= 500 && issue) {
          console.info('[IssueDetail] Attempting fallback update with full issue payload');
          const fullPayload = { ...issue, status };
          console.debug('[IssueDetail] Fallback PUT payload ->', fullPayload);
          const resp2 = await IssueService.updateIssue(id, fullPayload);
          console.debug('[IssueDetail] Fallback PUT response ->', resp2 && resp2.data ? resp2.data : resp2);
          // refresh and navigate if fallback succeeded
          const res2 = await IssueService.getIssueById(id);
          const updated2 = res2.data || null;
          setIssue(updated2);
          setDirty(false);
          setError('');
          setErrorRaw(null);
          navigate(`/assignee/dashboard?status=${encodeURIComponent(status)}`, { state: { updatedIssue: updated2 } });
          return;
        }
      } catch (e2) {
        console.error('[IssueDetail] Fallback update also failed -', e2);
        if (e2?.response) console.error('[IssueDetail] fallback response.data:', e2.response.data);
        // append fallback error details to visible error
        setError(prev => (prev ? prev + ' | Retry: ' + formatError(e2) : formatError(e2)));
        setErrorRaw(e2?.response ? { status: e2.response.status, data: e2.response.data } : e2);
      }
    } finally {
      setSaving(false);
    }
  };
 
  function formatError(e) {
    if (!e) return 'Unexpected error occurred';
    const resp = e.response;
    if (resp) {
      const status = resp.status;
      const data = resp.data;
      if (!data) return `HTTP ${status}`;
      if (typeof data === 'string') return `${data} (${status})`;
      if (typeof data === 'object') {
        if (data.message) return `${String(data.message)} (${status})`;
        if (data.error) return `${String(data.error)} (${status})`;
 
        // common validation shapes
        const candidates = data.errors || data.fieldErrors || data.validationErrors || data;
        if (typeof candidates === 'string') return `${candidates} (${status})`;
        if (Array.isArray(candidates)) return `${candidates.map(it => (typeof it === 'string' ? it : JSON.stringify(it))).join('; ')} (${status})`;
        if (typeof candidates === 'object') {
          try {
            const parts = Object.entries(candidates).map(([k, v]) => {
              if (Array.isArray(v)) return `${k}: ${v.join(', ')}`;
              if (typeof v === 'object') return `${k}: ${JSON.stringify(v)}`;
              return `${k}: ${String(v)}`;
            });
            return `${parts.join('; ')} (${status})`;
          } catch (err) {
            return `${JSON.stringify(candidates)} (${status})`;
          }
        }
        return `${String(data)} (${status})`;
      }
      return `HTTP ${status}`;
    }
    // fallback to Error.message
    if (e.message) return String(e.message);
    try { return JSON.stringify(e); } catch { return String(e); }
  }

  // Prepare a user-friendly error string for rendering (avoids '[object Object]')
  const getDisplayError = () => {
    // Prefer structured raw error message when available (e.g. API error payload)
    if (errorRaw && typeof errorRaw === 'object') {
      const data = errorRaw.data || errorRaw;
      if (data && typeof data === 'object' && data.message) return String(data.message);
      if (errorRaw.message) return String(errorRaw.message);
    }

    if (typeof error === 'string') return error;

    if (error && typeof error === 'object') {
      if (error.message) return String(error.message);
      try {
        return JSON.stringify(error, null, 2);
      } catch (err) {
        return String(error);
      }
    }

    return "";
  };

  const renderErrorAlert = () => {
    if (!error) return null;
    const text = getDisplayError();
    const isMultiline = text.includes('\n');
    return isMultiline ? (
      <div className="alert alert-danger"><pre style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{text}</pre></div>
    ) : (
      <div className="alert alert-danger">{text}</div>
    );
  };
 
  return (
    <div className="vh-100 d-flex">
      <div className="text-bg-dark p-3 app-sidebar" style={{ minWidth: 260 }}>
        <div className="d-flex flex-column align-items-center text-center mb-3">
          <div className="rounded-circle bg-secondary d-flex align-items-center justify-content-center mb-2" style={{ width: 72, height: 72, fontSize: 28 }} title={user?.name || ""}>
            {user?.name?.[0]?.toUpperCase() || "U"}
          </div>
          <div className="fw-semibold">{user?.name || ""}</div>
          <div className="small text-white-50">{user?.email || ""}</div>
        </div>
 
        <div className="d-flex justify-content-around mb-3">
          <div className="text-center">
            <div className="fw-semibold">{issuesAssignedCount}</div>
            <div className="small text-white-50">Issues Assigned</div>
          </div>
          <div className="text-center">
            <div className="fw-semibold">{visibleCount}</div>
            <div className="small text-white-50">Visible</div>
          </div>
        </div>
 
        <button className="btn btn-logout w-100 mt-3" onClick={logout}>
          Logout
        </button>
      </div>
 
      <div className="flex-grow-1 d-flex flex-column">
        <OwnerHeader title="Issue Details" />
        <div className="flex-grow-1 p-3 bg-light overflow-auto">
          {loading ? (
            <div className="alert alert-info">Loading...</div>
          ) : error ? (
            renderErrorAlert()
          ) : !issue ? (
            <div className="alert alert-warning">Issue not found</div>
          ) : (
            <div className="container-fluid">
              <div className="row">
                <div className="col-12">
                  <div className="mb-2 small text-muted"><a href="/assignee/dashboard">Issue Dashboard</a> / Issue Details</div>
                  <div className="issue-title-bar">
                    <div>{issue.summary}</div>
                  </div>
                </div>
              </div>
 
              <div className="row mt-3">
                <div className="col-9">
                  <div className="card p-3 mb-3">
                    <div className="d-flex justify-content-between align-items-start mb-2">
                      <div className="fw-semibold">Description :</div>
                      <div style={{ minWidth: 180 }}>
                        <label className="form-label small text-muted d-block">Status</label>
                        <select className="form-select status-select" value={status} onChange={(e) => onStatusChange(e.target.value)}>
                          {STATUS_MAP.map((s) => (
                            <option key={s.key} value={s.key}>{s.label}</option>
                          ))}
                        </select>
                      </div>
                    </div>
 
                    <div className="mb-3 small text-muted" style={{ minHeight: 80 }}>{issue.description}</div>
 
                    <hr />
                    <div className="fw-semibold mb-2">Details</div>
                    <div className="row">
                      <div className="col-6">
                        <div className="small text-muted">Type:</div>
                        <div className="fw-semibold mb-2">{issue.type || '-'}</div>
 
                        <div className="small text-muted">Tags:</div>
                        <div className="mb-2">
                          {issue.tags ? String(issue.tags).split(/[,;#]+/).map((t, idx) => (
                            <span key={idx} className="tag-pill me-1">#{t.trim()}</span>
                          )) : '-'}
                        </div>
 
                        <div className="small text-muted">Story Points:</div>
                        <div className="fw-semibold">{issue.storyPoint ?? '-'}</div>
                      </div>
 
                      <div className="col-6 text-end">
                        <div className="small text-muted">Sprint:</div>
                        <div className="fw-semibold mb-2">{issue.sprint ?? '-'}</div>
 
                        <div className="small text-muted">Priority:</div>
                        <div className="fw-semibold">{issue.priority || '-'}</div>
                      </div>
                    </div>
                  </div>
 
                  {renderErrorAlert()}
                  {errorRaw ? (
                    <details className="mb-3">
                      <summary className="small text-muted">Show error details</summary>
                      <pre style={{ maxHeight: 300, overflow: 'auto', background: '#f8f9fa', padding: 12 }}>{JSON.stringify(errorRaw, null, 2)}</pre>
                    </details>
                  ) : null}
 
                  <div className="text-center mb-3">
                    <button className="btn btn-save btn-warning" disabled={!dirty || saving} onClick={onSave}>{saving ? 'Saving...' : 'Save Updates'}</button>
                  </div>
                </div>
 
                <div className="col-3">
                  <div className="card p-3 detail-right-card">
                    <div className="small text-muted">Assignee:</div>
                    <div className="fw-semibold mb-2">{issue.assigneeName || user?.name || "Unassigned"}</div>
 
                    <div className="small text-muted">Created On:</div>
                    <div className="mb-1">{issue.createdOn || issue.createdAt || "-"}</div>
 
                    <div className="small text-muted">Priority:</div>
                    <div className="mb-3">{issue.priority || "-"}</div>
 
                    <div className="d-grid">
                      <button className="btn btn-outline-secondary btn-warning" onClick={() => navigate(-1)}>Back</button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
 