'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Header from '../../components/Header';
import Footer from '../../components/Footer';
import dynamic from 'next/dynamic';
const ChatWidget = dynamic(() => import('../../components/ChatWidget'), { ssr: false });

const BACKEND_URL = process.env.NEXT_PUBLIC_API_URL || 'https://techstore-backend-l1zs.onrender.com';

export default function CheckoutClient() {
  const router = useRouter();
  const [cartItems, setCartItems] = useState<any[]>([]);
  const [totalAmount, setTotalAmount] = useState(0);

  // Thông tin Form khách hàng
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'COD' | 'MOMO' | 'PAYPAL' | 'VNPAY'>('COD');

  // Trạng thái Mã giảm giá (Coupon)
  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<any>(null);
  const [discountAmount, setDiscountAmount] = useState(0);
  const [couponError, setCouponError] = useState('');
  const [couponSuccess, setCouponSuccess] = useState('');

  // Trạng thái gửi đơn hàng & lỗi
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [orderError, setOrderError] = useState('');
  const [momoError, setMomoError] = useState(''); // Lỗi MoMo riêng biệt — hiển thị inline thay vì alert()

  // Modal gợi ý đăng nhập dành cho khách vãng lai
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showGuestConfirmModal, setShowGuestConfirmModal] = useState(false);

  // Giảm giá theo Cấp độ thành viên (Member Rank)
  const [userRank, setUserRank] = useState<'SILVER' | 'GOLD' | 'PLATINUM' | null>(null);
  const [rankDiscount, setRankDiscount] = useState(0);

  useEffect(() => {
    // 1. Tải thông tin giỏ hàng từ localStorage
    const storedCart = localStorage.getItem('cart');
    if (storedCart) {
      try {
        const parsed = JSON.parse(storedCart);
        if (parsed.length === 0) {
          router.push('/cart');
          return;
        }
        setCartItems(parsed);
        const total = parsed.reduce((acc: number, item: any) => acc + item.price * item.quantity, 0);
        setTotalAmount(total);
      } catch (e) {
        router.push('/cart');
      }
    } else {
      router.push('/cart');
    }

    // 2. Load User Profile if logged in
    // Ưu tiên: (1) user thông thường, (2) admin_user, (3) hiện modal khách
    const storedUser = localStorage.getItem('user');
    const storedAdminUser = localStorage.getItem('admin_user');

    if (storedUser) {
      try {
        const user = JSON.parse(storedUser);
        setCustomerName(user.fullName || '');
        setCustomerPhone(user.phone || '');
        setCustomerEmail(user.email || '');
        setCustomerAddress(user.address || '');
        setUserRank(user.rank || null);
      } catch (e) {
        // ignore
      }
    } else if (storedAdminUser) {
      // Admin dùng admin_token để test mua hàng
      try {
        const adminUser = JSON.parse(storedAdminUser);
        setCustomerName(adminUser.fullName || 'Admin');
        setCustomerPhone(adminUser.phone || '');
        setCustomerEmail(adminUser.email || '');
        setCustomerAddress(adminUser.address || '');
        setUserRank(adminUser.rank || null);
      } catch (e) {
        // ignore
      }
    } else {
      // Khách vãng lai — hiển thị modal nhắc đăng nhập (không chặn cứng)
      setShowAuthModal(true);
    }
  }, []);

  useEffect(() => {
    if (userRank === 'GOLD') {
      setRankDiscount(totalAmount * 0.02);
    } else if (userRank === 'PLATINUM') {
      setRankDiscount(totalAmount * 0.05);
    } else {
      setRankDiscount(0);
    }
  }, [totalAmount, userRank]);

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    setCouponError('');
    setCouponSuccess('');
    setDiscountAmount(0);
    setAppliedCoupon(null);

    if (!couponCode.trim()) return;

    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${BACKEND_URL}/api/coupons/validate/${couponCode.toUpperCase()}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      const data = await res.json();

      if (res.ok) {
        setAppliedCoupon(data.coupon);
        setCouponSuccess(`Áp dụng mã thành công!`);
        
        // Calculate discount
        if (data.coupon.discountType === 'PERCENTAGE') {
          const discount = (totalAmount * data.coupon.discountValue) / 100;
          setDiscountAmount(discount);
        } else {
          setDiscountAmount(data.coupon.discountValue);
        }
      } else {
        setCouponError(data.message || 'Mã giảm giá không hợp lệ.');
      }
    } catch (err) {
      setCouponError('Không thể kết nối đến hệ thống kiểm tra mã giảm giá.');
    }
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = localStorage.getItem('token') || localStorage.getItem('admin_token');
    if (!token && !showGuestConfirmModal) {
      setShowGuestConfirmModal(true);
      return;
    }
    setShowGuestConfirmModal(false);
    await submitOrder();
  };

  const submitOrder = async () => {
    setOrderError('');
    setIsSubmitting(true);

    // Ưu tiên user token, fallback admin_token
    const token = localStorage.getItem('token') || localStorage.getItem('admin_token');
    const headers: Record<string, string> = {
      'Content-Type': 'application/json'
    };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const orderData = {
      customerName,
      customerPhone,
      customerEmail,
      customerAddress,
      paymentMethod,
      items: cartItems.map(item => ({
        productId: item.productId || item.id,
        quantity: item.quantity
      })),
      couponCode: appliedCoupon ? appliedCoupon.code : undefined
    };

    try {
      const res = await fetch(`${BACKEND_URL}/api/orders`, {
        method: 'POST',
        headers,
        body: JSON.stringify(orderData)
      });

      const data = await res.json();
      if (res.ok) {
        // Clear Cart
        localStorage.removeItem('cart');
        window.dispatchEvent(new Event('cart-updated'));

        if (paymentMethod === 'MOMO') {
          // Gọi MoMo API để tạo link thanh toán thực
          try {
            const momoRes = await fetch(`${BACKEND_URL}/api/payments/momo/create`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                orderId: data.orderId,
                amount: Math.round(finalPayable),
                orderInfo: `TechStore - Thanh toán đơn hàng #${data.orderId.substring(0, 8).toUpperCase()}`
              })
            });
            const momoData = await momoRes.json();

            if (momoData.success && momoData.payUrl) {
              localStorage.setItem('pendingOrderId', data.orderId);
              // Redirect đến trang thanh toán MoMo thực
              window.location.href = momoData.payUrl;
              return;
            } else {
              // Hiển thị lỗi MoMo inline thay vì alert()
              const errorDetail = momoData.message || 'Lỗi không xác định từ cổng MoMo';
              setMomoError(
                `Đặt hàng thành công! Mã đơn: #${data.orderId.substring(0, 8).toUpperCase()} — ` +
                `Không thể kết nối cổng MoMo: ${errorDetail}. Đơn hàng vẫn được ghi nhận, ` +
                `bạn có thể thanh toán COD khi nhận hàng hoặc liên hệ 1900 360 360.`
              );
              setIsSubmitting(false);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }
          } catch {
            setMomoError(
              `Đặt hàng thành công! Mã đơn: #${data.orderId.substring(0, 8).toUpperCase()} — ` +
              `Không thể kết nối cổng MoMo (lỗi mạng). Đơn hàng vẫn được ghi nhận, ` +
              `bạn có thể thanh toán COD khi nhận hàng.`
            );
            setIsSubmitting(false);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }
        } else if (paymentMethod === 'VNPAY') {
          // Gọi VNPAY API để tạo link thanh toán
          try {
            const vnpayRes = await fetch(`${BACKEND_URL}/api/payments/vnpay/create`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                orderId: data.orderId,
                amount: Math.round(finalPayable),
                orderInfo: `TechStore - Thanh toan don hang #${data.orderId.substring(0, 8).toUpperCase()}`
              })
            });
            const vnpayData = await vnpayRes.json();

            if (vnpayData.success && vnpayData.payUrl) {
              localStorage.setItem('pendingOrderId', data.orderId);
              window.location.href = vnpayData.payUrl;
              return;
            } else {
              alert(`Đặt hàng thành công! Mã đơn: #${data.orderId.substring(0, 8).toUpperCase()}\n\nKhông thể kết nối cổng VNPAY (${vnpayData.message || 'lỗi không xác định'}). Vui lòng thanh toán COD khi nhận hàng.`);
              router.push('/');
            }
          } catch {
            alert(`Đặt hàng thành công! Mã đơn: #${data.orderId.substring(0, 8).toUpperCase()}\n\nKhông thể mở cổng VNPAY. Vui lòng thanh toán khi nhận hàng.`);
            router.push('/');
          }
        } else if (paymentMethod === 'PAYPAL') {
          localStorage.setItem('pendingOrderId', data.orderId);
          alert(`Đặt hàng thành công! Mã đơn: #${data.orderId.substring(0, 8).toUpperCase()}\n\nĐang chuyển đến cổng thanh toán PayPal Sandbox...`);
          window.open(`https://www.sandbox.paypal.com/checkoutnow`, '_blank');
          router.push('/');
        } else {
          // COD
          alert(`Đặt hàng thành công! Mã đơn: #${data.orderId.substring(0, 8).toUpperCase()}\n\nEmail xác nhận đã được gửi đến ${customerEmail}.\nNhân viên sẽ liên hệ xác nhận trong thời gian sớm nhất.`);
          router.push('/');
        }
      } else {
        setOrderError(data.message || 'Không thể tạo đơn hàng. Vui lòng kiểm tra lại.');
      }
    } catch (err) {
      setOrderError('Lỗi kết nối máy chủ khi gửi đơn hàng. Vui lòng thử lại.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const finalPayable = Math.max(0, totalAmount - discountAmount - rankDiscount);

  return (
    <>
      <Header />
      <div className="bg-black text-white py-5 min-vh-75">
        <div className="container-fluid px-md-5">
          <h2 className="text-uppercase mb-5 pb-2 border-bottom border-secondary">Thanh toán đơn hàng</h2>

          {orderError && <div className="alert alert-danger mb-4">{orderError}</div>}

          {momoError && (
            <div className="alert mb-4" style={{
              background: 'rgba(255,193,7,0.15)',
              border: '1px solid rgba(255,193,7,0.5)',
              borderRadius: '8px',
              color: '#fff',
              padding: '16px 20px',
            }}>
              <div className="d-flex align-items-start gap-3">
                <span style={{ fontSize: '24px', flexShrink: 0 }}>⚠️</span>
                <div>
                  <strong style={{ color: '#ffc107', display: 'block', marginBottom: '6px' }}>
                    Đặt hàng thành công — Lỗi cổng MoMo
                  </strong>
                  <span style={{ fontSize: '14px', opacity: 0.9 }}>{momoError}</span>
                </div>
              </div>
            </div>
          )}

          <div className="row g-5">
            
            {/* Delivery Info Form */}
            <div className="col-lg-7">
              <div className="bg-dark p-4 rounded border border-secondary">
                <h5 className="text-white text-uppercase fs-6 mb-4 pb-2 border-bottom border-secondary">Thông tin giao nhận hàng</h5>
                
                <form id="checkoutForm" onSubmit={handlePlaceOrder}>
                  <div className="row">
                    <div className="col-md-12 mb-3">
                      <label className="form-label fs-7 text-secondary">Họ và tên người nhận</label>
                      <input 
                        type="text" 
                        className="form-control bg-black border-secondary text-white fs-7" 
                        required 
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="Nguyễn Văn A"
                      />
                    </div>
                    <div className="col-md-6 mb-3">
                      <label className="form-label fs-7 text-secondary">Số điện thoại</label>
                      <input 
                        type="tel" 
                        className="form-control bg-black border-secondary text-white fs-7" 
                        required 
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        placeholder="0901234567"
                      />
                    </div>
                    <div className="col-md-6 mb-3">
                      <label className="form-label fs-7 text-secondary">Email nhận thông báo</label>
                      <input 
                        type="email" 
                        className="form-control bg-black border-secondary text-white fs-7" 
                        required 
                        value={customerEmail}
                        onChange={(e) => setCustomerEmail(e.target.value)}
                        placeholder="example@gmail.com"
                      />
                    </div>
                    <div className="col-md-12 mb-4">
                      <label className="form-label fs-7 text-secondary">Địa chỉ giao hàng chi tiết</label>
                      <textarea 
                        className="form-control bg-black border-secondary text-white fs-7" 
                        rows={3}
                        required 
                        value={customerAddress}
                        onChange={(e) => setCustomerAddress(e.target.value)}
                        placeholder="Số nhà, tên đường, phường/xã, quận/huyện, tỉnh/thành phố"
                      ></textarea>
                    </div>
                  </div>

                  {/* Payment Method Option */}
                  <h5 className="text-white text-uppercase fs-6 mb-3 pb-2 border-bottom border-secondary">Phương thức thanh toán</h5>
                  <div className="d-flex flex-column gap-3 mb-3">
                    <label className="d-flex align-items-center gap-2 p-3 bg-black border border-secondary rounded cursor-pointer">
                      <input 
                        type="radio" 
                        name="payment" 
                        checked={paymentMethod === 'COD'}
                        onChange={() => setPaymentMethod('COD')}
                      />
                      <div>
                        <span className="fw-bold fs-7 d-block">COD - Thanh toán khi nhận hàng</span>
                        <small className="text-secondary fs-8">Giao hàng tận nơi, kiểm tra hàng rồi thanh toán tiền mặt.</small>
                      </div>
                    </label>

                    <label className="d-flex align-items-center gap-2 p-3 bg-black border border-secondary rounded cursor-pointer">
                      <input 
                        type="radio" 
                        name="payment"
                        checked={paymentMethod === 'MOMO'}
                        onChange={() => setPaymentMethod('MOMO')}
                      />
                      <div>
                        <span className="fw-bold fs-7 d-block">Ví điện tử MoMo (Online)</span>
                        <small className="text-secondary fs-8">Thanh toán nhanh chóng qua ví điện tử MoMo của bạn.</small>
                      </div>
                    </label>

                    <label className="d-flex align-items-center gap-2 p-3 bg-black border border-secondary rounded cursor-pointer">
                      <input 
                        type="radio" 
                        name="payment"
                        checked={paymentMethod === 'VNPAY'}
                        onChange={() => setPaymentMethod('VNPAY')}
                      />
                      <div>
                        <span className="fw-bold fs-7 d-block text-primary">Cổng VNPAY (ATM / Visa / QR Ngân hàng)</span>
                        <small className="text-secondary fs-8">Thanh toán qua quét mã QR hoặc thẻ ngân hàng nội địa / quốc tế VNPAY.</small>
                      </div>
                    </label>

                    <label className="d-flex align-items-center gap-2 p-3 bg-black border border-secondary rounded cursor-pointer">
                      <input 
                        type="radio" 
                        name="payment"
                        checked={paymentMethod === 'PAYPAL'}
                        onChange={() => setPaymentMethod('PAYPAL')}
                      />
                      <div>
                        <span className="fw-bold fs-7 d-block">Thẻ quốc tế PayPal (Online)</span>
                        <small className="text-secondary fs-8">Thanh toán an toàn qua cổng PayPal quốc tế.</small>
                      </div>
                    </label>
                  </div>
                </form>

              </div>
            </div>

            {/* Checkout Invoice summary */}
            <div className="col-lg-5">
              
              {/* Promo Coupon Form */}
              <div className="bg-dark p-4 rounded border border-secondary mb-4">
                <h5 className="text-white text-uppercase fs-6 mb-3 pb-2 border-bottom border-secondary">Áp dụng mã giảm giá</h5>
                {couponError && <div className="alert alert-danger py-2 fs-7">{couponError}</div>}
                {couponSuccess && <div className="alert alert-success py-2 fs-7">{couponSuccess}</div>}
                
                <form onSubmit={handleApplyCoupon} className="d-flex gap-2">
                  <input 
                    type="text" 
                    placeholder="MÃ GIẢM GIÁ" 
                    className="form-control bg-black border-secondary text-white fs-7 uppercase"
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value)}
                  />
                  <button type="submit" className="btn btn-primary btn-sm px-4">Áp dụng</button>
                </form>
              </div>

              {/* Order Invoice info */}
              <div className="bg-dark p-4 rounded border border-secondary">
                <h5 className="text-white text-uppercase fs-6 mb-4 pb-2 border-bottom border-secondary">Hóa đơn thanh toán</h5>
                
                {/* List Items */}
                <div className="mb-4 d-flex flex-column gap-3 max-h-300 overflow-y-auto">
                  {cartItems.map((item, i) => (
                    <div key={i} className="d-flex justify-content-between align-items-center fs-7">
                      <div className="d-flex align-items-center gap-2">
                        <span className="badge bg-secondary">{item.quantity}</span>
                        <span className="text-white text-truncate" style={{ maxWidth: '200px' }}>{item.name}</span>
                      </div>
                      <span className="text-secondary">
                        {new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(item.price * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>

                <hr className="border-secondary mb-4" />

                <div className="d-flex justify-content-between mb-2 text-secondary fs-7">
                  <span>Tổng tiền sản phẩm:</span>
                  <span className="text-white">
                    {new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(totalAmount)}
                  </span>
                </div>

                {discountAmount > 0 && (
                  <div className="d-flex justify-content-between mb-2 text-secondary fs-7">
                    <span>Mã giảm giá (Coupon):</span>
                    <span className="text-danger fw-bold">
                      -{new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(discountAmount)}
                    </span>
                  </div>
                )}

                {rankDiscount > 0 && (
                  <div className="d-flex justify-content-between mb-2 text-secondary fs-7">
                    <span>Ưu đãi thành viên ({userRank === 'PLATINUM' ? 'Bạch Kim -5%' : 'Vàng -2%'}):</span>
                    <span className="text-danger fw-bold">
                      -{new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(rankDiscount)}
                    </span>
                  </div>
                )}

                <div className="d-flex justify-content-between mb-4 fs-7 text-secondary">
                  <span>Phí vận chuyển:</span>
                  <span className="text-success fw-bold">Miễn phí</span>
                </div>

                <hr className="border-secondary mb-4" />

                <div className="d-flex justify-content-between mb-4 align-items-baseline">
                  <span className="fs-6 fw-bold">Tổng thanh toán:</span>
                  <span className="fs-4 fw-bold text-primary">
                    {new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(finalPayable)}
                  </span>
                </div>

                <button 
                  type="submit" 
                  form="checkoutForm" 
                  className="w-100 btn btn-primary py-3 rounded-pill text-uppercase fw-bold fs-7"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? 'Đang xử lý đặt hàng...' : 'Đặt hàng ngay'}
                </button>

              </div>
            </div>

          </div>
        </div>
      </div>
      <ChatWidget />

      {/* Modal nhắc đăng nhập cho khách vãng lai */}
      {showAuthModal && (
        <div className="modal d-block" style={{ background: 'rgba(0,0,0,0.75)', zIndex: 9999 }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content bg-dark border border-secondary text-white text-center p-2">
              <div className="modal-header border-0 justify-content-end">
                <button onClick={() => setShowAuthModal(false)} className="btn-close btn-close-white" />
              </div>
              <div className="modal-body py-2">
                <div style={{ fontSize: '3rem' }}>🛒</div>
                <h5 className="fw-bold mt-2 mb-1">Đăng nhập để mua hàng dễ dàng hơn!</h5>
                <p className="text-secondary fs-7 mb-4">
                  Đăng nhập để nhận <strong className="text-warning">ưu đãi thành viên</strong>, tích điểm thưởng
                  và theo dõi đơn hàng nhanh chóng.
                </p>
                <div className="d-flex gap-2 justify-content-center">
                  <a href="/account" className="btn btn-primary px-4 fw-bold">Đăng nhập</a>
                  <a href="/account" className="btn btn-outline-light px-4">Đăng ký</a>
                </div>
              </div>
              <div className="modal-footer border-0 justify-content-center">
                <button onClick={() => setShowAuthModal(false)} className="btn btn-link text-secondary fs-8 text-decoration-none">
                  Tiếp tục mua hàng với tư cách khách
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showGuestConfirmModal && (
        <div className="modal d-block" style={{ background: 'rgba(0,0,0,0.8)', zIndex: 9999 }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content bg-dark border border-warning text-white p-2">
              <div className="modal-header border-0">
                <h5 className="fw-bold mb-0">⚠️ Xác nhận thông tin đơn hàng</h5>
                <button onClick={() => setShowGuestConfirmModal(false)} className="btn-close btn-close-white" />
              </div>
              <div className="modal-body py-2">
                <p className="text-secondary fs-8 mb-3">
                  Bạn đang đặt hàng với tư cách <strong className="text-warning">khách vãng lai</strong> (chưa đăng nhập).
                  Vui lòng kiểm tra kỹ thông tin bên dưới trước khi xác nhận.
                </p>
                <table className="table table-dark table-sm border-secondary fs-7">
                  <tbody>
                    <tr><td className="text-secondary" style={{ width: '35%' }}>Họ tên</td><td className="fw-bold">{customerName || <span className="text-danger">(chưa nhập)</span>}</td></tr>
                    <tr><td className="text-secondary">Số điện thoại</td><td className="fw-bold">{customerPhone || <span className="text-danger">(chưa nhập)</span>}</td></tr>
                    <tr><td className="text-secondary">Email</td><td className="fw-bold">{customerEmail || <span className="text-danger">(chưa nhập)</span>}</td></tr>
                    <tr><td className="text-secondary">Địa chỉ giao hàng</td><td className="fw-bold">{customerAddress || <span className="text-danger">(chưa nhập)</span>}</td></tr>
                    <tr><td className="text-secondary">Phương thức thanh toán</td><td className="fw-bold">{paymentMethod}</td></tr>
                    <tr><td className="text-secondary">Số sản phẩm</td><td className="fw-bold">{cartItems.reduce((a, i) => a + i.quantity, 0)} sản phẩm</td></tr>
                    <tr><td className="text-secondary">Tổng thanh toán</td><td className="fw-bold text-primary fs-6">{new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(totalAmount - discountAmount - rankDiscount)}</td></tr>
                  </tbody>
                </table>
              </div>
              <div className="modal-footer border-0 justify-content-between">
                <button onClick={() => setShowGuestConfirmModal(false)} className="btn btn-outline-light btn-sm">← Quay lại chỉnh sửa</button>
                <button onClick={() => submitOrder()} disabled={isSubmitting} className="btn btn-warning fw-bold btn-sm px-4">
                  {isSubmitting ? 'Đang gửi đơn...' : 'Xác nhận & Đặt hàng'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <Footer />
    </>
  );
}
