import React from 'react';
import { Link } from 'react-router-dom';

export default function Maintenance() {
  return (
    <div style={{
      height: '100vh',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      textAlign: 'center',
      padding: '2rem',
      background: '#f8f9fa',
      fontFamily: 'inherit'
    }}>
      <div style={{
        background: 'white',
        padding: '3rem',
        borderRadius: '24px',
        boxShadow: '0 20px 50px rgba(0,0,0,0.05)',
        maxWidth: '500px'
      }}>
        <div style={{
          fontSize: '4rem',
          color: 'var(--primary)',
          marginBottom: '1.5rem'
        }}>
          <i className="fas fa-tools"></i>
        </div>
        <h1 style={{ fontSize: '1.8rem', fontWeight: 800, marginBottom: '1rem' }}>نحن في مهمة لتطوير تجربتكم</h1>
        <p style={{ color: '#666', lineHeight: 1.6, marginBottom: '2rem' }}>
          متجر نقشة حالياً في وضع الصيانة لإضافة ميزات جديدة مذهلة. سنعود إليكم قريباً جداً بتصميماتنا الفريدة. تابعونا على منصات التواصل الاجتماعي للمستجدات!
        </p>
        <div style={{ display: 'flex', gap: '1.5rem', justifyContent: 'center' }}>
          <a href="https://www.instagram.com/na9shha/" target="_blank" rel="noopener noreferrer" style={{ fontSize: '1.8rem', color: '#E1306C' }} title="Instagram">
            <i className="fab fa-instagram"></i>
          </a>
          <a href="https://www.facebook.com/profile.php?id=61579164151735" target="_blank" rel="noopener noreferrer" style={{ fontSize: '1.8rem', color: '#1877F2' }} title="Facebook">
            <i className="fab fa-facebook-f"></i>
          </a>
        </div>
        <div style={{ marginTop: '2rem', fontSize: '0.8rem', color: '#999' }}>
           &copy; {new Date().getFullYear()} نقشة - Na9sha
        </div>
      </div>
    </div>
  );
}
