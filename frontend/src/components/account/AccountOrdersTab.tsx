'use client';

import { useState, useEffect, useCallback } from 'react';
import { AccountOrder, BACKEND_URL } from '@/types/account';

function getOrderStatusBadge(status: string) {
  switch (status) {
    case 'PENDING':
      return <span className="badge bg-warning text-black">Chờ duyệt</span>;
    case 'APPROVED':
      return <span className="badge bg-info text-black">Đã duyệt</span>;
    case 'SHIPPING':
      return <span className="badge bg-primary">Đang giao</span>;
    case 'DELIVERED':
      return <span className="badge bg-success">Đã giao thành công</span>;
    case 'CANCELLED':
      return <span className="badge bg-danger">Đã hủy</span>;
    default:
      return <span className="badge bg-secondary">Không rõ</span>;
  }
}

export default function AccountOrdersTab() {
  const [myOrders, setMyOrders] = useState<AccountOrder[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [cancelModal, setCancelModal] = useState<{ orderId: string; open: boolean }>({ orderId: '', open: false });
  const [cancelReason, setCancelReason] = useState('');
  const [detailOrder, setDetailOrder] = useState<AccountOrder | null>(null);

  const [reviewingItem, setReviewingItem] = useState<{ productId: string; productName: string } | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewError, setReviewError] = useState('');
  const [reviewedProductIds, setReviewedProductIds] = useState<string[]>([]);

  const fetchMyOrders = useCallback(async (sDate = startDate, eDate = endDate) => {
    setOrdersLoading(true);
    const token = localStorage.getItem('token');
    try {
      const params = new URLSearchParams();
      if (sDate) params.append('startDate', sDate);
      if (eDate) params.append('endDate', eDate);

      const res = await fetch(`${BACKEND_URL}/api/orders/my-orders?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok) setMyOrders(data);
    } catch (err) {
      console.error(err);
    } finally {
      setOrdersLoading(false);
    }
  }, [startDate, endDate]);

  useEffect(() => {
    const load = async () => {
      await fetchMyOrders('', '');
    };
    load();
  }, [fetchMyOrders]);

  const confirmCancelOrder = async () => {
    const token = localStorage.getItem('token');
    try {
      const res = await fetch(`${BACKEND_URL}/api/orders/cancel/${cancelModal.orderId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ reason: cancelReason || undefined }),
      });
      const data = await res.json();
      if (res.ok) {
        setCancelModal({ orderId: '', open: false });
        fetchMyOrders();
      } else {
        alert(data.message || 'Không thể hủy đơn hàng.');
      }
    } catch {
      alert('Lỗi hệ thống khi hủy đơn.');
    }
  };

  const handleSubmitReview = async () => {
    if (!reviewingItem) return;
    if (!reviewComment.trim()) {
      setReviewError('Vui lòng nhập nội dung nhận xét.');
      return;
    }
    setReviewSubmitting(true);
    setReviewError('');
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${BACKEND_URL}/api/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          productId: reviewingItem.productId,
          rating: reviewRating,
          comment: reviewComment.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setReviewedProductIds((prev) => [...prev, reviewingItem.productId]);
        setReviewingItem(null);
        setReviewComment('');
        setReviewRating(5);
      } else {
        setReviewError(data.message || 'Không thể gửi đánh giá. Vui lòng thử lại.');
      }
    } catch {
      setReviewError('Lỗi kết nối máy chủ.');
    } finally {
      setReviewSubmitting(false);
    }
  };

  return (
    <div>
      <h4 className="text-white text-uppercase fs-6 mb-4 pb-2 border-bottom border-secondary">
        Lịch sử và theo dõi đơn hàng
      </h4>

      <div className="d-flex flex-wrap gap-2 mb-4 align-items-end">
        <div>
          <label className="form-label fs-8 text-secondary m-0 mb-1">Từ ngày</label>
          <input
            type="date"
            className="form-control form-control-sm bg-black border-secondary text-white fs-8"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />
        </div>
        <div>
          <label className="form-label fs-8 text-secondary m-0 mb-1">Đến ngày</label>
          <input
            type="date"
            className="form-control form-control-sm bg-black border-secondary text-white fs-8"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
          />
        </div>
        <button onClick={() => fetchMyOrders()} className="btn btn-primary btn-sm px-3">
          Lọc
        </button>
      </div>

      {ordersLoading ? (
        <p className="text-secondary fs-7 text-center py-5">Đang tải lịch sử đơn hàng...</p>
      ) : myOrders.length === 0 ? (
        <p className="text-secondary fs-7 text-center py-5">Bạn chưa thực hiện đơn hàng nào.</p>
      ) : (
        <div className="d-flex flex-column gap-3">
          {myOrders.map((order) => (
            <div key={order.id} className="bg-black p-3 rounded border border-secondary">
              <div className="d-flex flex-wrap justify-content-between align-items-center mb-3">
                <div>
                  <strong className="text-white fs-7">Đơn hàng #{order.id.substring(0, 8).toUpperCase()}</strong>
                  <small className="text-secondary ms-2" style={{ fontSize: '0.7rem' }}>
                    Ngày đặt: {new Date(order.createdAt).toLocaleDateString('vi-VN')}
                  </small>
                </div>
                {getOrderStatusBadge(order.orderStatus)}
              </div>

              <div className="mb-3">
                {order.items.map((item, k) => (
                  <div key={k} className="d-flex justify-content-between align-items-center fs-7 border-bottom border-dark py-2">
                    <div className="d-flex align-items-center gap-2">
                      <img
                        src={item.product?.imageUrl || 'https://placehold.co/600x600/1a1a1a/ffffff?text=TechStore'}
                        width="40"
                        height="40"
                        alt={item.product?.name || 'Sản phẩm'}
                        className="rounded"
                        style={{ objectFit: 'contain' }}
                        onError={(e) => {
                          (e.target as HTMLImageElement).src =
                            'https://placehold.co/600x600/1a1a1a/ffffff?text=TechStore';
                        }}
                      />
                      <span className="text-secondary">{item.product?.name}</span>
                      <span className="text-secondary fs-8">x{item.quantity}</span>
                      {order.orderStatus === 'DELIVERED' && item.product?.id && (
                        reviewedProductIds.includes(item.product.id) ? (
                          <span className="badge bg-success bg-opacity-25 text-success fs-9 ms-2">✓ Đã đánh giá</span>
                        ) : (
                          <button
                            onClick={() => {
                              setReviewingItem({
                                productId: item.product!.id!,
                                productName: item.product?.name || 'Sản phẩm',
                              });
                              setReviewError('');
                              setReviewRating(5);
                              setReviewComment('');
                            }}
                            className="btn btn-outline-warning btn-sm rounded-pill px-2 py-0 ms-2"
                            style={{ fontSize: '0.68rem' }}
                          >
                            ⭐ Đánh giá
                          </button>
                        )
                      )}
                    </div>
                    <span className="text-white fw-bold">
                      {new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(
                        item.price * item.quantity
                      )}
                    </span>
                  </div>
                ))}
              </div>

              <div className="d-flex justify-content-between align-items-center">
                <div className="fs-7 text-secondary">
                  <div>
                    Giao tới: <span className="text-white">{order.customerAddress}</span>
                  </div>
                  {order.customerPhone && (
                    <div className="mt-1">
                      SĐT: <span className="text-white">{order.customerPhone}</span>
                    </div>
                  )}
                  {order.deliveryStaff && (
                    <div className="mt-1">
                      🚴 Nhân viên giao: <span className="text-white">{order.deliveryStaff}</span>
                    </div>
                  )}
                  <div className="mt-1">
                    Thanh toán: <strong className="text-white">{order.paymentMethod}</strong> |{' '}
                    <span className={order.paymentStatus === 'PAID' ? 'text-success fw-bold' : 'text-warning fw-bold'}>
                      {order.paymentStatus === 'PAID' ? '✅ Đã thanh toán' : '⏳ Chưa thanh toán'}
                    </span>
                  </div>
                </div>
                <div className="d-flex align-items-center gap-3">
                  <div className="text-end">
                    {order.discountAmount > 0 && (
                      <small className="text-secondary d-block">
                        Đã giảm:{' '}
                        <span className="text-danger fw-bold">
                          -{new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(order.discountAmount)}
                        </span>
                      </small>
                    )}
                    <span className="fs-8 text-secondary d-block">Tổng thanh toán:</span>
                    <strong className="fs-6 text-primary">
                      {new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(order.totalAmount)}
                    </strong>
                  </div>
                  <div className="d-flex flex-column gap-1">
                    <button
                      onClick={() => setDetailOrder(order)}
                      className="btn btn-outline-secondary btn-sm rounded-pill px-3"
                      style={{ fontSize: '0.72rem' }}
                    >
                      📄 Xem chi tiết
                    </button>
                    {order.orderStatus === 'PENDING' && (
                      <button
                        onClick={() => {
                          setCancelModal({ orderId: order.id, open: true });
                          setCancelReason('');
                        }}
                        className="btn btn-outline-danger btn-sm rounded-pill px-3"
                      >
                        Hủy đơn
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {order.orderStatus === 'CANCELLED' && order.cancelReason && (
                <div className="mt-2 p-2 bg-black rounded border border-danger border-opacity-25">
                  <small className="text-danger">
                    ❌ Lý do hủy: <span className="text-secondary">{order.cancelReason}</span>
                  </small>
                  {order.cancelledAt && (
                    <small className="text-secondary d-block mt-1">
                      ⏰ Thời điểm hủy: {new Date(order.cancelledAt).toLocaleString('vi-VN')}
                    </small>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {cancelModal.open && (
        <div className="modal d-block" style={{ background: 'rgba(0,0,0,0.7)', zIndex: 9999 }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content bg-dark border border-secondary text-white">
              <div className="modal-header border-secondary">
                <h5 className="modal-title">❌ Hủy đơn hàng</h5>
                <button
                  onClick={() => setCancelModal({ orderId: '', open: false })}
                  className="btn-close btn-close-white"
                />
              </div>
              <div className="modal-body">
                <p className="text-secondary fs-7 mb-3">
                  Vui lòng cho biết lý do bạn muốn hủy đơn hàng này (tuỳ chọn):
                </p>
                <select
                  className="form-select bg-black border-secondary text-white mb-3 fs-7"
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                >
                  <option value="">-- Chọn lý do --</option>
                  <option value="Tôi muốn thay đổi địa chỉ giao hàng">Muốn thay đổi địa chỉ giao hàng</option>
                  <option value="Tôi muốn thay đổi sản phẩm">Muốn thay đổi sản phẩm</option>
                  <option value="Tôi đặt nhầm sản phẩm">Đặt nhầm sản phẩm</option>
                  <option value="Tìm được nơi mua rẻ hơn">Tìm được nơi mua rẻ hơn</option>
                  <option value="Không còn nhu cầu mua">Không còn nhu cầu mua</option>
                  <option value="Khác">Khác (nhập bên dưới)</option>
                </select>
                {cancelReason === 'Khác' && (
                  <input
                    type="text"
                    className="form-control bg-black border-secondary text-white fs-7"
                    placeholder="Nhập lý do của bạn..."
                    onChange={(e) => setCancelReason(e.target.value)}
                  />
                )}
              </div>
              <div className="modal-footer border-secondary">
                <button
                  onClick={() => setCancelModal({ orderId: '', open: false })}
                  className="btn btn-secondary btn-sm"
                >
                  Quay lại
                </button>
                <button onClick={confirmCancelOrder} className="btn btn-danger btn-sm px-4">
                  Xác nhận hủy đơn
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {detailOrder && (
        <div
          className="modal show d-block"
          style={{ background: 'rgba(0,0,0,0.75)', zIndex: 1060 }}
          onClick={() => setDetailOrder(null)}
        >
          <div className="modal-dialog modal-lg modal-dialog-scrollable" onClick={(e) => e.stopPropagation()}>
            <div className="modal-content bg-black border-secondary text-white">
              <div className="modal-header border-secondary">
                <h5 className="modal-title fw-bold">📦 Chi tiết đơn hàng #{detailOrder.id.toUpperCase()}</h5>
                <button type="button" className="btn-close btn-close-white" onClick={() => setDetailOrder(null)} />
              </div>
              <div className="modal-body">
                <div className="row g-3 mb-4">
                  <div className="col-sm-6">
                    <small className="text-secondary d-block">Ngày đặt hàng</small>
                    <span className="text-white">{new Date(detailOrder.createdAt).toLocaleString('vi-VN')}</span>
                  </div>
                  <div className="col-sm-6">
                    <small className="text-secondary d-block">Trạng thái đơn hàng</small>
                    <span>{getOrderStatusBadge(detailOrder.orderStatus)}</span>
                  </div>
                  <div className="col-sm-6">
                    <small className="text-secondary d-block">Họ tên người nhận</small>
                    <span className="text-white">{detailOrder.customerName}</span>
                  </div>
                  <div className="col-sm-6">
                    <small className="text-secondary d-block">Số điện thoại</small>
                    <span className="text-white">{detailOrder.customerPhone || '—'}</span>
                  </div>
                  <div className="col-12">
                    <small className="text-secondary d-block">Địa chỉ giao hàng</small>
                    <span className="text-white">{detailOrder.customerAddress}</span>
                  </div>
                  {detailOrder.deliveryStaff && (
                    <div className="col-sm-6">
                      <small className="text-secondary d-block">🚴 Nhân viên giao hàng</small>
                      <span className="text-white">{detailOrder.deliveryStaff}</span>
                    </div>
                  )}
                </div>

                <h6 className="text-secondary text-uppercase fs-8 mb-2 border-bottom border-secondary pb-1">
                  Sản phẩm đặt mua
                </h6>
                <div className="d-flex flex-column gap-2 mb-4">
                  {detailOrder.items?.map((item, k) => (
                    <div key={k} className="d-flex justify-content-between align-items-center py-2 border-bottom border-dark">
                      <div className="d-flex align-items-center gap-2">
                        <img
                          src={item.product?.imageUrl || 'https://placehold.co/48x48/1a1a1a/ffffff?text=SP'}
                          width="48"
                          height="48"
                          alt={item.product?.name || 'Sản phẩm'}
                          className="rounded"
                          style={{ objectFit: 'contain' }}
                          onError={(e) => {
                            (e.target as HTMLImageElement).src = 'https://placehold.co/48x48/1a1a1a/ffffff?text=SP';
                          }}
                        />
                        <div>
                          <div className="text-white fs-7">{item.product?.name || 'Sản phẩm'}</div>
                          <small className="text-secondary">
                            {new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(item.price)} ×{' '}
                            {item.quantity}
                          </small>
                        </div>
                      </div>
                      <strong className="text-primary">
                        {new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(
                          item.price * item.quantity
                        )}
                      </strong>
                    </div>
                  ))}
                </div>

                <h6 className="text-secondary text-uppercase fs-8 mb-2 border-bottom border-secondary pb-1">
                  Thanh toán
                </h6>
                <div className="row g-2 mb-3">
                  <div className="col-sm-6">
                    <small className="text-secondary d-block">Phương thức</small>
                    <strong className="text-white">{detailOrder.paymentMethod}</strong>
                  </div>
                  <div className="col-sm-6">
                    <small className="text-secondary d-block">Trạng thái</small>
                    <span className={detailOrder.paymentStatus === 'PAID' ? 'text-success fw-bold' : 'text-warning fw-bold'}>
                      {detailOrder.paymentStatus === 'PAID'
                        ? '✅ Đã thanh toán'
                        : detailOrder.paymentStatus === 'FAILED'
                          ? '❌ Thất bại'
                          : '⏳ Chưa thanh toán'}
                    </span>
                  </div>
                  {detailOrder.discountAmount > 0 && (
                    <div className="col-sm-6">
                      <small className="text-secondary d-block">Giảm giá</small>
                      <span className="text-danger fw-bold">
                        -{new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(
                          detailOrder.discountAmount
                        )}
                      </span>
                    </div>
                  )}
                  <div className="col-sm-6">
                    <small className="text-secondary d-block">Tổng thanh toán</small>
                    <strong className="text-primary fs-5">
                      {new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(
                        detailOrder.totalAmount
                      )}
                    </strong>
                  </div>
                </div>

                {detailOrder.orderStatus === 'CANCELLED' && (
                  <div className="p-3 bg-danger bg-opacity-10 border border-danger border-opacity-25 rounded">
                    <small className="text-danger fw-bold d-block mb-1">❌ Đơn hàng đã bị hủy</small>
                    {detailOrder.cancelReason && (
                      <div className="text-secondary fs-7">Lý do: {detailOrder.cancelReason}</div>
                    )}
                    {detailOrder.cancelledBy && (
                      <div className="text-secondary fs-7">
                        Người hủy: {detailOrder.cancelledBy === 'CUSTOMER' ? 'Khách hàng' : `Admin (${detailOrder.cancelledBy})`}
                      </div>
                    )}
                    {detailOrder.cancelledAt && (
                      <div className="text-secondary fs-7">
                        Thời điểm: {new Date(detailOrder.cancelledAt).toLocaleString('vi-VN')}
                      </div>
                    )}
                  </div>
                )}
              </div>
              <div className="modal-footer border-secondary">
                <button onClick={() => setDetailOrder(null)} className="btn btn-secondary btn-sm px-4">
                  Đóng
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {reviewingItem && (
        <div
          className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center"
          style={{ background: 'rgba(0,0,0,0.75)', zIndex: 1055 }}
        >
          <div className="bg-dark rounded p-4 max-w-600 w-100 mx-3 border border-secondary">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h5 className="text-white mb-0">Đánh giá sản phẩm</h5>
              <button onClick={() => setReviewingItem(null)} className="btn-close btn-close-white" />
            </div>
            <p className="text-secondary fs-7">{reviewingItem.productName}</p>
            <div className="mb-3">
              <label className="text-secondary fs-8 d-block mb-1">Số sao</label>
              <div className="fs-4">
                {[1, 2, 3, 4, 5].map((star) => (
                  <span
                    key={star}
                    onClick={() => setReviewRating(star)}
                    style={{ cursor: 'pointer', color: star <= reviewRating ? '#ffc107' : '#495057' }}
                  >
                    ★
                  </span>
                ))}
              </div>
            </div>
            <div className="mb-3">
              <label className="text-secondary fs-8 d-block mb-1">Nhận xét của bạn</label>
              <textarea
                className="form-control bg-black text-white border-secondary"
                rows={3}
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="Sản phẩm dùng có tốt không, có gì bạn muốn chia sẻ..."
              />
            </div>
            {reviewError && <div className="alert alert-danger fs-8 py-2">{reviewError}</div>}
            <div className="d-flex gap-2 justify-content-end">
              <button onClick={() => setReviewingItem(null)} className="btn btn-outline-secondary btn-sm">
                Huỷ
              </button>
              <button onClick={handleSubmitReview} disabled={reviewSubmitting} className="btn btn-warning btn-sm">
                {reviewSubmitting ? 'Đang gửi...' : 'Gửi đánh giá'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
