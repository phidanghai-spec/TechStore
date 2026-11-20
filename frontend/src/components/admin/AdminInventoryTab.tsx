'use client';

import { useState, useEffect, useCallback } from 'react';
import { AdminProduct, StockMovement } from '@/types/admin';
import { BACKEND_URL, formatDate, getAdminHeaders } from './adminUtils';

export default function AdminInventoryTab() {
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [stockMovements, setStockMovements] = useState<StockMovement[]>([]);
  const [stockMovTotal, setStockMovTotal] = useState(0);
  const [stockMovPage, setStockMovPage] = useState(1);
  const [stockMovTotalPages, setStockMovTotalPages] = useState(1);
  const [invFilterType, setInvFilterType] = useState('');
  const [invFilterFrom, setInvFilterFrom] = useState('');
  const [invFilterTo, setInvFilterTo] = useState('');
  const [invSelectedProduct, setInvSelectedProduct] = useState('');
  const [invTxType, setInvTxType] = useState<'IMPORT' | 'EXPORT'>('IMPORT');
  const [invTxQty, setInvTxQty] = useState('');
  const [invTxNote, setInvTxNote] = useState('');
  const [invTxLoading, setInvTxLoading] = useState(false);
  const [invLoading, setInvLoading] = useState(false);

  const fetchStockMovements = useCallback(
    async (page = 1, fType = invFilterType, fFrom = invFilterFrom, fTo = invFilterTo) => {
      setInvLoading(true);
      try {
        const params = new URLSearchParams({ page: String(page), limit: '15' });
        if (fType) params.set('type', fType);
        if (fFrom) params.set('from', fFrom);
        if (fTo) params.set('to', fTo);
        const res = await fetch(`${BACKEND_URL}/api/admin/stock-movements?${params}`, {
          headers: getAdminHeaders(),
        });
        if (res.ok) {
          const d = await res.json();
          setStockMovements(d.movements || []);
          setStockMovTotal(d.total || 0);
          setStockMovTotalPages(d.totalPages || 1);
          setStockMovPage(page);
        }
      } catch (e) {
        console.error(e);
      } finally {
        setInvLoading(false);
      }
    },
    [invFilterType, invFilterFrom, invFilterTo]
  );

  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch(`${BACKEND_URL}/api/admin/products`, { headers: getAdminHeaders() });
        if (res.ok) setProducts(await res.json());
      } catch (e) {
        console.error(e);
      }
      await fetchStockMovements(1, '', '', '');
    };
    load();
  }, [fetchStockMovements]);

  const handleInvTx = async () => {
    if (!invSelectedProduct || !invTxQty || parseInt(invTxQty) <= 0) {
      alert('Vui lòng chọn sản phẩm và nhập số lượng hợp lệ.');
      return;
    }
    setInvTxLoading(true);
    const ep = invTxType === 'IMPORT' ? 'stock-in' : 'stock-out';
    try {
      const res = await fetch(`${BACKEND_URL}/api/admin/products/${invSelectedProduct}/${ep}`, {
        method: 'POST',
        headers: getAdminHeaders(),
        body: JSON.stringify({ quantity: parseInt(invTxQty), note: invTxNote || undefined }),
      });
      const d = await res.json();
      if (res.ok) {
        alert(d.message);
        setInvTxQty('');
        setInvTxNote('');
        fetchStockMovements(1);
      } else {
        alert(d.message || 'Lỗi xảy ra.');
      }
    } catch {
      alert('Lỗi kết nối.');
    } finally {
      setInvTxLoading(false);
    }
  };

  return (
    <div>
      <h4 className="text-white text-uppercase fs-6 mb-4 pb-2 border-bottom border-secondary">📦 Quản lý Kho hàng</h4>

      <div className="bg-black border border-secondary rounded p-3 mb-4">
        <h6 className="text-white fs-7 mb-3">➕ Giao dịch nhập / xuất kho</h6>
        <div className="row g-2">
          <div className="col-md-4">
            <label className="form-label fs-8 text-secondary">Sản phẩm</label>
            <select
              className="form-select form-select-sm bg-black border-secondary text-white fs-8"
              value={invSelectedProduct}
              onChange={(e) => setInvSelectedProduct(e.target.value)}
            >
              <option value="">-- Chọn sản phẩm --</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} (Tồn: {p.stock})
                </option>
              ))}
            </select>
          </div>
          <div className="col-md-2">
            <label className="form-label fs-8 text-secondary">Loại GD</label>
            <select
              className="form-select form-select-sm bg-black border-secondary text-white fs-8"
              value={invTxType}
              onChange={(e) => setInvTxType(e.target.value as 'IMPORT' | 'EXPORT')}
            >
              <option value="IMPORT">📥 Nhập kho</option>
              <option value="EXPORT">📤 Xuất kho</option>
            </select>
          </div>
          <div className="col-md-2">
            <label className="form-label fs-8 text-secondary">Số lượng</label>
            <input
              type="number"
              min="1"
              className="form-control form-control-sm bg-black border-secondary text-white fs-8"
              value={invTxQty}
              onChange={(e) => setInvTxQty(e.target.value)}
              placeholder="0"
            />
          </div>
          <div className="col-md-3">
            <label className="form-label fs-8 text-secondary">Ghi chú</label>
            <input
              type="text"
              className="form-control form-control-sm bg-black border-secondary text-white fs-8"
              value={invTxNote}
              onChange={(e) => setInvTxNote(e.target.value)}
              placeholder="Hàng hư, kiểm kê..."
            />
          </div>
          <div className="col-md-1 d-flex align-items-end">
            <button
              onClick={handleInvTx}
              disabled={invTxLoading}
              className={`btn btn-sm w-100 ${invTxType === 'IMPORT' ? 'btn-success' : 'btn-warning'}`}
            >
              {invTxLoading ? '⏳' : invTxType === 'IMPORT' ? '📥' : '📤'}
            </button>
          </div>
        </div>
      </div>

      <div className="d-flex flex-wrap gap-2 mb-3 align-items-end">
        <div>
          <label className="form-label fs-8 text-secondary m-0 mb-1">Loại GD</label>
          <select
            className="form-select form-select-sm bg-black border-secondary text-white fs-8"
            value={invFilterType}
            onChange={(e) => setInvFilterType(e.target.value)}
            style={{ width: '130px' }}
          >
            <option value="">Tất cả</option>
            <option value="IMPORT">📥 Nhập</option>
            <option value="EXPORT">📤 Xuất</option>
          </select>
        </div>
        <div>
          <label className="form-label fs-8 text-secondary m-0 mb-1">Từ ngày</label>
          <input
            type="date"
            className="form-control form-control-sm bg-black border-secondary text-white fs-8"
            value={invFilterFrom}
            onChange={(e) => setInvFilterFrom(e.target.value)}
          />
        </div>
        <div>
          <label className="form-label fs-8 text-secondary m-0 mb-1">Đến ngày</label>
          <input
            type="date"
            className="form-control form-control-sm bg-black border-secondary text-white fs-8"
            value={invFilterTo}
            onChange={(e) => setInvFilterTo(e.target.value)}
          />
        </div>
        <button onClick={() => fetchStockMovements(1)} className="btn btn-primary btn-sm">
          🔍 Lọc
        </button>
        <button
          onClick={() => {
            setInvFilterType('');
            setInvFilterFrom('');
            setInvFilterTo('');
            fetchStockMovements(1, '', '', '');
          }}
          className="btn btn-outline-secondary btn-sm"
        >
          ↺ Reset
        </button>
        <span className="text-secondary fs-8 ms-auto">Tổng: {stockMovTotal} giao dịch</span>
      </div>

      <div className="table-responsive">
        <table className="table table-dark table-sm table-hover border-secondary">
          <thead>
            <tr className="text-secondary fs-8">
              <th>Thời gian</th>
              <th>Sản phẩm</th>
              <th>Loại</th>
              <th className="text-center">SL</th>
              <th>Ghi chú</th>
            </tr>
          </thead>
          <tbody className="fs-8">
            {invLoading ? (
              <tr>
                <td colSpan={5} className="text-center text-secondary py-4">
                  Đang tải...
                </td>
              </tr>
            ) : stockMovements.length === 0 ? (
              <tr>
                <td colSpan={5} className="text-center text-secondary py-4">
                  Chưa có lịch sử.
                </td>
              </tr>
            ) : (
              stockMovements.map((mv) => (
                <tr key={mv.id}>
                  <td className="text-secondary">{formatDate(mv.createdAt)}</td>
                  <td>
                    <div
                      className="text-white"
                      style={{ maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                    >
                      {mv.product?.name || mv.productId}
                    </div>
                    <small className="text-secondary">Tồn: {mv.product?.stock ?? '—'}</small>
                  </td>
                  <td>
                    <span className={`badge ${mv.type === 'IMPORT' ? 'bg-success' : 'bg-warning text-dark'}`}>
                      {mv.type === 'IMPORT' ? '📥 Nhập' : '📤 Xuất'}
                    </span>
                  </td>
                  <td className="text-center fw-bold text-white">{mv.quantity}</td>
                  <td className="text-secondary">{mv.note || '—'}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {stockMovTotalPages > 1 && (
        <div className="d-flex justify-content-center gap-2 mt-2">
          <button
            disabled={stockMovPage <= 1}
            onClick={() => fetchStockMovements(stockMovPage - 1)}
            className="btn btn-outline-secondary btn-sm"
          >
            ‹ Trước
          </button>
          <span className="text-secondary align-self-center fs-8">
            {stockMovPage} / {stockMovTotalPages}
          </span>
          <button
            disabled={stockMovPage >= stockMovTotalPages}
            onClick={() => fetchStockMovements(stockMovPage + 1)}
            className="btn btn-outline-secondary btn-sm"
          >
            Sau ›
          </button>
        </div>
      )}
    </div>
  );
}
