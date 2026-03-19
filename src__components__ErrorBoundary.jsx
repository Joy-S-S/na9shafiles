import { Component } from 'react';

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    if (import.meta.env.DEV) {
      console.error('ErrorBoundary caught:', error, errorInfo);
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: '60vh',
          padding: '40px 20px',
          textAlign: 'center',
          fontFamily: 'var(--font)',
          color: 'var(--text)',
        }}>
          <i className="fas fa-exclamation-triangle" style={{ fontSize: '3rem', color: 'var(--danger)', marginBottom: 20 }} />
          <h2 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: 12 }}>حدث خطأ غير متوقع</h2>
          <p style={{ fontSize: '0.95rem', color: 'var(--text-light)', marginBottom: 24, maxWidth: 400 }}>
            نعتذر عن هذا الخطأ. يرجى تحديث الصفحة أو المحاولة مرة أخرى لاحقاً.
          </p>
          <button
            onClick={() => window.location.reload()}
            style={{
              padding: '12px 32px',
              background: 'var(--primary)',
              color: '#fff',
              border: 'none',
              borderRadius: '50rem',
              fontWeight: 700,
              fontSize: '0.95rem',
              cursor: 'pointer',
              fontFamily: 'var(--font)',
            }}
          >
            تحديث الصفحة
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
