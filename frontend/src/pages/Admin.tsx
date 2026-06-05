import React, { useState, useEffect, useRef } from 'react';
import api from '../api';
import StakeholderConfig from '../components/StakeholderConfig';
import './Admin.css';

const ROLES = ['admin', 'valideur', 'reader'];
const FUNCTIONS = ['Global RGM', 'Science Hub', 'M&S', 'Alliance', 'ARMS', 'Finance', 'Simply'];

interface User {
  id: number;
  email: string;
  name: string;
  role: string;
  function: string | null;
  created_at: string;
}

interface Batch {
  id: number;
  filename: string;
  uploader_name: string;
  uploaded_at: string;
  product_count: number;
}

const emptyUserForm = { email: '', name: '', password: '', role: 'valideur', function: 'Global RGM' };

export default function Admin() {
  const [activeTab, setActiveTab] = useState<'upload' | 'users' | 'routing'>('upload');
  const [users, setUsers] = useState<User[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [loadingBatches, setLoadingBatches] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadMsg, setUploadMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [showUserForm, setShowUserForm] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [userForm, setUserForm] = useState({ ...emptyUserForm });
  const [userError, setUserError] = useState('');
  const [savingUser, setSavingUser] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchUsers = async () => {
    setLoadingUsers(true);
    try {
      const res = await api.get('/users');
      setUsers(res.data);
    } catch {}
    setLoadingUsers(false);
  };

  const fetchBatches = async () => {
    setLoadingBatches(true);
    try {
      const res = await api.get('/upload/batches');
      setBatches(res.data);
    } catch {}
    setLoadingBatches(false);
  };

  useEffect(() => {
    if (activeTab === 'users') fetchUsers();
    if (activeTab === 'upload') fetchBatches();
  }, [activeTab]);

  // Initial load
  useEffect(() => { fetchBatches(); }, []);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setUploadMsg(null);
    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await api.post('/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setUploadMsg({
        type: 'success',
        text: `Upload successful! ${res.data.productsCreated} products created, ${res.data.validatorsNotified} validators notified.`,
      });
      fetchBatches();
    } catch (e: any) {
      setUploadMsg({
        type: 'error',
        text: e.response?.data?.error || 'Upload failed',
      });
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const openNewUser = () => {
    setEditingUser(null);
    setUserForm({ ...emptyUserForm });
    setShowUserForm(true);
    setUserError('');
  };

  const openEditUser = (u: User) => {
    setEditingUser(u);
    setUserForm({
      email: u.email,
      name: u.name,
      password: '',
      role: u.role,
      function: u.function || 'Global RGM',
    });
    setShowUserForm(true);
    setUserError('');
  };

  const handleSaveUser = async () => {
    if (!userForm.email || !userForm.name || !userForm.role) {
      setUserError('Email, name and role are required');
      return;
    }
    if (!editingUser && !userForm.password) {
      setUserError('Password is required for new users');
      return;
    }

    setSavingUser(true);
    setUserError('');
    try {
      const payload: any = {
        email: userForm.email,
        name: userForm.name,
        role: userForm.role,
        function: userForm.function || null,
      };
      if (userForm.password) payload.password = userForm.password;

      if (editingUser) {
        await api.put(`/users/${editingUser.id}`, payload);
      } else {
        await api.post('/users', payload);
      }
      await fetchUsers();
      setShowUserForm(false);
    } catch (e: any) {
      setUserError(e.response?.data?.error || 'Save failed');
    } finally {
      setSavingUser(false);
    }
  };

  const handleDeleteUser = async (id: number, name: string) => {
    if (!confirm(`Delete user "${name}"? This will also remove their routing rules.`)) return;
    try {
      await api.delete(`/users/${id}`);
      setUsers((prev) => prev.filter((u) => u.id !== id));
    } catch (e: any) {
      alert(e.response?.data?.error || 'Delete failed');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Administration</h1>
          <p className="page-subtitle">Manage data uploads, users, and routing configuration</p>
        </div>
      </div>

      <div className="tabs">
        <button className={`tab ${activeTab === 'upload' ? 'active' : ''}`} onClick={() => setActiveTab('upload')}>
          Data Upload
        </button>
        <button className={`tab ${activeTab === 'users' ? 'active' : ''}`} onClick={() => setActiveTab('users')}>
          User Management
        </button>
        <button className={`tab ${activeTab === 'routing' ? 'active' : ''}`} onClick={() => setActiveTab('routing')}>
          Stakeholder Routing
        </button>
      </div>

      {/* Data Upload Tab */}
      {activeTab === 'upload' && (
        <div>
          <div className="card upload-card">
            <h2 style={{ marginBottom: 8 }}>Upload Product Data</h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: 13, marginBottom: 20 }}>
              Upload an Excel file (.xlsx or .xls) containing product data. Products will be automatically assigned to validators based on routing rules.
            </p>

            {uploadMsg && (
              <div className={`alert alert-${uploadMsg.type}`} style={{ marginBottom: 16 }}>
                {uploadMsg.text}
              </div>
            )}

            <div className="upload-area" onClick={() => fileInputRef.current?.click()}>
              <div className="upload-icon">📤</div>
              <p className="upload-label">Click to upload Excel file</p>
              <p className="upload-hint">.xlsx or .xls format</p>
              {uploading && <div className="spinner" style={{ marginTop: 8 }} />}
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls"
              onChange={handleUpload}
              style={{ display: 'none' }}
            />
          </div>

          {/* Batch history */}
          <div className="card" style={{ marginTop: 20 }}>
            <h3 style={{ marginBottom: 16 }}>Upload History</h3>
            {loadingBatches ? (
              <div className="loading-overlay"><div className="spinner" /></div>
            ) : batches.length === 0 ? (
              <div className="empty-state" style={{ padding: 24 }}>
                <p>No uploads yet.</p>
              </div>
            ) : (
              <div className="table-wrapper">
                <table>
                  <thead>
                    <tr>
                      <th>Filename</th>
                      <th>Uploaded By</th>
                      <th>Upload Date</th>
                      <th>Products</th>
                    </tr>
                  </thead>
                  <tbody>
                    {batches.map((b) => (
                      <tr key={b.id}>
                        <td>📄 {b.filename}</td>
                        <td>{b.uploader_name}</td>
                        <td>{new Date(b.uploaded_at).toLocaleString()}</td>
                        <td><span className="tag">{b.product_count}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Users Tab */}
      {activeTab === 'users' && (
        <div className="card">
          <div className="sc-header" style={{ marginBottom: 20 }}>
            <h2>User Management</h2>
            <button className="btn-primary" onClick={openNewUser}>+ Add User</button>
          </div>

          {loadingUsers ? (
            <div className="loading-overlay"><div className="spinner" /></div>
          ) : (
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Role</th>
                    <th>Function</th>
                    <th>Created</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td><strong>{u.name}</strong></td>
                      <td>{u.email}</td>
                      <td><span className={`badge badge-${u.role === 'admin' ? 'approved' : u.role === 'valideur' ? 'in_progress' : 'pending'}`}>{u.role}</span></td>
                      <td>{u.function ? <span className="tag">{u.function}</span> : <span style={{ color: '#9ca3af' }}>—</span>}</td>
                      <td>{new Date(u.created_at).toLocaleDateString()}</td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button className="btn-secondary btn-sm" onClick={() => openEditUser(u)}>Edit</button>
                          <button className="btn-danger btn-sm" onClick={() => handleDeleteUser(u.id, u.name)}>Delete</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Routing Tab */}
      {activeTab === 'routing' && (
        <div className="card">
          <StakeholderConfig />
        </div>
      )}

      {/* User Form Modal */}
      {showUserForm && (
        <div className="modal-overlay">
          <div className="modal">
            <div className="modal-header">
              <h3>{editingUser ? 'Edit User' : 'Add New User'}</h3>
              <button className="close-btn" onClick={() => setShowUserForm(false)}>✕</button>
            </div>
            <div className="modal-body">
              {userError && <div className="alert alert-error">{userError}</div>}

              <div className="form-row">
                <div className="form-group">
                  <label>Name *</label>
                  <input value={userForm.name} onChange={(e) => setUserForm({ ...userForm, name: e.target.value })} placeholder="Full name" />
                </div>
                <div className="form-group">
                  <label>Email *</label>
                  <input type="email" value={userForm.email} onChange={(e) => setUserForm({ ...userForm, email: e.target.value })} placeholder="user@example.com" />
                </div>
              </div>

              <div className="form-group">
                <label>Password {editingUser && <span className="optional">(leave blank to keep current)</span>}</label>
                <input type="password" value={userForm.password} onChange={(e) => setUserForm({ ...userForm, password: e.target.value })} placeholder={editingUser ? 'Leave blank to keep unchanged' : 'Set password'} />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Role *</label>
                  <select value={userForm.role} onChange={(e) => setUserForm({ ...userForm, role: e.target.value })}>
                    {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label>Function</label>
                  <select value={userForm.function} onChange={(e) => setUserForm({ ...userForm, function: e.target.value })}>
                    <option value="">None</option>
                    {FUNCTIONS.map((f) => <option key={f} value={f}>{f}</option>)}
                  </select>
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn-secondary" onClick={() => setShowUserForm(false)}>Cancel</button>
              <button className="btn-primary" onClick={handleSaveUser} disabled={savingUser}>
                {savingUser ? 'Saving...' : 'Save User'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
