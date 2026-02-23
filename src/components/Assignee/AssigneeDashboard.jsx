import React, { useEffect, useMemo, useState } from "react";
import "../../Style/AssigneeDashboard.css";
import IssueService from "../Services/IssueService";
import { useAuth } from "../Context/AuthContext";
import { OwnerHeader } from "../Common/NavBar";
import { useNavigate, useLocation } from "react-router-dom";
 
const STATUS_MAP = [
  { key: "TO_DO", label: "TO DO", icon: "bi-list" },
  { key: "DEVELOPMENT", label: "DEVELOPMENT", icon: "bi-code-slash" },
  { key: "TESTING", label: "TESTING", icon: "bi-bug-fill" },
  { key: "COMPLETED", label: "COMPLETED", icon: "bi-check2-square" }
];
 
function safeMatch(issue, pattern) {
  if (!pattern) return true;
  try {
    const re = new RegExp(pattern, "i");
    return Boolean(re.test(String(issue.summary || "")) || re.test(String(issue.description || "")));
  } catch {
    // invalid regex: fallback to substring search
    const s = String(pattern).toLowerCase();
    return (String(issue.summary || "").toLowerCase().includes(s) || String(issue.description || "").toLowerCase().includes(s));
  }
}
 
export default function AssigneeDashboard() {
  const { user, logout } = useAuth();
  const location = useLocation();
 
  const [issues, setIssues] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [infoMessage, setInfoMessage] = useState("");
  const [searchText, setSearchText] = useState("");
 
  useEffect(() => {
    let alive = true;
    async function load() {
      setLoading(true);
      setError("");
      setInfoMessage("");
      try {
        const id = user?.userId ?? user?.id;
        if (!id) {
          setIssues([]);
          return;
        }
        const res = await IssueService.getIssuesByAssigneeId(id);
        if (!alive) return;
        const list = res.data || [];
        // Merge any updatedIssue passed via navigation state so the board reflects immediate changes
        try {
          const updated = location.state && location.state.updatedIssue;
          if (updated) {
            const key = String(updated.id || updated.issueId || "");
            const merged = [...list];
            const idx = merged.findIndex((it) => String(it.id || it.issueId) === key);
            if (idx >= 0) merged[idx] = { ...merged[idx], ...updated };
            else merged.unshift(updated);
            setIssues(merged);
            return;
          }
        } catch (err) {
          // ignore merge errors and fallback to fetched list
        }
        if (Array.isArray(list) && list.length === 0) {
          // show informational banner but still render empty columns
          setIssues([]);
          const msg = `No issues found on the project id ${id}`;
          setInfoMessage(msg);
          // persist a transient error (store plain string) so the IssueDetails view can show it if opened
          try {
            sessionStorage.setItem('assigneeIssueError', msg);
          } catch (e) {
            // ignore storage errors
          }
        } else {
          setIssues(list);
          setInfoMessage("");
        }
      } catch (e) {
        if (!alive) return;
        setError(e?.response?.data || e?.message || "Failed to load issues");
        setIssues([]);
        setInfoMessage("");
      } finally {
        if (!alive) return;
        setLoading(false);
      }
    }
    load();
    return () => (alive = false);
  }, [user?.userId ?? user?.id, location.key, location.state]);
 
  const navigate = useNavigate();
 
  // if URL contains ?status=KEY, scroll to that column after rendering
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const target = params.get('status');
    if (!target) return;
    const t = String(target).toUpperCase();
    // small timeout to allow column DOM to render
    const id = setTimeout(() => {
      const el = document.querySelector(`[data-status-attr="${t}"]`);
      if (el) {
        try { el.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch { el.scrollIntoView(); }
        // add highlight class briefly
        el.classList.add('its-column-highlight');
        setTimeout(() => el.classList.remove('its-column-highlight'), 2500);
      }
    }, 200);
    return () => clearTimeout(id);
  }, [location.search]);
 
  const filtered = useMemo(() => {
    const txt = (searchText || "").trim();
    if (!txt) return issues;
    return issues.filter((iss) => safeMatch(iss, txt));
  }, [issues, searchText]);
 
  const byStatus = useMemo(() => {
    const map = {};
    for (const s of STATUS_MAP) map[s.key] = [];
    for (const iss of filtered) {
      const st = String(iss.status || "").toUpperCase();
      // match to known keys, fallback to TO_DO
      const found = STATUS_MAP.find((m) => String(m.key).toUpperCase() === st) || STATUS_MAP.find((m) => String(m.label).toUpperCase() === st);
      const key = (found && found.key) || "TO_DO";
      map[key] = map[key] || [];
      map[key].push(iss);
    }
    return map;
  }, [filtered]);
 
  function renderCard(issue, onClick) {
    const pid = issue.id || issue.issueId || "-";
    const date = issue.createdOn || issue.createdAt || "";
    const pr = String(issue.priority || "").toUpperCase();
    // LOW -> green, MEDIUM -> blue, HIGH -> yellow, CRITICAL -> red
    const prClass = pr === "LOW"
      ? "bg-success"
      : pr === "MEDIUM"
      ? "bg-warning text-dark"
      : pr === "HIGH"
      ? "bg-danger text-dark"
      : pr === "CRITICAL"
      ? "text-dark bg-warning or text-white bg-danger"
      : "bg-secondary";
    const avatarLetter = (issue.assigneeName || user?.name || "U")[0] || "U";
 
    return (
      <div onClick={onClick} className="card mb-3 shadow-sm card-clickable">
        <div className="card-body p-3">
          <div className="d-flex justify-content-between align-items-start mb-1">
            <div className="small text-muted">Id: {pid}</div>
            <div className="small text-muted">{date}</div>
          </div>
 
          <div className="fw-semibold issue-title">{issue.summary || issue.title || "-"}</div>
          <div className="small text-muted mt-2 issue-description">{issue.description}</div>
 
          <div className="d-flex justify-content-between align-items-center mt-3">
            <div className="d-flex align-items-center">
                {user?.profile ? (
                  <img src={user.profile} alt={user?.name || 'avatar'} className="rounded-circle me-2 avatar-sm" style={{ width: 32, height: 32, objectFit: 'cover' }} />
                ) : (
                  <div className="rounded-circle bg-secondary d-flex align-items-center justify-content-center me-2 avatar-sm">
                    {avatarLetter.toUpperCase()}
                  </div>
                )}
                <div className="small">{issue.assigneeName || user?.name || "Unassigned"}</div>
              </div>
 
            <div>
              <span className={`badge ${prClass} issue-badge`}>{pr === 'UNKNOWN' ? '' : pr}</span>
            </div>
          </div>
        </div>
      </div>
    );
  }
 
  return (
    <div className="vh-100 d-flex flex-column">
      <OwnerHeader title="Issue Tracking System" searchText={searchText} setSearchText={setSearchText} />
 
      <div className="flex-grow-1 d-flex overflow-hidden">
        <div className="text-bg-dark p-3 app-sidebar">
          <div className="d-flex flex-column align-items-center text-center mb-3">
            <div className="mb-2" title={user?.name || ""}>
              {user?.profile ? (
                <img src={user.profile} alt={user?.name || 'avatar'} className="rounded-circle avatar-lg" style={{ width: 72, height: 72, objectFit: 'cover' }} />
              ) : (
                <div className="rounded-circle bg-secondary d-flex align-items-center justify-content-center mb-2 avatar-lg">
                  {user?.name?.[0]?.toUpperCase() || "U"}
                </div>
              )}
            </div>
            <div className="fw-semibold">{user?.name || ""}</div>
            <div className="small text-white-50">{user?.email || ""}</div>
          </div>
 
          <div className="d-flex justify-content-around mb-3">
            <div className="text-center">
              <div className="fw-semibold">{issues.length}</div>
              <div className="small text-white-50">Issues Assigned</div>
            </div>
            <div className="text-center">
              <div className="fw-semibold">{filtered.length}</div>
              <div className="small text-white-50">Visible</div>
            </div>
          </div>
 
          <button className="btn btn-logout w-100 mt-3" onClick={logout}>
            Logout
          </button>
        </div>
 
        <div className="flex-grow-1 p-3 bg-light overflow-auto">
          {loading ? (
            <div className="alert alert-info">Loading issues...</div>
          ) : error ? (
            (() => {
              let text = '';
              try {
                if (error && typeof error === 'object') {
                  // common shapes: { message: '...' } or { data: { message: '...' } }
                  if (error.message) text = String(error.message);
                  else if (error.data && typeof error.data === 'object' && error.data.message) text = String(error.data.message);
                  else text = JSON.stringify(error, null, 2);
                } else {
                  text = String(error);
                }
              } catch (e) {
                text = String(error);
              }
              const multiline = text.includes('\n');
              return multiline ? (
                <div className="alert alert-danger"><pre style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{text}</pre></div>
              ) : (
                <div className="alert alert-danger">{text}</div>
              );
            })()
          ) : (
            <div className="container-fluid">
              {infoMessage ? <div className="alert alert-info">{infoMessage}</div> : null}
              <div className="row gx-3">
                {STATUS_MAP.map((col, idx) => (
                  <div key={col.key} data-status-attr={col.key} className={`col-12 col-md-6 col-lg-3`}>
                    <div className={`its-column-header its-col-${idx} mb-2 d-flex align-items-center justify-content-between`}>
                        <div className="its-column-label"><i className={`${col.icon} me-2`} />{col.label}</div>
                        <div className="its-column-count">
                          <span className={`badge ${idx === 0 ? 'bg-danger' : idx === 1 ? 'bg-warning text-dark' : idx === 2 ? 'bg-info text-dark' : 'bg-success'}`}>{(byStatus[col.key] || []).length}</span>
                        </div>
                      </div>
 
                    <div className="its-column-body">
                      {(byStatus[col.key] || []).map((iss) => (
                        <div key={iss.id || iss.issueId}>
                          {renderCard(iss, () => navigate(`/assignee/issue/${iss.id || iss.issueId}`))}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}