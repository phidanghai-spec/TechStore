'use client';

import { useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { QRCodeSVG } from 'qrcode.react';

const BACKEND_URL = process.env.NEXT_PUBLIC_API_URL || 'https://techstore-backend-l1zs.onrender.com';

function MomoMockContent() {
  const searchParams = useSearchParams();
  const orderId = searchParams.get('orderId') || '';
  const amountStr = searchParams.get('amount') || '0';
  const redirectUrl = searchParams.get('redirectUrl') || '';
  const amount = Number(amountStr);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const formattedAmount = new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
  }).format(amount);

  const handleProcessPayment = async (status: 'success' | 'fail') => {
    setLoading(true);
    setError('');

    try {
      const res = await fetch(`${BACKEND_URL}/api/payments/momo/mock-submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId,
          amount,
          redirectUrl,
          status,
        }),
      });

      const data = await res.json();

      if (res.ok && data.success && data.redirectUrl) {
        window.location.assign(data.redirectUrl);
      } else {
        setError(data.message || 'Lỗi xử lý thanh toán giả lập.');
        setLoading(false);
      }
    } catch {
      setError('Lỗi kết nối máy chủ khi gửi kết quả thanh toán.');
      setLoading(false);
    }
  };

  const qrPayload = `momo://pay?partnerCode=TECHSTORE_MOCK&orderId=${orderId}&amount=${amount}&extraData=mock`;

  return (
    <div style={{ backgroundColor: '#1a1a1a', minHeight: '100vh', color: '#fff', padding: '40px 20px', fontFamily: 'Arial, sans-serif' }}>
      <div style={{ maxWidth: '480px', margin: '0 auto', background: '#262626', borderRadius: '16px', border: '1px solid #a50064', overflow: 'hidden', boxShadow: '0 10px 30px rgba(165, 0, 100, 0.3)' }}>
        
        {/* Header */}
        <div style={{ backgroundColor: '#a50064', padding: '20px', textAlign: 'center' }}>
          <h3 style={{ margin: 0, color: '#fff', fontWeight: 'bold', fontSize: '20px' }}>
            Ví Điện Tử MoMo
          </h3>
          <span style={{ fontSize: '13px', opacity: 0.9 }}>Cổng thanh toán điện tử MoMo (Sandbox)</span>
        </div>

        {/* Demo Warning Banner */}
        <div style={{ background: 'rgba(255, 193, 7, 0.15)', borderBottom: '1px solid rgba(255, 193, 7, 0.3)', color: '#ffc107', padding: '12px 16px', fontSize: '13px', textAlign: 'center', fontWeight: 'bold' }}>
          🧪 MoMo Sandbox Simulator — Chỉ dùng cho demo / kiểm thử
        </div>

        {/* Body */}
        <div style={{ padding: '24px' }}>
          {error && (
            <div style={{ background: 'rgba(220, 53, 69, 0.2)', border: '1px solid #dc3545', color: '#ff6b6b', padding: '12px', borderRadius: '8px', marginBottom: '16px', fontSize: '14px' }}>
              {error}
            </div>
          )}

          <div style={{ textAlign: 'center', marginBottom: '20px' }}>
            <span style={{ color: '#aaa', fontSize: '13px', display: 'block', marginBottom: '4px' }}>Đơn hàng TechStore</span>
            <strong style={{ fontSize: '16px', color: '#fff' }}>#{orderId ? orderId.substring(0, 12).toUpperCase() : 'N/A'}</strong>
          </div>

          <div style={{ background: '#1a1a1a', borderRadius: '12px', padding: '16px', textAlign: 'center', marginBottom: '24px', border: '1px solid #333' }}>
            <span style={{ color: '#aaa', fontSize: '13px', display: 'block', marginBottom: '4px' }}>Số tiền cần thanh toán</span>
            <span style={{ fontSize: '26px', fontWeight: 'bold', color: '#d82d8b' }}>{formattedAmount}</span>
          </div>

          {/* QR Code Container */}
          <div style={{ textAlign: 'center', marginBottom: '24px', background: '#fff', padding: '20px', borderRadius: '12px', display: 'inline-block', margin: '0 auto 24px auto', width: '100%', boxSizing: 'border-box' }}>
            <QRCodeSVG value={qrPayload} size={180} fgColor="#a50064" style={{ margin: '0 auto' }} />
            <p style={{ margin: '12px 0 0 0', color: '#333', fontSize: '12px', fontWeight: '500' }}>
              Quét mã QR bằng ứng dụng MoMo giả lập
            </p>
          </div>

          {/* Action Buttons */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <button
              onClick={() => handleProcessPayment('success')}
              disabled={loading}
              style={{
                backgroundColor: '#a50064',
                color: '#fff',
                border: 'none',
                padding: '14px',
                borderRadius: '8px',
                fontSize: '15px',
                fontWeight: 'bold',
                cursor: loading ? 'not-allowed' : 'pointer',
                opacity: loading ? 0.7 : 1,
              }}
            >
              {loading ? '⏳ Đang xử lý...' : '✅ Xác nhận thanh toán thành công'}
            </button>

            <button
              onClick={() => handleProcessPayment('fail')}
              disabled={loading}
              style={{
                backgroundColor: 'transparent',
                color: '#dc3545',
                border: '1px solid #dc3545',
                padding: '12px',
                borderRadius: '8px',
                fontSize: '14px',
                fontWeight: 'bold',
                cursor: loading ? 'not-allowed' : 'pointer',
                opacity: loading ? 0.7 : 1,
              }}
            >
              ❌ Thanh toán thất bại / Hủy giao dịch
            </button>
          </div>
        </div>

        <div style={{ padding: '12px', background: '#1a1a1a', textAlign: 'center', borderTop: '1px solid #333', fontSize: '12px', color: '#777' }}>
          TechStore E-Commerce Platform © 2026
        </div>
      </div>
    </div>
  );
}

export default function MomoMockPage() {
  return (
    <Suspense fallback={<div style={{ color: '#fff', background: '#1a1a1a', minHeight: '100vh', padding: '50px', textAlign: 'center' }}>Đang tải cổng thanh toán MoMo giả lập...</div>}>
      <MomoMockContent />
    </Suspense>
  );
}