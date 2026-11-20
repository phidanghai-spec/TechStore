'use client';

import { useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';

const BACKEND_URL = process.env.NEXT_PUBLIC_API_URL || 'https://techstore-backend-l1zs.onrender.com';

function VnpayMockContent() {
  const searchParams = useSearchParams();
  const orderId = searchParams.get('orderId') || '';
  const amountStr = searchParams.get('amount') || '0';
  const redirectUrl = searchParams.get('redirectUrl') || '';
  const amount = Number(amountStr);

  const [paymentType, setPaymentType] = useState<'qr' | 'atm'>('qr');
  const [cardNumber, setCardNumber] = useState('9704198526191432198');
  const [cardHolder, setCardHolder] = useState('NGUYEN VAN A');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const cleanOrderCode = orderId ? orderId.substring(0, 8).toUpperCase() : 'TEST';
  const vietQrUrl = `https://img.vietqr.io/image/MB-0901234567-compact2.png?amount=${amount}&addInfo=DH${cleanOrderCode}&accountName=TECHSTORE%20VN`;

  const formattedAmount = new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
  }).format(amount);

  const handleProcessPayment = async (status: 'success' | 'fail') => {
    setLoading(true);
    setError('');

    try {
      const res = await fetch(`${BACKEND_URL}/api/payments/vnpay/mock-submit`, {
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

  return (
    <div style={{ backgroundColor: '#0f172a', minHeight: '100vh', color: '#fff', padding: '40px 20px', fontFamily: 'Arial, sans-serif' }}>
      <div style={{ maxWidth: '520px', margin: '0 auto', background: '#1e293b', borderRadius: '16px', border: '1px solid #005baa', overflow: 'hidden', boxShadow: '0 10px 30px rgba(0, 91, 170, 0.3)' }}>
        
        {/* Header */}
        <div style={{ backgroundColor: '#005baa', padding: '20px', textAlign: 'center' }}>
          <h3 style={{ margin: 0, color: '#fff', fontWeight: 'bold', fontSize: '20px' }}>
            VNPAY & VietQR Gateway
          </h3>
          <span style={{ fontSize: '13px', opacity: 0.9 }}>Cổng thanh toán QR Ngân Hàng (Napas 247) / Thẻ ATM</span>
        </div>

        {/* Demo Warning Banner */}
        <div style={{ background: 'rgba(255, 193, 7, 0.15)', borderBottom: '1px solid rgba(255, 193, 7, 0.3)', color: '#ffc107', padding: '12px 16px', fontSize: '13px', textAlign: 'center', fontWeight: 'bold' }}>
          🧪 VNPay & VietQR Sandbox — Hỗ trợ quét mã QR ngân hàng thật
        </div>

        {/* Body */}
        <div style={{ padding: '24px' }}>
          {error && (
            <div style={{ background: 'rgba(220, 53, 69, 0.2)', border: '1px solid #dc3545', color: '#ff6b6b', padding: '12px', borderRadius: '8px', marginBottom: '16px', fontSize: '14px' }}>
              {error}
            </div>
          )}

          <div style={{ textAlign: 'center', marginBottom: '16px' }}>
            <span style={{ color: '#94a3b8', fontSize: '13px', display: 'block', marginBottom: '4px' }}>Mã đơn hàng</span>
            <strong style={{ fontSize: '16px', color: '#fff' }}>#{orderId ? orderId.substring(0, 12).toUpperCase() : 'N/A'}</strong>
          </div>

          <div style={{ background: '#0f172a', borderRadius: '12px', padding: '16px', textAlign: 'center', marginBottom: '20px', border: '1px solid #334155' }}>
            <span style={{ color: '#94a3b8', fontSize: '13px', display: 'block', marginBottom: '4px' }}>Số tiền thanh toán</span>
            <span style={{ fontSize: '26px', fontWeight: 'bold', color: '#38bdf8' }}>{formattedAmount}</span>
          </div>

          {/* Mode Switcher Tabs */}
          <div style={{ display: 'flex', gap: '8px', marginBottom: '20px', background: '#0f172a', padding: '4px', borderRadius: '8px', border: '1px solid #334155' }}>
            <button
              type="button"
              onClick={() => setPaymentType('qr')}
              style={{
                flex: 1,
                padding: '8px 12px',
                borderRadius: '6px',
                border: 'none',
                background: paymentType === 'qr' ? '#005baa' : 'transparent',
                color: '#fff',
                fontSize: '13px',
                fontWeight: paymentType === 'qr' ? 'bold' : 'normal',
                cursor: 'pointer'
              }}
            >
              📱 Quét mã VietQR
            </button>
            <button
              type="button"
              onClick={() => setPaymentType('atm')}
              style={{
                flex: 1,
                padding: '8px 12px',
                borderRadius: '6px',
                border: 'none',
                background: paymentType === 'atm' ? '#005baa' : 'transparent',
                color: '#fff',
                fontSize: '13px',
                fontWeight: paymentType === 'atm' ? 'bold' : 'normal',
                cursor: 'pointer'
              }}
            >
              💳 Thẻ ATM Thử nghiệm
            </button>
          </div>

          {/* VietQR View */}
          {paymentType === 'qr' && (
            <div style={{ background: '#0f172a', padding: '20px', borderRadius: '12px', marginBottom: '24px', border: '1px solid #334155', textAlign: 'center' }}>
              <span style={{ display: 'block', fontSize: '13px', color: '#38bdf8', fontWeight: 'bold', marginBottom: '10px' }}>
                MÃ QR CHUYỂN KHOẢN NGÂN HÀNG CHUẨN NAPAS 247
              </span>
              <div style={{ background: '#fff', padding: '12px', borderRadius: '12px', display: 'inline-block', marginBottom: '12px' }}>
                <img 
                  src={vietQrUrl} 
                  alt="VietQR Code" 
                  style={{ width: '220px', height: 'auto', display: 'block' }} 
                />
              </div>
              <div style={{ fontSize: '12px', color: '#94a3b8', lineHeight: '1.6', textAlign: 'left', background: '#1e293b', padding: '12px', borderRadius: '8px' }}>
                <div>🏦 <strong>Ngân hàng:</strong> MBBank (Quân Đội)</div>
                <div>👤 <strong>Chủ tài khoản:</strong> TECHSTORE VN</div>
                <div>🔢 <strong>Số tài khoản:</strong> 0901234567</div>
                <div>📝 <strong>Nội dung:</strong> <code>DH{cleanOrderCode}</code></div>
              </div>
            </div>
          )}

          {/* Card Mock Input Fields */}
          {paymentType === 'atm' && (
            <div style={{ background: '#0f172a', padding: '20px', borderRadius: '12px', marginBottom: '24px', border: '1px solid #334155' }}>
              <h5 style={{ margin: '0 0 16px 0', fontSize: '14px', color: '#e2e8f0', textTransform: 'uppercase' }}>Thông tin thẻ ATM thử nghiệm</h5>
              
              <div style={{ marginBottom: '14px' }}>
                <label style={{ display: 'block', fontSize: '12px', color: '#94a3b8', marginBottom: '6px' }}>Số thẻ thử nghiệm (VNPAY Test Card)</label>
                <input
                  type="text"
                  value={cardNumber}
                  onChange={(e) => setCardNumber(e.target.value)}
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '6px', background: '#1e293b', border: '1px solid #475569', color: '#fff', fontSize: '14px', boxSizing: 'border-box' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', color: '#94a3b8', marginBottom: '6px' }}>Tên chủ thẻ (Viết hoa không dấu)</label>
                <input
                  type="text"
                  value={cardHolder}
                  onChange={(e) => setCardHolder(e.target.value)}
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '6px', background: '#1e293b', border: '1px solid #475569', color: '#fff', fontSize: '14px', boxSizing: 'border-box' }}
                />
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <button
              onClick={() => handleProcessPayment('success')}
              disabled={loading}
              style={{
                backgroundColor: '#005baa',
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
              {loading ? '⏳ Đang xử lý...' : '✅ Xác nhận thanh toán (Mã thành công 00)'}
            </button>

            <button
              onClick={() => handleProcessPayment('fail')}
              disabled={loading}
              style={{
                backgroundColor: 'transparent',
                color: '#ef4444',
                border: '1px solid #ef4444',
                padding: '12px',
                borderRadius: '8px',
                fontSize: '14px',
                fontWeight: 'bold',
                cursor: loading ? 'not-allowed' : 'pointer',
                opacity: loading ? 0.7 : 1,
              }}
            >
              ❌ Hủy giao dịch (Mã lỗi 24)
            </button>
          </div>
        </div>

        <div style={{ padding: '12px', background: '#0f172a', textAlign: 'center', borderTop: '1px solid #334155', fontSize: '12px', color: '#64748b' }}>
          TechStore E-Commerce Platform © 2026
        </div>
      </div>
    </div>
  );
}

export default function VnpayMockPage() {
  return (
    <Suspense fallback={<div style={{ color: '#fff', background: '#0f172a', minHeight: '100vh', padding: '50px', textAlign: 'center' }}>Đang tải cổng thanh toán VNPAY giả lập...</div>}>
      <VnpayMockContent />
    </Suspense>
  );
}