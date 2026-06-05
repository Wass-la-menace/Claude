import React, { useState } from 'react';
import api from '../api';
import './ProductCard.css';

interface Product {
  id: number;
  requestor: string;
  request_date: string;
  gmid_code: string;
  gmid_description: string;
  go_bi_confirmed: string;
  go_gm_confirmed: string;
  country: string;
  business_rational: string;
  sales_recovery_plan: string;
  region: string;
  api: string;
  manufacturing_site: string;
  product_family: string;
  ns_y: number;
  vol_y: number;
  dm_y: number;
  veeva_link: string;
  ma_withdrawn: string;
  global_local_inn: string;
  status: string;
}

interface ValidationItem {
  validationId: number;
  decision: string;
  rational: string;
  isValidated: number;
  function: string;
  product: Product;
}

interface FinalProductItem extends Product {
  validations: any[];
  suggestedDecision: string;
  finalDecision: any;
}

interface ProductCardProps {
  item: ValidationItem | null;
  finalItem?: FinalProductItem | null;
  mode: 'validation' | 'final';
  onDone: () => void;
  onClose: () => void;
}

function Field({ label, value }: { label: string; value: any }) {
  if (value === null || value === undefined || value === '') return null;
  return (
    <div className="field">
      <span className="field-label">{label}</span>
      <span className="field-value">
        {typeof value === 'string' && (value.startsWith('http://') || value.startsWith('https://'))
          ? <a href={value} target="_blank" rel="noopener noreferrer">{value}</a>
          : String(value)
        }
      </span>
    </div>
  );
}

export default function ProductCard({ item, finalItem, mode, onDone, onClose }: ProductCardProps) {
  const product = mode === 'validation' ? item?.product : finalItem;
  const initialDecision = mode === 'validation'
    ? (item?.decision || 'pending')
    : (finalItem?.suggestedDecision || 'approved');

  const [decision, setDecision] = useState(initialDecision);
  const [rational, setRational] = useState(mode === 'validation' ? (item?.rational || '') : '');
  const [comments, setComments] = useState('');
  const [saving, setSaving] = useState(false);
  const [validating, setValidating] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  if (!product) return null;

  const handleSave = async () => {
    setSaving(true);
    setError('');
    try {
      await api.put(`/validations/${item!.validationId}/save`, { decision, rational });
      setSuccess('Saved successfully');
      setTimeout(() => setSuccess(''), 2000);
    } catch (e: any) {
      setError(e.response?.data?.error || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleValidate = async () => {
    if (decision === 'pending') {
      setError('Please select Approved or Rejected before validating');
      return;
    }
    if (decision === 'rejected' && !rational.trim()) {
      setError('Rational is required when rejecting');
      return;
    }
    setValidating(true);
    setError('');
    try {
      await api.put(`/validations/${item!.validationId}/validate`, { decision, rational });
      onDone();
    } catch (e: any) {
      setError(e.response?.data?.error || 'Validation failed');
    } finally {
      setValidating(false);
    }
  };

  const handleFinalDecision = async () => {
    if (!['approved', 'rejected'].includes(decision)) {
      setError('Please select a decision');
      return;
    }
    setValidating(true);
    setError('');
    try {
      await api.post(`/validations/final/${product.id}`, { decision, comments });
      onDone();
    } catch (e: any) {
      setError(e.response?.data?.error || 'Submission failed');
    } finally {
      setValidating(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal product-modal">
        <div className="modal-header">
          <div>
            <h3>{product.gmid_description || 'Product Details'}</h3>
            <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
              <span className="tag">{product.gmid_code}</span>
              {mode === 'validation' && item && <span className="tag" style={{ background: '#e8eaf6', color: '#3949ab' }}>{item.function}</span>}
              <span className={`badge badge-${product.status}`}>{product.status.replace('_', ' ')}</span>
            </div>
          </div>
          <button className="close-btn" onClick={onClose}>✕</button>
        </div>

        <div className="modal-body">
          {/* Product Info */}
          <div className="product-section">
            <h4>Product Information</h4>
            <div className="fields-grid">
              <Field label="Requestor" value={product.requestor} />
              <Field label="Request Date" value={product.request_date} />
              <Field label="GMID Code" value={product.gmid_code} />
              <Field label="GMID Description" value={product.gmid_description} />
              <Field label="Country" value={product.country} />
              <Field label="Region" value={product.region} />
              <Field label="API" value={product.api} />
              <Field label="Product Family" value={product.product_family} />
              <Field label="Manufacturing Site" value={product.manufacturing_site} />
              <Field label="Global/Local INN" value={product.global_local_inn} />
              <Field label="Go B&I Confirmed" value={product.go_bi_confirmed} />
              <Field label="Go GM Confirmed" value={product.go_gm_confirmed} />
            </div>
          </div>

          <div className="product-section">
            <h4>Financial & Commercial</h4>
            <div className="fields-grid">
              <Field label="NS Y" value={product.ns_y} />
              <Field label="Vol Y" value={product.vol_y} />
              <Field label="DM Y" value={product.dm_y} />
              <Field label="MA Withdrawn?" value={product.ma_withdrawn} />
              <Field label="Veeva Link" value={product.veeva_link} />
            </div>
          </div>

          {product.business_rational && (
            <div className="product-section">
              <h4>Business Rational</h4>
              <p className="text-block">{product.business_rational}</p>
            </div>
          )}

          {product.sales_recovery_plan && (
            <div className="product-section">
              <h4>Sales Recovery Plan</h4>
              <p className="text-block">{product.sales_recovery_plan}</p>
            </div>
          )}

          {/* Validations summary for final mode */}
          {mode === 'final' && finalItem && finalItem.validations.length > 0 && (
            <div className="product-section">
              <h4>Function Validations</h4>
              <div className="validations-summary">
                {finalItem.validations.map((v: any) => (
                  <div key={v.id} className="validation-row">
                    <span className="tag">{v.function}</span>
                    <span className={`badge badge-${v.decision}`}>{v.decision}</span>
                    {v.rational && <span className="val-rational">{v.rational}</span>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Decision Form */}
          <div className="product-section decision-section">
            <h4>{mode === 'final' ? 'Final Decision' : 'Your Decision'}</h4>

            {error && <div className="alert alert-error">{error}</div>}
            {success && <div className="alert alert-success">{success}</div>}

            <div className="form-group">
              <label>Decision</label>
              <div className="radio-group">
                <label className="radio-option">
                  <input type="radio" name="decision" value="approved"
                    checked={decision === 'approved'}
                    onChange={() => setDecision('approved')} />
                  <span style={{ color: 'var(--success)' }}>✓ Approved</span>
                </label>
                <label className="radio-option">
                  <input type="radio" name="decision" value="rejected"
                    checked={decision === 'rejected'}
                    onChange={() => setDecision('rejected')} />
                  <span style={{ color: 'var(--danger)' }}>✗ Rejected</span>
                </label>
              </div>
            </div>

            {mode === 'validation' && (
              <div className="form-group">
                <label>Rational {decision === 'rejected' && <span style={{ color: 'var(--danger)' }}>*</span>}</label>
                <textarea
                  value={rational}
                  onChange={(e) => setRational(e.target.value)}
                  placeholder={decision === 'rejected' ? 'Required: explain your rejection rationale...' : 'Optional: add notes...'}
                />
              </div>
            )}

            {mode === 'final' && (
              <div className="form-group">
                <label>Comments</label>
                <textarea
                  value={comments}
                  onChange={(e) => setComments(e.target.value)}
                  placeholder="Optional: add final decision comments..."
                />
              </div>
            )}
          </div>
        </div>

        <div className="modal-footer">
          <button className="btn-secondary" onClick={onClose}>Cancel</button>
          {mode === 'validation' && (
            <>
              <button className="btn-secondary" onClick={handleSave} disabled={saving}>
                {saving ? 'Saving...' : 'Save'}
              </button>
              <button className="btn-primary" onClick={handleValidate} disabled={validating}>
                {validating ? 'Validating...' : 'Validate'}
              </button>
            </>
          )}
          {mode === 'final' && (
            <button className="btn-primary" onClick={handleFinalDecision} disabled={validating}>
              {validating ? 'Submitting...' : 'Submit Final Decision'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
