'use client';

import { useState, useEffect } from 'react';
import { AccountWarranty, BACKEND_URL } from '@/types/account';

export default function AccountWarrantiesTab() {
  const [warranties, setWarranties] = useState<AccountWarranty[]>([]);
  const [warrantiesLoading, setWarrantiesLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const token = localStorage.getItem('token');
      try {
        const res = await fetch(`${BACKEND_URL}/api/warranties/my-warranties`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok && active) {
          setWarranties(await res.json());
        }
      } catch (err) {
        console.error(err);
      } finally {
        if (active) setWarrantiesLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div>
      <h4 className="text-white text-uppercase fs-6 mb-4 pb-2 border-bottom border-secondary">
        Thông tin bảo hành sản phẩm đã mua
      </h4>
      {warrantiesLoading ? (
        <p className="text-secondary fs-7 text-center py-5">Đang tải thông tin bảo hành...</p>
      ) : warranties.length === 0 ? (
        <p className="text-secondary fs-7 text-center py-5">Bạn chưa có sản phẩm nào được kích hoạt bảo hành.</p>
      ) : (
        <div className="table-responsive rounded border border-secondary bg-black">
          <table className="table table-dark table-striped align-middle fs-7 m-0">
            <thead>
              <tr>
                <th className="ps-3">Sản phẩm</th>
                <th>Mã bảo hành</th>
                <th>Thời hạn bảo hành</th>
                <th>Trạng thái</th>
                <th>Ghi chú sửa chữa</th>
              </tr>
            </thead>
            <tbody>
              {warranties.map((w) => (
                <tr key={w.id}>
                  <td className="ps-3">
                    <div className="d-flex align-items-center gap-2">
                      <img
                        src={w.product?.imageUrl || 'https://placehold.co/600x600/1a1a1a/ffffff?text=TechStore'}
                        width="35"
                        height="35"
                        alt={w.product?.name || 'Sản phẩm'}
                        className="rounded"
                        style={{ objectFit: 'contain' }}
                        onError={(e) => {
                          (e.target as HTMLImageElement).src =
                            'https://placehold.co/600x600/1a1a1a/ffffff?text=TechStore';
                        }}
                      />
                      <span className="text-white fw-bold">{w.product?.name}</span>
                    </div>
                  </td>
                  <td className="fw-bold text-primary">{w.warrantyCode}</td>
                  <td>
                    <small className="d-block text-secondary">
                      Kích hoạt: {new Date(w.startDate).toLocaleDateString('vi-VN')}
                    </small>
                    <small className="d-block text-danger fw-bold">
                      Hết hạn: {new Date(w.endDate).toLocaleDateString('vi-VN')}
                    </small>
                  </td>
                  <td>
                    {w.status === 'ACTIVE' && <span className="badge bg-success">Đang hiệu lực</span>}
                    {w.status === 'EXPIRED' && <span className="badge bg-danger">Hết hạn</span>}
                    {w.status === 'CLAIMED' && <span className="badge bg-warning text-black">Đang bảo hành</span>}
                  </td>
                  <td>{w.notes || 'Không có ghi chú.'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
