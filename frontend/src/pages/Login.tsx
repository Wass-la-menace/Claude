import React, { useState, FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../App';
import api from '../api';
import './Login.css';

export default function Login() {
  const { login, user } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (user) {
    navigate('/');
    return null;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.post('/auth/login', { email, password });
      login(res.data.token, res.data.user);
      navigate('/');
    } catch (err: any) {
      setError(err.response?.data?.error || 'Login failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-container">
        <div className="login-header">
          <div className="login-logo">
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </div>
          <h1>Pruning Validation Portal</h1>
          <p>Pharmaceutical Product Review System</p>
        </div>

        <div className="login-card">
          <h2>Sign In</h2>
          <p className="login-subtitle">Enter your credentials to access the portal</p>

          {error && <div className="alert alert-error">{error}</div>}

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label htmlFor="email">Email Address</label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
                autoFocus
              />
            </div>

            <div className="form-group">
              <label htmlFor="password">Password</label>
              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                required
              />
            </div>

            <button type="submit" className="btn-primary login-btn" disabled={loading}>
              {loading ? <><span className="spinner" style={{ width: 14, height: 14 }} /> Signing in...</> : 'Sign In'}
            </button>
          </form>

          <div className="login-demo">
            <p>Demo accounts:</p>
            <div className="demo-accounts">
              <button type="button" onClick={() => { setEmail('admin@example.com'); setPassword('admin123'); }}>Admin</button>
              <button type="button" onClick={() => { setEmail('rgm@example.com'); setPassword('pass123'); }}>RGM</button>
              <button type="button" onClick={() => { setEmail('reader@example.com'); setPassword('pass123'); }}>Reader</button>
            </div>
          </div>
        </div>

        <p className="login-footer">© 2024 Pharma Pruning Validation System</p>
      </div>
    </div>
  );
}
