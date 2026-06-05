import React, { useState, useEffect } from 'react';
import api from '../api';
import './Visualization.css';

const FUNCTIONS = ['Global RGM', 'Science Hub', 'M&S', 'Alliance', 'ARMS', 'Finance'];

interface Product {
  id: number;
  gmid_code: string;
  gmid_description: string;
  requestor: string;
  request_date: string;
  country: string;
  region: string;
  api: string;
  product_family: string;
  manufacturing_site: string;
  global_local_inn: string;
  ns_y: number;
  vol_y: number;
  dm_y: number;
  status: string;
  funcStatuses: Record<string, string>;
  finalDecision: { decision: string; comments: string } | null;
}

function FuncBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    approved: 'badge-approved',
    rejected: 'badge-rejected',
    pending: 'badge-pending',
    'n/a': 'badge-na',
  };
  return <span className={`badge ${map[status] || 'badge-na'}`}>{status}</span>;
}

export default function Visualization() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  useEffect(() => {
    api.get('/products')
      .then((res) => setProducts(res.data))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const filtered = products.filter((p) => {
    const q = search.toLowerCase();
    const matchSearch = !q || [p.gmid_code, p.gmid_description, p.country, p.region, p.api, p.product_family]
      .some((f) => f?.toLowerCase().includes(q));
    const matchStatus = statusFilter === 'all' || p.status === statusFilter;
    return matchSearch && matchStatus;
  });

  const statusCounts = products.reduce((acc, p) => {
    acc[p.status] = (acc[p.status] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  if (loading) {
    return <div className="loading-overlay"><div className="spinner" /><span>Loading products...</span></div>;
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Product Visualization</h1>
          <p className="page-subtitle">Overview of all products and their validation status</p>
        </div>
      </div>

      {/* Summary stats */}
      <div className="viz-stats">
        {[
          { label: 'Total', value: products.length, color: '#6b7280' },
          { label: 'Pending', value: statusCounts['pending'] || 0, color: '#6b7280' },
          { label: 'In Progress', value: statusCounts['in_progress'] || 0, color: 'var(--warning)' },
          { label: 'Awaiting Final', value: statusCounts['awaiting_final'] || 0, color: '#3949ab' },
          { label: 'Completed', value: statusCounts['completed'] || 0, color: 'var(--success)' },
        ].map((s) => (
          <div key={s.label} className="viz-stat" style={{ borderColor: s.color }}>
            <span className="viz-stat-value" style={{ color: s.color }}>{s.value}</span>
            <span className="viz-stat-label">{s.label}</span>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="viz-filters card">
        <input
          type="search"
          placeholder="Search by GMID, description, country, region..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ maxWidth: 320 }}
        />
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={{ width: 'auto' }}>
          <option value="all">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="in_progress">In Progress</option>
          <option value="awaiting_final">Awaiting Final</option>
          <option value="completed">Completed</option>
        </select>
        <span className="viz-count">{filtered.length} of {products.length} products</span>
      </div>

      {/* Table */}
      <div className="card" style={{ padding: 0 }}>
        {filtered.length === 0 ? (
          <div className="empty-state">
            <h3>No products found</h3>
            <p>Try adjusting your search or filters.</p>
          </div>
        ) : (
          <div className="table-wrapper viz-table-wrapper">
            <table>
              <thead>
                <tr>
                  <th style={{ minWidth: 110 }}>GMID Code</th>
                  <th style={{ minWidth: 200 }}>Description</th>
                  <th>Region</th>
                  <th>API</th>
                  <th>Country</th>
                  <th>Product Family</th>
                  <th>NS Y</th>
                  <th>Status</th>
                  {FUNCTIONS.map((fn) => (
                    <th key={fn} style={{ minWidth: 110 }}>{fn}</th>
                  ))}
                  <th style={{ minWidth: 120 }}>Final Decision</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((p) => (
                  <tr key={p.id}>
                    <td><span className="tag">{p.gmid_code}</span></td>
                    <td className="desc-cell" title={p.gmid_description}>{p.gmid_description}</td>
                    <td>{p.region || '—'}</td>
                    <td>{p.api || '—'}</td>
                    <td>{p.country || '—'}</td>
                    <td>{p.product_family || '—'}</td>
                    <td>{p.ns_y !== null ? p.ns_y?.toFixed(1) : '—'}</td>
                    <td><span className={`badge badge-${p.status}`}>{p.status.replace('_', ' ')}</span></td>
                    {FUNCTIONS.map((fn) => (
                      <td key={fn} className={`func-cell func-${p.funcStatuses[fn] || 'na'}`}>
                        <FuncBadge status={p.funcStatuses[fn] || 'n/a'} />
                      </td>
                    ))}
                    <td>
                      {p.finalDecision ? (
                        <span className={`badge badge-${p.finalDecision.decision}`}>
                          {p.finalDecision.decision}
                        </span>
                      ) : (
                        <span className="badge badge-na">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
