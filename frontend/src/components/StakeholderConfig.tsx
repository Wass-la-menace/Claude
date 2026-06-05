import React, { useState, useEffect } from 'react';
import api from '../api';
import './StakeholderConfig.css';

const FUNCTIONS = ['Global RGM', 'Science Hub', 'M&S', 'Alliance', 'ARMS', 'Finance'];

interface RoutingRule {
  id: number;
  function: string;
  region: string | null;
  api: string | null;
  global_local_inn: string | null;
  product_family: string | null;
  manufacturing_site: string | null;
  user_id: number;
  user_name: string;
  user_email: string;
}

interface User {
  id: number;
  name: string;
  email: string;
  function: string;
}

const emptyRule = {
  function: 'Global RGM',
  region: '',
  api: '',
  global_local_inn: '',
  product_family: '',
  manufacturing_site: '',
  user_id: '',
};

export default function StakeholderConfig() {
  const [rules, setRules] = useState<RoutingRule[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<RoutingRule | null>(null);
  const [form, setForm] = useState({ ...emptyRule });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [filterFn, setFilterFn] = useState('all');

  const fetchRules = async () => {
    try {
      const res = await api.get('/stakeholders');
      setRules(res.data);
    } catch {}
  };

  useEffect(() => {
    Promise.all([
      api.get('/stakeholders'),
      api.get('/users'),
    ]).then(([r, u]) => {
      setRules(r.data);
      setUsers(u.data.filter((us: any) => us.role !== 'reader'));
    }).catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const openNew = () => {
    setEditing(null);
    setForm({ ...emptyRule });
    setShowForm(true);
    setError('');
  };

  const openEdit = (rule: RoutingRule) => {
    setEditing(rule);
    setForm({
      function: rule.function,
      region: rule.region || '',
      api: rule.api || '',
      global_local_inn: rule.global_local_inn || '',
      product_family: rule.product_family || '',
      manufacturing_site: rule.manufacturing_site || '',
      user_id: String(rule.user_id),
    });
    setShowForm(true);
    setError('');
  };

  const handleSave = async () => {
    if (!form.user_id) {
      setError('Please select a user');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const payload = {
        function: form.function,
        region: form.region || null,
        api: form.api || null,
        global_local_inn: form.global_local_inn || null,
        product_family: form.product_family || null,
        manufacturing_site: form.manufacturing_site || null,
        user_id: Number(form.user_id),
      };

      if (editing) {
        await api.put(`/stakeholders/${editing.id}`, payload);
      } else {
        await api.post('/stakeholders', payload);
      }
      await fetchRules();
      setShowForm(false);
    } catch (e: any) {
      setError(e.response?.data?.error || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Delete this routing rule?')) return;
    try {
      await api.delete(`/stakeholders/${id}`);
      setRules((prev) => prev.filter((r) => r.id !== id));
    } catch (e: any) {
      alert(e.response?.data?.error || 'Delete failed');
    }
  };

  const filtered = filterFn === 'all' ? rules : rules.filter((r) => r.function === filterFn);

  return (
    <div className="stakeholder-config">
      <div className="sc-header">
        <div>
          <h3>Stakeholder Routing Rules</h3>
          <p style={{ color: 'var(--text-secondary)', fontSize: 13, marginTop: 4 }}>
            Define which users validate products based on product attributes. Blank fields match everything.
          </p>
        </div>
        <button className="btn-primary" onClick={openNew}>+ Add Rule</button>
      </div>

      <div style={{ display: 'flex', gap: 12, marginBottom: 16, alignItems: 'center' }}>
        <label style={{ fontSize: 13 }}>Filter by function:</label>
        <select value={filterFn} onChange={(e) => setFilterFn(e.target.value)} style={{ width: 180 }}>
          <option value="all">All Functions</option>
          {FUNCTIONS.map((fn) => <option key={fn} value={fn}>{fn}</option>)}
        </select>
      </div>

      {loading ? (
        <div className="loading-overlay"><div className="spinner" /></div>
      ) : filtered.length === 0 ? (
        <div className="empty-state">
          <h3>No routing rules</h3>
          <p>Add rules to assign validators to products.</p>
        </div>
      ) : (
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Function</th>
                <th>Region</th>
                <th>API</th>
                <th>Global/Local INN</th>
                <th>Product Family</th>
                <th>Mfg Site</th>
                <th>Assigned User</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((rule) => (
                <tr key={rule.id}>
                  <td><span className="tag">{rule.function}</span></td>
                  <td>{rule.region || <span style={{ color: '#9ca3af' }}>any</span>}</td>
                  <td>{rule.api || <span style={{ color: '#9ca3af' }}>any</span>}</td>
                  <td>{rule.global_local_inn || <span style={{ color: '#9ca3af' }}>any</span>}</td>
                  <td>{rule.product_family || <span style={{ color: '#9ca3af' }}>any</span>}</td>
                  <td>{rule.manufacturing_site || <span style={{ color: '#9ca3af' }}>any</span>}</td>
                  <td>
                    <div className="user-cell">
                      <span className="user-name-cell">{rule.user_name}</span>
                      <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{rule.user_email}</span>
                    </div>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button className="btn-secondary btn-sm" onClick={() => openEdit(rule)}>Edit</button>
                      <button className="btn-danger btn-sm" onClick={() => handleDelete(rule.id)}>Delete</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Form Modal */}
      {showForm && (
        <div className="modal-overlay">
          <div className="modal">
            <div className="modal-header">
              <h3>{editing ? 'Edit Routing Rule' : 'Add Routing Rule'}</h3>
              <button className="close-btn" onClick={() => setShowForm(false)}>✕</button>
            </div>
            <div className="modal-body">
              {error && <div className="alert alert-error">{error}</div>}

              <div className="form-group">
                <label>Function *</label>
                <select value={form.function} onChange={(e) => setForm({ ...form, function: e.target.value })}>
                  {FUNCTIONS.map((fn) => <option key={fn} value={fn}>{fn}</option>)}
                </select>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Region <span className="optional">(leave blank = match all)</span></label>
                  <input value={form.region} onChange={(e) => setForm({ ...form, region: e.target.value })} placeholder="e.g. EMEA" />
                </div>
                <div className="form-group">
                  <label>API <span className="optional">(leave blank = match all)</span></label>
                  <input value={form.api} onChange={(e) => setForm({ ...form, api: e.target.value })} placeholder="e.g. Ibuprofen" />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Global/Local INN <span className="optional">(optional)</span></label>
                  <input value={form.global_local_inn} onChange={(e) => setForm({ ...form, global_local_inn: e.target.value })} />
                </div>
                <div className="form-group">
                  <label>Product Family <span className="optional">(optional)</span></label>
                  <input value={form.product_family} onChange={(e) => setForm({ ...form, product_family: e.target.value })} />
                </div>
              </div>

              <div className="form-group">
                <label>Manufacturing Site <span className="optional">(optional)</span></label>
                <input value={form.manufacturing_site} onChange={(e) => setForm({ ...form, manufacturing_site: e.target.value })} />
              </div>

              <div className="form-group">
                <label>Assign to User *</label>
                <select value={form.user_id} onChange={(e) => setForm({ ...form, user_id: e.target.value })}>
                  <option value="">Select user...</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.function || u.email})
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn-secondary" onClick={() => setShowForm(false)}>Cancel</button>
              <button className="btn-primary" onClick={handleSave} disabled={saving}>
                {saving ? 'Saving...' : 'Save Rule'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
