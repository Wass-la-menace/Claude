import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../App';
import api from '../api';
import ProductCard from '../components/ProductCard';
import './TodoList.css';

interface Product {
  id: number;
  gmid_code: string;
  gmid_description: string;
  requestor: string;
  request_date: string;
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

interface FinalProductItem {
  id: number;
  gmid_code: string;
  gmid_description: string;
  region: string;
  api: string;
  country: string;
  status: string;
  product_family: string;
  manufacturing_site: string;
  requestor: string;
  request_date: string;
  go_bi_confirmed: string;
  go_gm_confirmed: string;
  business_rational: string;
  sales_recovery_plan: string;
  ns_y: number;
  vol_y: number;
  dm_y: number;
  veeva_link: string;
  ma_withdrawn: string;
  global_local_inn: string;
  validations: any[];
  suggestedDecision: string;
  finalDecision: any;
}

function StatusBadge({ status, decision }: { status?: string; decision?: string }) {
  const val = decision || status || 'pending';
  return <span className={`badge badge-${val}`}>{val.replace('_', ' ')}</span>;
}

export default function TodoList() {
  const { user } = useAuth();
  const [validations, setValidations] = useState<ValidationItem[]>([]);
  const [finalProducts, setFinalProducts] = useState<FinalProductItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<ValidationItem | null>(null);
  const [selectedFinal, setSelectedFinal] = useState<FinalProductItem | null>(null);
  const [activeTab, setActiveTab] = useState<'todo' | 'final'>('todo');

  const isSimply = user?.function === 'Simply';
  const isValideur = user?.role === 'valideur';

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      if (isValideur) {
        const res = await api.get('/validations/my');
        setValidations(res.data);
      }
      if (isSimply || user?.role === 'admin') {
        const res = await api.get('/validations/awaiting-final');
        setFinalProducts(res.data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [isValideur, isSimply, user?.role]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleDone = () => {
    setSelected(null);
    setSelectedFinal(null);
    fetchData();
  };

  const showTabs = (isValideur || isSimply) && user?.role === 'admin';

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">
            {isSimply && !isValideur ? 'Final Decisions' : 'My Tasks'}
          </h1>
          <p className="page-subtitle">
            {isValideur && `${validations.length} product(s) awaiting your validation`}
            {isSimply && !isValideur && `${finalProducts.length} product(s) awaiting final decision`}
          </p>
        </div>
      </div>

      {/* Tabs for admin who can see both */}
      {showTabs && (
        <div className="tabs">
          <button className={`tab ${activeTab === 'todo' ? 'active' : ''}`} onClick={() => setActiveTab('todo')}>
            Validations ({validations.length})
          </button>
          <button className={`tab ${activeTab === 'final' ? 'active' : ''}`} onClick={() => setActiveTab('final')}>
            Final Decisions ({finalProducts.length})
          </button>
        </div>
      )}

      {loading ? (
        <div className="loading-overlay"><div className="spinner" /><span>Loading...</span></div>
      ) : (
        <>
          {/* Valideur todo list */}
          {isValideur && (!showTabs || activeTab === 'todo') && (
            <div className="card">
              {validations.length === 0 ? (
                <div className="empty-state">
                  <h3>All done!</h3>
                  <p>No products are currently assigned to you for validation.</p>
                </div>
              ) : (
                <div className="table-wrapper">
                  <table>
                    <thead>
                      <tr>
                        <th>GMID Code</th>
                        <th>Description</th>
                        <th>Region</th>
                        <th>API</th>
                        <th>Country</th>
                        <th>Product Family</th>
                        <th>Function</th>
                        <th>Current Decision</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {validations.map((v) => (
                        <tr key={v.validationId}>
                          <td><span className="tag">{v.product.gmid_code}</span></td>
                          <td>{v.product.gmid_description}</td>
                          <td>{v.product.region || '—'}</td>
                          <td>{v.product.api || '—'}</td>
                          <td>{v.product.country || '—'}</td>
                          <td>{v.product.product_family || '—'}</td>
                          <td><span className="tag" style={{ background: '#e8eaf6', color: '#3949ab' }}>{v.function}</span></td>
                          <td><StatusBadge decision={v.decision} /></td>
                          <td>
                            <button className="btn-primary btn-sm" onClick={() => setSelected(v)}>
                              Validate
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* Simply final decisions */}
          {(isSimply || user?.role === 'admin') && (!showTabs || activeTab === 'final') && (
            <div className="card">
              {finalProducts.length === 0 ? (
                <div className="empty-state">
                  <h3>No products awaiting final decision</h3>
                  <p>Products will appear here once all function validations are complete.</p>
                </div>
              ) : (
                <div className="table-wrapper">
                  <table>
                    <thead>
                      <tr>
                        <th>GMID Code</th>
                        <th>Description</th>
                        <th>Region</th>
                        <th>API</th>
                        <th>Country</th>
                        <th>Suggested Decision</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {finalProducts.map((p) => (
                        <tr key={p.id}>
                          <td><span className="tag">{p.gmid_code}</span></td>
                          <td>{p.gmid_description}</td>
                          <td>{p.region || '—'}</td>
                          <td>{p.api || '—'}</td>
                          <td>{p.country || '—'}</td>
                          <td><StatusBadge decision={p.suggestedDecision} /></td>
                          <td>
                            <button className="btn-primary btn-sm" onClick={() => setSelectedFinal(p)}>
                              Decide
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {selected && (
        <ProductCard
          item={selected}
          finalItem={null}
          mode="validation"
          onDone={handleDone}
          onClose={() => setSelected(null)}
        />
      )}

      {selectedFinal && (
        <ProductCard
          item={null}
          finalItem={selectedFinal as any}
          mode="final"
          onDone={handleDone}
          onClose={() => setSelectedFinal(null)}
        />
      )}
    </div>
  );
}
