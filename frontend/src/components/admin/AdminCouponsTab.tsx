'use client';

import { useState, useEffect, useCallback } from 'react';
import { AdminCoupon } from '@/types/admin';
import { BACKEND_URL, getAdminHeaders } from './adminUtils';

export default function AdminCouponsTab() {
  const [coupons, setCoupons] = useState<AdminCoupon[]>([]);
  const [cpCode, setCpCode] = useState('');
  const [cpType, setCpType] = useState<'PERCENTAGE' | 'FIXED'>('PERCENTAGE');
  const [cpValue, setCpValue] = useState('');
  const [cpMinOrderAmount, setCpMinOrderAmount] = useState('');
  const [cpMaxUsage, setCpMaxUsage] = useState('');
  const [cpExpiry, setCpExpiry] = useState('');
  const [cpIsActive, setCpIsActive] = useState(true);
  const [cpTargetRank, setCpTargetRank] = useState('ALL');
  const [editingCouponId, setEditingCouponId] = useState<string | null>(null);

  const fetchAdminCoupons = useCallback(async () => {
    try {
      const res = await fetch(`${BACKEND_URL}/api/admin/coupons`, { headers: getAdminHeaders() });
      if (res.ok) setCoupons(await res.json());
    } catch (e) {
      console.error(e);
    }
  }, []);

  useEffect(() => {
    const load = async () => {
      await fetchAdminCoupons();
    };
    load();
  }, [fetchAdminCoupons]);

  const clearCouponForm = () => {
    setEditingCouponId(null);
    setCpCode('');
    setCpType('PERCENTAGE');
    setCpValue('');
    setCpMinOrderAmount('');
    setCpTargetRank('ALL');
    setCpMaxUsage('');
    setCpExpiry('');
    setCpIsActive(true);
  };

  const handleCouponSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const url = editingCouponId
      ? `${BACKEND_URL}/api/admin/coupons/${editingCouponId}`
      : `${BACKEND_URL}/api/admin/coupons`;
    const method = editingCouponId ? 'PUT' : 'POST';

    try {
      const res = await fetch(url, {
        method,
        headers: getAdminHeaders(),
        body: JSON.stringify({
          code: cpCode,
          discountType: cpType,
          discountValue: cpValue,
          minOrderAmount: cpMinOrderAmount || 0,
          targetRank: cpTargetRank || 'ALL',
          maxUsage: cpMaxUsage,
          expiryDate: cpExpiry,
          isActive: cpIsActive,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        alert(editingCouponId ? 'Cập nhật mã giảm giá thành công!' : 'Tạo mã giảm giá thành công!');
        clearCouponForm();
        fetchAdminCoupons();
      } else {
        alert(data.message || 'Lỗi xử lý mã giảm giá.');
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleEditCoupon = (c: AdminCoupon) => {
    setEditingCouponId(c.id);
    setCpCode(c.code);
    setCpType(c.discountType);
    setCpValue(c.discountValue.toString());
    setCpMinOrderAmount(c.minOrderAmount ? c.minOrderAmount.toString() : '0');
    setCpTargetRank(c.targetRank || 'ALL');
    setCpMaxUsage(c.maxUsage.toString());
    setCpExpiry(c.expiryDate ? new Date(c.expiryDate).toISOString().substring(0, 10) : '');
    setCpIsActive(c.isActive !== undefined ? c.isActive : true);
  };

  const handleToggleCoupon = async (id: string) => {
    try {
      const res = await fetch(`${BACKEND_URL}/api/admin/coupons/${id}/toggle`, {
        method: 'PUT',
        headers: getAdminHeaders(),
      });
      const data = await res.json();
      if (res.ok) {
        fetchAdminCoupons();
      } else {
        alert(data.message || 'Lỗi đổi trạng thái.');
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteCoupon = async (id: string) => {
    if (!confirm('Xóa mã giảm giá này?')) return;
    try {
      const res = await fetch(`${BACKEND_URL}/api/admin/coupons/${id}`, {
        method: 'DELETE',
        headers: getAdminHeaders(),
      });
      if (res.ok) fetchAdminCoupons();
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div>
      <h4 className="text-white text-uppercase fs-6 mb-4 pb-2 border-bottom border-secondary">
        Mã khuyến mãi (Vouchers)
      </h4>

      <form onSubmit={handleCouponSubmit} className="mb-4 bg-black p-3 rounded border border-secondary">
        <div className="d-flex justify-content-between align-items-center mb-3">
          <h6 className="text-white fs-7 m-0 fw-bold">
            {editingCouponId ? '✏️ Chỉnh sửa mã giảm giá' : '➕ Tạo mã giảm giá mới'}
          </h6>
          {editingCouponId && (
            <button type="button" onClick={clearCouponForm} className="btn btn-outline-secondary btn-sm">
              Hủy chỉnh sửa
            </button>
          )}
        </div>
        <div className="row g-3">
          <div className="col-md-2">
            <label className="form-label fs-8 text-secondary">Mã giảm giá</label>
            <input
              type="text"
              className="form-control bg-dark border-secondary text-white fs-7 text-uppercase"
              required
              value={cpCode}
              onChange={(e) => setCpCode(e.target.value)}
              placeholder="SALE10"
            />
          </div>
          <div className="col-md-2">
            <label className="form-label fs-8 text-secondary">Loại giảm</label>
            <select
              className="form-select bg-dark border-secondary text-white fs-7"
              value={cpType}
              onChange={(e) => setCpType(e.target.value as 'PERCENTAGE' | 'FIXED')}
            >
              <option value="PERCENTAGE">% Giảm</option>
              <option value="FIXED">Số tiền cố định (VNĐ)</option>
            </select>
          </div>
          <div className="col-md-2">
            <label className="form-label fs-8 text-secondary">Giá trị giảm</label>
            <input
              type="number"
              className="form-control bg-dark border-secondary text-white fs-7"
              required
              value={cpValue}
              onChange={(e) => setCpValue(e.target.value)}
              placeholder="10"
            />
          </div>
          <div className="col-md-2">
            <label className="form-label fs-8 text-secondary">Đơn tối thiểu (VNĐ)</label>
            <input
              type="number"
              className="form-control bg-dark border-secondary text-white fs-7"
              value={cpMinOrderAmount}
              onChange={(e) => setCpMinOrderAmount(e.target.value)}
              placeholder="Ví dụ: 500000"
            />
          </div>
          <div className="col-md-2">
            <label className="form-label fs-8 text-secondary">Hạng áp dụng</label>
            <select
              className="form-select bg-dark border-secondary text-white fs-7"
              value={cpTargetRank}
              onChange={(e) => setCpTargetRank(e.target.value)}
            >
              <option value="ALL">Tất cả thành viên</option>
              <option value="SILVER">Bạc (Silver+)</option>
              <option value="GOLD">Vàng (Gold+)</option>
              <option value="PLATINUM">Bạch Kim (Platinum)</option>
            </select>
          </div>
          <div className="col-md-1">
            <label className="form-label fs-8 text-secondary">Lượt tối đa</label>
            <input
              type="number"
              className="form-control bg-dark border-secondary text-white fs-7"
              required
              value={cpMaxUsage}
              onChange={(e) => setCpMaxUsage(e.target.value)}
              placeholder="100"
            />
          </div>
          <div className="col-md-1">
            <label className="form-label fs-8 text-secondary">Hạn dùng</label>
            <input
              type="date"
              className="form-control bg-dark border-secondary text-white fs-7 px-1"
              required
              value={cpExpiry}
              onChange={(e) => setCpExpiry(e.target.value)}
            />
          </div>
        </div>
        <div className="d-flex align-items-center justify-content-between mt-3 pt-2 border-top border-secondary">
          <div className="form-check form-switch m-0">
            <input
              className="form-check-input"
              type="checkbox"
              id="cpActiveSwitch"
              checked={cpIsActive}
              onChange={(e) => setCpIsActive(e.target.checked)}
            />
            <label className="form-check-label fs-8 text-white" htmlFor="cpActiveSwitch">
              Kích hoạt mã để áp dụng cho đơn hàng
            </label>
          </div>
          <button type="submit" className="btn btn-primary btn-sm px-4">
            {editingCouponId ? 'Cập nhật mã giảm giá' : 'Tạo mã giảm giá'}
          </button>
        </div>
      </form>

      <div className="table-responsive rounded border border-secondary bg-black">
        <table className="table table-dark table-striped align-middle fs-7 m-0">
          <thead>
            <tr>
              <th className="ps-3">Mã giảm</th>
              <th>Loại</th>
              <th>Giá trị giảm</th>
              <th>Đơn tối thiểu</th>
              <th>Hạng áp dụng</th>
              <th>Đã dùng / Tối đa</th>
              <th>Hết hạn</th>
              <th>Trạng thái</th>
              <th className="text-center">Hành động</th>
            </tr>
          </thead>
          <tbody>
            {coupons.length === 0 ? (
              <tr>
                <td colSpan={9} className="text-center text-secondary py-4">
                  Chưa có mã giảm giá nào.
                </td>
              </tr>
            ) : (
              coupons.map((c) => (
                <tr key={c.id}>
                  <td className="ps-3 fw-bold text-white">{c.code}</td>
                  <td>{c.discountType === 'PERCENTAGE' ? '% Giảm' : 'Tiền cố định'}</td>
                  <td className="text-primary fw-bold">
                    {c.discountType === 'PERCENTAGE'
                      ? `${c.discountValue}%`
                      : `${new Intl.NumberFormat('vi-VN').format(c.discountValue)}đ`}
                  </td>
                  <td className="text-warning">
                    {c.minOrderAmount > 0
                      ? `${new Intl.NumberFormat('vi-VN').format(c.minOrderAmount)}đ`
                      : 'Không yêu cầu'}
                  </td>
                  <td>
                    {c.targetRank === 'GOLD' ? (
                      <span className="badge bg-warning text-dark">Vàng+</span>
                    ) : c.targetRank === 'PLATINUM' ? (
                      <span className="badge bg-info text-dark">Bạch Kim</span>
                    ) : c.targetRank === 'SILVER' ? (
                      <span className="badge bg-light text-dark">Bạc+</span>
                    ) : (
                      <span className="text-secondary">Tất cả</span>
                    )}
                  </td>
                  <td>
                    {c.usedCount} / {c.maxUsage}
                  </td>
                  <td>{new Date(c.expiryDate).toLocaleDateString('vi-VN')}</td>
                  <td>
                    {c.isActive ? (
                      <span className="badge bg-success">Đang áp dụng</span>
                    ) : (
                      <span className="badge bg-secondary">Tạm dừng</span>
                    )}
                  </td>
                  <td className="text-center">
                    <button onClick={() => handleEditCoupon(c)} className="btn btn-link text-primary btn-sm p-0 me-2">
                      Sửa
                    </button>
                    <button
                      onClick={() => handleToggleCoupon(c.id)}
                      className={`btn btn-link btn-sm p-0 me-2 ${c.isActive ? 'text-warning' : 'text-success'}`}
                    >
                      {c.isActive ? 'Tắt' : 'Bật'}
                    </button>
                    <button onClick={() => handleDeleteCoupon(c.id)} className="btn btn-link text-danger btn-sm p-0">
                      Xóa
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
