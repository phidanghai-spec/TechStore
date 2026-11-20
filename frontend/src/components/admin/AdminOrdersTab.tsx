'use client';

import { useState } from 'react';
import { AdminOrder } from '@/types/admin';
import { BACKEND_URL, formatDate, getAdminHeaders } from './adminUtils';

interface AdminOrdersTabProps {
  orders: AdminOrder[];
  onFetchOrders: (startDate?: string, endDate?: string, status?: string) => void;
}

export default function AdminOrdersTab({ orders, onFetchOrders }: AdminOrdersTabProps) {
  const [orderStartDate, setOrderStartDate] = useState('');
  const [orderEndDate, setOrderEndDate] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState('');
  const [deliveryStaffName, setDeliveryStaffName] = useState('');
  const [assigningOrderId, setAssigningOrderId] = useState<string | null>(null);
  const [adminCancelModal, setAdminCancelModal] = useState<{ orderId: string; open: boolean }>({
    orderId: '',
    open: false,
  });
  const [adminCancelReason, setAdminCancelReason] = useState('');

  const handleUpdateOrderStatus = async (orderId: string, status: string) => {
    if (status === 'CANCELLED') {
      setAdminCancelModal({ orderId, open: true });
      setAdminCancelReason('');
      return;
    }
    try {
      const res = await fetch(`${BACKEND_URL}/api/admin/orders/${orderId}/status`, {
        method: 'PUT',
        headers: getAdminHeaders(),
        body: JSON.stringify({ orderStatus: status }),
      });
      const data = await res.json();
      if (res.ok) {
        onFetchOrders(orderStartDate, orderEndDate, orderStatusFilter);
      } else {
        alert(data.message || 'Lỗi cập nhật trạng thái đơn hàng.');
      }
    } catch {
      alert('Lỗi kết nối máy chủ.');
    }
  };

  const confirmAdminCancelOrder = async () => {
    try {
      const res = await fetch(`${BACKEND_URL}/api/admin/orders/${adminCancelModal.orderId}/status`, {
        method: 'PUT',
        headers: getAdminHeaders(),
        body: JSON.stringify({ orderStatus: 'CANCELLED', cancelReason: adminCancelReason || undefined }),
      });
      const data = await res.json();
      if (res.ok) {
        setAdminCancelModal({ orderId: '', open: false });
        onFetchOrders(orderStartDate, orderEndDate, orderStatusFilter);
      } else {
        alert(data.message || 'Lỗi hủy đơn hàng.');
      }
    } catch {
      alert('Lỗi kết nối.');
    }
  };

  const handleAssignDelivery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deliveryStaffName.trim() || !assigningOrderId) return;
    try {
      const res = await fetch(`${BACKEND_URL}/api/admin/orders/${assigningOrderId}/status`, {
        method: 'PUT',
        headers: getAdminHeaders(),
        body: JSON.stringify({
          orderStatus: 'SHIPPING',
          deliveryStaff: deliveryStaffName,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setAssigningOrderId(null);
        setDeliveryStaffName('');
        onFetchOrders(orderStartDate, orderEndDate, orderStatusFilter);
      } else {
        alert(data.message || 'Lỗi phân công giao hàng.');
      }
    } catch {
      alert('Lỗi kết nối.');
    }
  };

  return (
    <div>
      <h4 className="text-white text-uppercase fs-6 mb-4 pb-2 border-bottom border-secondary">Xử lý đơn hàng</h4>

      <div className="d-flex gap-2 mb-4 flex-wrap align-items-end bg-black p-3 rounded border border-secondary">
        <div>
          <label className="form-label fs-8 text-secondary">Từ ngày</label>
          <input
            type="date"
            className="form-control form-control-sm bg-dark border-secondary text-white fs-7"
            value={orderStartDate}
            onChange={(e) => setOrderStartDate(e.target.value)}
          />
        </div>
        <div>
          <label className="form-label fs-8 text-secondary">Đến ngày</label>
          <input
            type="date"
            className="form-control form-control-sm bg-dark border-secondary text-white fs-7"
            value={orderEndDate}
            onChange={(e) => setOrderEndDate(e.target.value)}
          />
        </div>
        <div>
          <label className="form-label fs-8 text-secondary">Trạng thái</label>
          <select
            className="form-select form-select-sm bg-dark border-secondary text-white fs-7"
            value={orderStatusFilter}
            onChange={(e) => setOrderStatusFilter(e.target.value)}
          >
            <option value="">Tất cả trạng thái</option>
            <option value="PENDING">Chờ duyệt (PENDING)</option>
            <option value="APPROVED">Đã duyệt (APPROVED)</option>
            <option value="SHIPPING">Đang giao (SHIPPING)</option>
            <option value="DELIVERED">Đã giao (DELIVERED)</option>
            <option value="CANCELLED">Đã hủy (CANCELLED)</option>
          </select>
        </div>
        <button
          onClick={() => onFetchOrders(orderStartDate, orderEndDate, orderStatusFilter)}
          className="btn btn-primary btn-sm px-3"
        >
          Lọc
        </button>
        {(orderStartDate || orderEndDate || orderStatusFilter) && (
          <button
            onClick={() => {
              setOrderStartDate('');
              setOrderEndDate('');
              setOrderStatusFilter('');
              onFetchOrders('', '', '');
            }}
            className="btn btn-outline-secondary btn-sm"
          >
            Bỏ lọc
          </button>
        )}
      </div>

      {assigningOrderId && (
        <div className="bg-black p-3 rounded border border-primary mb-4">
          <h6 className="text-primary mb-3">
            Phân công giao hàng cho đơn #{assigningOrderId.substring(0, 8).toUpperCase()}
          </h6>
          <form onSubmit={handleAssignDelivery} className="d-flex gap-2">
            <input
              type="text"
              className="form-control bg-dark border-secondary text-white fs-7"
              required
              value={deliveryStaffName}
              onChange={(e) => setDeliveryStaffName(e.target.value)}
              placeholder="Tên nhân viên giao hàng..."
            />
            <button type="submit" className="btn btn-primary btn-sm px-3">
              Xác nhận giao hàng
            </button>
            <button type="button" onClick={() => setAssigningOrderId(null)} className="btn btn-outline-secondary btn-sm">
              Hủy
            </button>
          </form>
        </div>
      )}

      <div className="table-responsive rounded border border-secondary bg-black">
        <table className="table table-dark table-striped align-middle fs-7 m-0">
          <thead>
            <tr>
              <th className="ps-3">Mã đơn</th>
              <th>Người mua</th>
              <th>Khách hàng</th>
              <th>Tổng tiền</th>
              <th>Ngày đặt</th>
              <th>Trạng thái</th>
              <th>Thanh toán</th>
              <th>Shipper</th>
              <th className="text-center" style={{ width: '180px' }}>
                Hành động
              </th>
            </tr>
          </thead>
          <tbody>
            {orders.length === 0 ? (
              <tr>
                <td colSpan={9} className="text-center text-secondary py-4 fs-7">
                  Không tìm thấy đơn hàng nào.
                </td>
              </tr>
            ) : (
              orders.map((o) => (
                <tr key={o.id}>
                  <td className="ps-3">#{o.id.substring(0, 8).toUpperCase()}</td>
                  <td>
                    {o.user ? (
                      <>
                        <strong className="d-block text-white">{o.user.fullName}</strong>
                        <small className="text-secondary">{o.user.email}</small>
                      </>
                    ) : (
                      <span className="text-secondary">Khách vãng lai</span>
                    )}
                  </td>
                  <td>
                    <strong className="d-block text-white">{o.customerName}</strong>
                    <small className="text-secondary">{o.customerPhone}</small>
                  </td>
                  <td className="text-primary fw-bold">{new Intl.NumberFormat('vi-VN').format(o.totalAmount)}đ</td>
                  <td>{formatDate(o.createdAt)}</td>
                  <td>
                    {o.orderStatus === 'PENDING' && <span className="badge bg-warning text-black">Chờ duyệt</span>}
                    {o.orderStatus === 'APPROVED' && <span className="badge bg-info text-black">Đã duyệt</span>}
                    {o.orderStatus === 'SHIPPING' && <span className="badge bg-primary">Đang giao</span>}
                    {o.orderStatus === 'DELIVERED' && <span className="badge bg-success">Đã giao</span>}
                    {o.orderStatus === 'CANCELLED' && <span className="badge bg-danger">Hủy</span>}
                  </td>
                  <td>
                    <span className={o.paymentStatus === 'PAID' ? 'text-success' : 'text-warning'}>
                      {o.paymentStatus === 'PAID' ? 'Đã thu' : 'Chưa thu'}
                    </span>
                  </td>
                  <td>{o.deliveryStaff || '-'}</td>
                  <td className="text-center">
                    {o.orderStatus === 'PENDING' && (
                      <div className="d-flex gap-1 justify-content-center">
                        <button onClick={() => setAssigningOrderId(o.id)} className="btn btn-success btn-xs">
                          Duyệt & Giao
                        </button>
                        <button onClick={() => handleUpdateOrderStatus(o.id, 'CANCELLED')} className="btn btn-danger btn-xs">
                          Hủy
                        </button>
                      </div>
                    )}
                    {o.orderStatus === 'SHIPPING' && (
                      <div className="d-flex gap-1 justify-content-center">
                        <button
                          onClick={() => handleUpdateOrderStatus(o.id, 'DELIVERED')}
                          className="btn btn-success btn-xs"
                        >
                          Thành công
                        </button>
                        <button
                          onClick={() => handleUpdateOrderStatus(o.id, 'CANCELLED')}
                          className="btn btn-danger btn-xs"
                        >
                          Thất bại
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {adminCancelModal.open && (
        <div className="modal d-block" style={{ background: 'rgba(0,0,0,0.75)', zIndex: 9999 }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content bg-dark border border-secondary text-white">
              <div className="modal-header border-secondary">
                <h5 className="modal-title">❌ Hủy đơn hàng (Admin)</h5>
                <button
                  onClick={() => setAdminCancelModal({ orderId: '', open: false })}
                  className="btn-close btn-close-white"
                />
              </div>
              <div className="modal-body">
                <p className="text-secondary fs-7 mb-3">Chọn lý do hủy đơn hàng:</p>
                <select
                  className="form-select bg-black border-secondary text-white mb-3 fs-7"
                  value={adminCancelReason}
                  onChange={(e) => setAdminCancelReason(e.target.value)}
                >
                  <option value="">-- Chọn lý do --</option>
                  <option value="Sản phẩm hết hàng">Sản phẩm hết hàng</option>
                  <option value="Thông tin giao hàng không hợp lệ">Thông tin giao hàng không hợp lệ</option>
                  <option value="Khách hàng yêu cầu hủy">Khách hàng yêu cầu hủy</option>
                  <option value="Nghi ngờ gian lận">Nghi ngờ gian lận</option>
                  <option value="Không thể giao tới địa chỉ">Không thể giao tới địa chỉ</option>
                  <option value="Khác">Khác (nhập bên dưới)</option>
                </select>
                {adminCancelReason === 'Khác' && (
                  <input
                    type="text"
                    className="form-control bg-black border-secondary text-white fs-7"
                    placeholder="Nhập lý do..."
                    onChange={(e) => setAdminCancelReason(e.target.value)}
                  />
                )}
              </div>
              <div className="modal-footer border-secondary">
                <button
                  onClick={() => setAdminCancelModal({ orderId: '', open: false })}
                  className="btn btn-secondary btn-sm"
                >
                  Hủy bỏ
                </button>
                <button onClick={confirmAdminCancelOrder} className="btn btn-danger btn-sm px-4">
                  Xác nhận hủy đơn
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
