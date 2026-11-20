'use client';

import { useState, useEffect, useCallback } from 'react';
import { AdminCategory, AdminProduct, ProductStatusType } from '@/types/admin';
import { BACKEND_URL, getAdminHeaders } from './adminUtils';

export default function AdminProductsTab() {
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [prodName, setProdName] = useState('');
  const [prodCategory, setProdCategory] = useState('');
  const [prodBrand, setProdBrand] = useState('');
  const [prodOrigPrice, setProdOrigPrice] = useState('');
  const [prodSalePrice, setProdSalePrice] = useState('');
  const [prodStock, setProdStock] = useState('');
  const [prodStatus, setProdStatus] = useState<ProductStatusType>('NORMAL');
  const [prodImg, setProdImg] = useState('');
  const [prodDesc, setProdDesc] = useState('');
  const [prodTags, setProdTags] = useState('');
  const [prodVisible, setProdVisible] = useState(true);
  const [editingProdId, setEditingProdId] = useState<string | null>(null);

  const [stockInModal, setStockInModal] = useState<{ productId: string; productName: string; open: boolean }>({
    productId: '',
    productName: '',
    open: false,
  });
  const [stockInQty, setStockInQty] = useState('');
  const [stockInNote, setStockInNote] = useState('');

  const fetchAdminProducts = useCallback(async () => {
    try {
      const res = await fetch(`${BACKEND_URL}/api/admin/products`, { headers: getAdminHeaders() });
      if (res.ok) setProducts(await res.json());
    } catch (e) {
      console.error(e);
    }
  }, []);

  useEffect(() => {
    const load = async () => {
      await fetchAdminProducts();
      try {
        const res = await fetch(`${BACKEND_URL}/api/products/categories`);
        if (res.ok) setCategories(await res.json());
      } catch (e) {
        console.error(e);
      }
    };
    load();
  }, [fetchAdminProducts]);

  const clearProductForm = () => {
    setEditingProdId(null);
    setProdName('');
    setProdCategory('');
    setProdBrand('');
    setProdOrigPrice('');
    setProdSalePrice('');
    setProdStock('');
    setProdStatus('NORMAL');
    setProdImg('');
    setProdDesc('');
    setProdTags('');
    setProdVisible(true);
  };

  const handleProductSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const url = editingProdId
      ? `${BACKEND_URL}/api/admin/products/${editingProdId}`
      : `${BACKEND_URL}/api/admin/products`;
    const method = editingProdId ? 'PUT' : 'POST';

    try {
      const res = await fetch(url, {
        method,
        headers: getAdminHeaders(),
        body: JSON.stringify({
          name: prodName,
          categoryId: prodCategory,
          brand: prodBrand,
          originalPrice: prodOrigPrice,
          salePrice: prodSalePrice,
          stock: prodStock,
          status: prodStatus,
          imageUrl: prodImg,
          description: prodDesc,
          tags: prodTags,
          isVisible: prodVisible,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        alert(data.message);
        clearProductForm();
        fetchAdminProducts();
      } else {
        alert(data.message || 'Lỗi xử lý sản phẩm.');
      }
    } catch {
      alert('Lỗi kết nối.');
    }
  };

  const handleEditProduct = (p: AdminProduct) => {
    setEditingProdId(p.id);
    setProdName(p.name);
    setProdCategory(p.categoryId);
    setProdBrand(p.brand);
    setProdOrigPrice(p.originalPrice.toString());
    setProdSalePrice(p.salePrice.toString());
    setProdStock(p.stock.toString());
    setProdStatus(p.status);
    setProdImg(p.imageUrl);
    setProdDesc(p.description);
    setProdTags(p.tags);
    setProdVisible(p.isVisible);
  };

  const handleDeleteProduct = async (id: string) => {
    if (!confirm('Bạn có chắc chắn muốn xóa sản phẩm này?')) return;
    try {
      const res = await fetch(`${BACKEND_URL}/api/admin/products/${id}`, {
        method: 'DELETE',
        headers: getAdminHeaders(),
      });
      if (res.ok) {
        alert('Xóa thành công!');
        fetchAdminProducts();
      } else {
        const data = await res.json();
        alert(data.message || 'Lỗi xóa sản phẩm.');
      }
    } catch {
      alert('Lỗi kết nối.');
    }
  };

  const handleToggleVisibility = async (id: string, isVisible: boolean) => {
    try {
      const res = await fetch(`${BACKEND_URL}/api/admin/products/${id}`, {
        method: 'PUT',
        headers: getAdminHeaders(),
        body: JSON.stringify({ isVisible }),
      });
      if (res.ok) fetchAdminProducts();
    } catch (err) {
      console.error(err);
    }
  };

  const handleStockIn = async () => {
    if (!stockInQty || parseInt(stockInQty) <= 0) {
      alert('Vui lòng nhập số lượng hợp lệ.');
      return;
    }
    try {
      const res = await fetch(`${BACKEND_URL}/api/admin/products/${stockInModal.productId}/stock-in`, {
        method: 'POST',
        headers: getAdminHeaders(),
        body: JSON.stringify({ quantity: parseInt(stockInQty), note: stockInNote || undefined }),
      });
      const data = await res.json();
      if (res.ok) {
        alert(data.message);
        setStockInModal({ productId: '', productName: '', open: false });
        setStockInQty('');
        setStockInNote('');
        fetchAdminProducts();
      } else {
        alert(data.message || 'Lỗi nhập kho.');
      }
    } catch {
      alert('Lỗi kết nối.');
    }
  };

  return (
    <div>
      <h4 className="text-white text-uppercase fs-6 mb-4 pb-2 border-bottom border-secondary">
        {editingProdId ? 'Cập nhật sản phẩm' : 'Thêm sản phẩm mới'}
      </h4>

      <form onSubmit={handleProductSubmit} className="mb-5 bg-black p-3 rounded border border-secondary">
        <div className="row">
          <div className="col-md-6 mb-3">
            <label className="form-label fs-8 text-secondary">Tên sản phẩm</label>
            <input
              type="text"
              className="form-control bg-dark border-secondary text-white fs-7"
              required
              value={prodName}
              onChange={(e) => setProdName(e.target.value)}
              placeholder="iPhone 16 Pro Max..."
            />
          </div>
          <div className="col-md-3 mb-3">
            <label className="form-label fs-8 text-secondary">Danh mục</label>
            <select
              className="form-select bg-dark border-secondary text-white fs-7"
              required
              value={prodCategory}
              onChange={(e) => setProdCategory(e.target.value)}
            >
              <option value="">Chọn danh mục</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="col-md-3 mb-3">
            <label className="form-label fs-8 text-secondary">Hãng sản xuất</label>
            <input
              type="text"
              className="form-control bg-dark border-secondary text-white fs-7"
              required
              value={prodBrand}
              onChange={(e) => setProdBrand(e.target.value)}
              placeholder="Apple, Samsung..."
            />
          </div>
          <div className="col-md-3 mb-3">
            <label className="form-label fs-8 text-secondary">Giá gốc (VND)</label>
            <input
              type="number"
              className="form-control bg-dark border-secondary text-white fs-7"
              required
              value={prodOrigPrice}
              onChange={(e) => setProdOrigPrice(e.target.value)}
            />
          </div>
          <div className="col-md-3 mb-3">
            <label className="form-label fs-8 text-secondary">Giá khuyến mãi (VND)</label>
            <input
              type="number"
              className="form-control bg-dark border-secondary text-white fs-7"
              required
              value={prodSalePrice}
              onChange={(e) => setProdSalePrice(e.target.value)}
            />
          </div>
          <div className="col-md-3 mb-3">
            <label className="form-label fs-8 text-secondary">Số lượng tồn kho</label>
            <input
              type="number"
              className="form-control bg-dark border-secondary text-white fs-7"
              required
              value={prodStock}
              onChange={(e) => setProdStock(e.target.value)}
            />
          </div>
          <div className="col-md-3 mb-3">
            <label className="form-label fs-8 text-secondary">Phân loại hàng</label>
            <select
              className="form-select bg-dark border-secondary text-white fs-7"
              value={prodStatus}
              onChange={(e) => setProdStatus(e.target.value as ProductStatusType)}
            >
              <option value="NORMAL">Bình thường (NORMAL)</option>
              <option value="HOT">Hàng HOT</option>
              <option value="BEST_SELLER">Bán chạy (BEST_SELLER)</option>
            </select>
          </div>
          <div className="col-md-3 mb-3 d-flex align-items-end" style={{ minHeight: '68px' }}>
            <div className="form-check form-switch mb-2">
              <input
                className="form-check-input"
                type="checkbox"
                id="prodVisibleCheckbox"
                checked={prodVisible}
                onChange={(e) => setProdVisible(e.target.checked)}
              />
              <label className="form-check-label fs-8 text-secondary" htmlFor="prodVisibleCheckbox">
                Hiển thị trên web
              </label>
            </div>
          </div>
          <div className="col-md-6 mb-3">
            <label className="form-label fs-8 text-secondary">URL hình ảnh</label>
            <input
              type="text"
              className="form-control bg-dark border-secondary text-white fs-7"
              required
              value={prodImg}
              onChange={(e) => setProdImg(e.target.value)}
              placeholder="https://images.unsplash.com/..."
            />
          </div>
          <div className="col-md-6 mb-3">
            <label className="form-label fs-8 text-secondary">Tìm kiếm Tags (cách nhau bởi dấu phẩy)</label>
            <input
              type="text"
              className="form-control bg-dark border-secondary text-white fs-7"
              value={prodTags}
              onChange={(e) => setProdTags(e.target.value)}
              placeholder="iphone, flagship, 256gb"
            />
          </div>
          <div className="col-md-12 mb-3">
            <label className="form-label fs-8 text-secondary">Thông số kỹ thuật chi tiết (Cấu hình chuỗi JSON)</label>
            <textarea
              className="form-control bg-dark border-secondary text-white fs-7 font-monospace"
              rows={3}
              value={prodDesc}
              onChange={(e) => setProdDesc(e.target.value)}
              placeholder='{"screen":"6.9 inch","cpu":"A18 Pro","ram":"8 GB","storage":"256 GB","detail":"Chi tiết..."}'
            />
          </div>
        </div>
        <div className="d-flex gap-2">
          <button type="submit" className="btn btn-primary btn-sm px-4">
            {editingProdId ? 'Cập nhật' : 'Thêm mới'}
          </button>
          {editingProdId && (
            <button type="button" onClick={clearProductForm} className="btn btn-outline-secondary btn-sm">
              Hủy
            </button>
          )}
        </div>
      </form>

      <h5 className="text-white text-uppercase fs-6 mb-3">Danh sách sản phẩm hiện tại</h5>
      <div className="table-responsive rounded border border-secondary bg-black" style={{ maxHeight: '400px' }}>
        <table className="table table-dark table-striped align-middle fs-7 m-0">
          <thead>
            <tr>
              <th className="ps-3">Sản phẩm</th>
              <th>Hãng</th>
              <th>Giá bán</th>
              <th>Kho</th>
              <th>Trạng thái</th>
              <th>Hiển thị</th>
              <th className="text-center" style={{ width: '150px' }}>
                Hành động
              </th>
            </tr>
          </thead>
          <tbody>
            {products.map((p) => (
              <tr key={p.id}>
                <td className="ps-3">
                  <div className="d-flex align-items-center gap-2">
                    <img
                      src={p.imageUrl || 'https://placehold.co/600x600/1a1a1a/ffffff?text=TechStore'}
                      width="35"
                      height="35"
                      alt={p.name}
                      className="rounded"
                      style={{ objectFit: 'contain' }}
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = 'https://placehold.co/600x600/1a1a1a/ffffff?text=TechStore';
                      }}
                    />
                    <span className="text-white text-truncate" style={{ maxWidth: '150px' }}>
                      {p.name}
                    </span>
                  </div>
                </td>
                <td>{p.brand}</td>
                <td>{new Intl.NumberFormat('vi-VN').format(p.salePrice)}đ</td>
                <td>
                  {p.stock === 0 ? (
                    p.status === 'HOT' ? (
                      <span className="text-warning fw-bold">CHÁY HÀNG</span>
                    ) : (
                      <span className="text-danger">Hết</span>
                    )
                  ) : (
                    p.stock
                  )}
                </td>
                <td>
                  <span
                    className={`badge ${
                      p.status === 'HOT'
                        ? 'bg-warning text-black'
                        : p.status === 'BEST_SELLER'
                          ? 'bg-success'
                          : 'bg-secondary'
                    }`}
                  >
                    {p.status}
                  </span>
                </td>
                <td>
                  <div className="form-check form-switch">
                    <input
                      className="form-check-input"
                      type="checkbox"
                      checked={p.isVisible}
                      onChange={() => handleToggleVisibility(p.id, !p.isVisible)}
                    />
                  </div>
                </td>
                <td className="text-center">
                  <button onClick={() => handleEditProduct(p)} className="btn btn-link text-primary btn-sm p-0 me-2">
                    Sửa
                  </button>
                  <button
                    onClick={() => setStockInModal({ productId: p.id, productName: p.name, open: true })}
                    className="btn btn-link text-success btn-sm p-0 me-2"
                    title="Nhập kho"
                  >
                    +Kho
                  </button>
                  <button onClick={() => handleDeleteProduct(p.id)} className="btn btn-link text-danger btn-sm p-0">
                    Xóa
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {stockInModal.open && (
        <div className="modal d-block" style={{ background: 'rgba(0,0,0,0.75)', zIndex: 9999 }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content bg-dark border border-secondary text-white">
              <div className="modal-header border-secondary">
                <h5 className="modal-title">📦 Nhập kho sản phẩm</h5>
                <button
                  onClick={() => setStockInModal({ productId: '', productName: '', open: false })}
                  className="btn-close btn-close-white"
                />
              </div>
              <div className="modal-body">
                <p className="text-secondary fs-7 mb-3">
                  Sản phẩm: <strong className="text-white">{stockInModal.productName}</strong>
                </p>
                <div className="mb-3">
                  <label className="form-label fs-8 text-secondary">Số lượng nhập *</label>
                  <input
                    type="number"
                    min="1"
                    className="form-control bg-black border-secondary text-white fs-7"
                    placeholder="Nhập số lượng..."
                    value={stockInQty}
                    onChange={(e) => setStockInQty(e.target.value)}
                  />
                </div>
                <div className="mb-2">
                  <label className="form-label fs-8 text-secondary">Ghi chú (tuỳ chọn)</label>
                  <input
                    type="text"
                    className="form-control bg-black border-secondary text-white fs-7"
                    placeholder="Ví dụ: Nhập từ nhà cung cấp ABC..."
                    value={stockInNote}
                    onChange={(e) => setStockInNote(e.target.value)}
                  />
                </div>
              </div>
              <div className="modal-footer border-secondary">
                <button
                  onClick={() => setStockInModal({ productId: '', productName: '', open: false })}
                  className="btn btn-secondary btn-sm"
                >
                  Hủy
                </button>
                <button onClick={handleStockIn} className="btn btn-success btn-sm px-4">
                  ✅ Xác nhận nhập kho
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
