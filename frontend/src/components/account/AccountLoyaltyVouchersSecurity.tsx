'use client';

import { useState, useEffect } from 'react';
import { AccountUser, AccountVoucher, BACKEND_URL } from '@/types/account';

export function AccountLoyaltyTab({ user }: { user: AccountUser | null }) {
  return (
    <div>
      <h4 className="text-white text-uppercase fs-6 mb-4 pb-2 border-bottom border-secondary">
        Chương trình Khách hàng thân thiết TechStore
      </h4>
      <div className="row g-4 mb-4">
        <div className="col-md-6">
          <div
            className="p-4 rounded-3 text-white d-flex flex-column justify-content-between"
            style={{
              height: '200px',
              background:
                user?.rank === 'PLATINUM'
                  ? 'linear-gradient(135deg, #757f9a, #d7dde8)'
                  : user?.rank === 'GOLD'
                    ? 'linear-gradient(135deg, #f21b3f, #ff9900)'
                    : 'linear-gradient(135deg, #3a6073, #3a7bd5)',
              boxShadow: '0 8px 20px rgba(0,0,0,0.3)',
            }}
          >
            <div>
              <span className="fs-7 text-uppercase fw-bold opacity-75">THÀNH VIÊN TechStore</span>
              <h4 className="fw-bold mt-1 text-black shadow-text">{user?.fullName?.toUpperCase()}</h4>
            </div>
            <div className="d-flex justify-content-between align-items-end">
              <div>
                <span className="fs-9 opacity-75">DOANH SỐ MUA TÍCH LŨY</span>
                <h3 className="fw-bold m-0 text-black shadow-text">
                  {new Intl.NumberFormat('vi-VN').format((user?.loyaltyPoints || 0) * 100000)}đ
                </h3>
              </div>
              <span className="fs-5 fw-bold text-black border border-black px-3 py-1 rounded bg-white shadow-sm">
                HẠNG {user?.rank === 'PLATINUM' ? 'BẠCH KIM' : user?.rank === 'GOLD' ? 'VÀNG' : 'BẠC'}
              </span>
            </div>
          </div>
        </div>

        <div className="col-md-6">
          <div className="bg-black p-4 rounded border border-secondary h-100">
            <h6 className="text-primary mb-2">Quy định phân hạng thành viên:</h6>
            <ul className="fs-7 text-secondary ps-3 m-0">
              <li className="mb-1">
                <strong>Tích lũy doanh số:</strong> Tự động cộng dồn giá trị tất cả đơn hàng đã giao dịch thành công.
              </li>
              <li className="mb-1">
                <strong>Hạng Bạc:</strong> Tổng chi tiêu tích lũy dưới 50.000.000đ.
              </li>
              <li className="mb-1">
                <strong>Hạng Vàng:</strong> Từ 50.000.000đ đến dưới 100.000.000đ (Chiết khấu trực tiếp 2% trên mỗi đơn
                hàng).
              </li>
              <li className="mb-1">
                <strong>Hạng Bạch Kim:</strong> Từ 1000 điểm tương đương 100.000.000đ trở lên (Chiết khấu trực tiếp 5%
                trên mỗi đơn hàng).
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}

export function AccountVouchersTab({ user }: { user: AccountUser | null }) {
  const [myVouchers, setMyVouchers] = useState<AccountVoucher[]>([]);
  const [vouchersLoading, setVouchersLoading] = useState(true);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const token = localStorage.getItem('token');
      try {
        const res = await fetch(`${BACKEND_URL}/api/coupons/my-vouchers`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok && active) {
          const data = await res.json();
          setMyVouchers(data.vouchers || []);
        }
      } catch (e) {
        console.error(e);
      } finally {
        if (active) setVouchersLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div>
      <h4 className="text-white text-uppercase fs-6 mb-4 pb-2 border-bottom border-secondary d-flex align-items-center gap-2">
        🎟️ VOUCHER DÀNH RIÊNG CHO BẠN
      </h4>
      <p className="fs-7 text-secondary mb-4">
        Hạng tài khoản hiện tại: <strong className="text-warning text-uppercase">{user?.rank || 'SILVER'}</strong>. Các
        mã giảm giá đặc quyền sẽ tự động được mở khóa theo cấp bậc của bạn!
      </p>

      {vouchersLoading ? (
        <div className="text-center text-secondary py-5 fs-7">Đang tải danh sách voucher...</div>
      ) : myVouchers.length === 0 ? (
        <div className="text-center text-secondary py-5 fs-7 bg-black rounded border border-secondary">
          Hiện tại chưa có voucher nào khả dụng cho tài khoản của bạn.
        </div>
      ) : (
        <div className="row g-3">
          {myVouchers.map((v, i) => {
            const isExclusive = v.targetRank && v.targetRank !== 'ALL';
            const rankBadge =
              v.targetRank === 'GOLD'
                ? 'Đặc quyền Vàng'
                : v.targetRank === 'PLATINUM'
                  ? 'Đặc quyền Bạch Kim'
                  : 'Đặc quyền Bạc';
            return (
              <div key={v.id || i} className="col-md-6">
                <div className="p-3 bg-black rounded border border-secondary h-100 d-flex flex-column justify-content-between">
                  <div>
                    <div className="d-flex justify-content-between align-items-start mb-2">
                      <span className="fs-6 fw-bold text-white tracking-wider">{v.code}</span>
                      {isExclusive ? (
                        <span className="badge bg-warning text-dark fs-8">{rankBadge}</span>
                      ) : (
                        <span className="badge bg-secondary fs-8">Tất cả thành viên</span>
                      )}
                    </div>
                    <div className="text-primary fw-bold fs-6 mb-2">
                      {v.discountType === 'PERCENTAGE'
                        ? `Giảm ${v.discountValue}%`
                        : `Giảm ${new Intl.NumberFormat('vi-VN').format(v.discountValue)}đ`}
                    </div>
                    <div className="fs-8 text-secondary mb-3">
                      <div>
                        • Đơn tối thiểu:{' '}
                        <span className="text-white">
                          {v.minOrderAmount > 0 ? `${new Intl.NumberFormat('vi-VN').format(v.minOrderAmount)}đ` : 'Không có'}
                        </span>
                      </div>
                      <div>
                        • Hạn sử dụng:{' '}
                        <span className="text-white">{new Date(v.expiryDate).toLocaleDateString('vi-VN')}</span>
                      </div>
                    </div>
                  </div>
                  <div className="d-flex justify-content-end pt-2 border-top border-secondary">
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(v.code);
                        setCopiedCode(v.code);
                        setTimeout(() => setCopiedCode(null), 2000);
                      }}
                      className="btn btn-outline-primary btn-sm fs-8 px-3"
                    >
                      {copiedCode === v.code ? '✓ Đã sao chép' : 'Sao chép mã'}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function AccountSecurityTab() {
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [securityError, setSecurityError] = useState('');
  const [securitySuccess, setSecuritySuccess] = useState('');

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setSecurityError('');
    setSecuritySuccess('');

    const token = localStorage.getItem('token');
    try {
      const res = await fetch(`${BACKEND_URL}/api/auth/change-password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ oldPassword, newPassword }),
      });

      const data = await res.json();
      if (res.ok) {
        setSecuritySuccess('Đổi mật khẩu thành công!');
        setOldPassword('');
        setNewPassword('');
      } else {
        setSecurityError(data.message || 'Đổi mật khẩu thất bại.');
      }
    } catch {
      setSecurityError('Lỗi kết nối.');
    }
  };

  return (
    <div>
      <h4 className="text-white text-uppercase fs-6 mb-4 pb-2 border-bottom border-secondary">
        Đổi mật khẩu tài khoản
      </h4>
      {securitySuccess && <div className="alert alert-success py-2 fs-7">{securitySuccess}</div>}
      {securityError && <div className="alert alert-danger py-2 fs-7">{securityError}</div>}

      <form onSubmit={handleChangePassword} className="max-w-600">
        <div className="mb-3">
          <label className="form-label fs-7 text-secondary">Mật khẩu hiện tại</label>
          <input
            type="password"
            className="form-control bg-black border-secondary text-white fs-7"
            required
            value={oldPassword}
            onChange={(e) => setOldPassword(e.target.value)}
          />
        </div>
        <div className="mb-4">
          <label className="form-label fs-7 text-secondary">Mật khẩu mới</label>
          <input
            type="password"
            className="form-control bg-black border-secondary text-white fs-7"
            required
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
          />
        </div>
        <button type="submit" className="btn btn-primary btn-sm px-4 py-2">
          Cập nhật mật khẩu
        </button>
      </form>
    </div>
  );
}
