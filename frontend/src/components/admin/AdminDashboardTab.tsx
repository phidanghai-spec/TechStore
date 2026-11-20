'use client';

import { useState, useEffect, useCallback } from 'react';
import dynamic from 'next/dynamic';
import { AdminOrder, AdminStats } from '@/types/admin';
import { BACKEND_URL, getAdminHeaders } from './adminUtils';

const RevenueChart = dynamic(() => import('../RevenueChart'), {
  ssr: false,
  loading: () => <div className="text-center py-5 text-secondary">Đang tải biểu đồ doanh thu...</div>,
});

const EMPTY_STATS: AdminStats = {
  totalRevenue: 0,
  paymentSplit: { cod: 0, online: 0 },
  statusCounts: { PENDING: 0, APPROVED: 0, SHIPPING: 0, DELIVERED: 0, CANCELLED: 0 },
  chartData: [],
};

interface AdminDashboardTabProps {
  orders: AdminOrder[];
  onOrdersRefresh: () => void;
}

export default function AdminDashboardTab({ orders, onOrdersRefresh }: AdminDashboardTabProps) {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [statsStartDate, setStatsStartDate] = useState('');
  const [statsEndDate, setStatsEndDate] = useState('');

  const fetchStats = useCallback(async (start = statsStartDate, end = statsEndDate) => {
    setStatsLoading(true);
    try {
      const params = new URLSearchParams();
      if (start) params.append('startDate', start);
      if (end) params.append('endDate', end);
      const res = await fetch(`${BACKEND_URL}/api/admin/stats?${params.toString()}`, {
        headers: getAdminHeaders(),
      });
      if (res.ok) {
        setStats(await res.json());
      } else {
        setStats(EMPTY_STATS);
      }
    } catch {
      setStats(EMPTY_STATS);
    } finally {
      setStatsLoading(false);
    }
  }, [statsStartDate, statsEndDate]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const res = await fetch(`${BACKEND_URL}/api/admin/stats`, { headers: getAdminHeaders() });
        if (active) {
          setStats(res.ok ? await res.json() : EMPTY_STATS);
        }
      } catch {
        if (active) setStats(EMPTY_STATS);
      } finally {
        if (active) setStatsLoading(false);
      }
    };
    load();
    onOrdersRefresh();
    return () => {
      active = false;
    };
  }, [onOrdersRefresh]);

  const quickRanges = [
    {
      label: 'Tuần này',
      getDates: () => {
        const now = new Date();
        const day = now.getDay() || 7;
        const mon = new Date(now);
        mon.setDate(now.getDate() - day + 1);
        const sun = new Date(mon);
        sun.setDate(mon.getDate() + 6);
        return { s: mon.toISOString().split('T')[0], e: sun.toISOString().split('T')[0] };
      },
    },
    {
      label: 'Tháng này',
      getDates: () => {
        const now = new Date();
        return {
          s: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`,
          e: now.toISOString().split('T')[0],
        };
      },
    },
    {
      label: 'Quý này',
      getDates: () => {
        const now = new Date();
        const q = Math.floor(now.getMonth() / 3);
        const sm = q * 3;
        const em = sm + 2;
        const lastDay = new Date(now.getFullYear(), em + 1, 0);
        return {
          s: `${now.getFullYear()}-${String(sm + 1).padStart(2, '0')}-01`,
          e: lastDay.toISOString().split('T')[0],
        };
      },
    },
    {
      label: 'Năm này',
      getDates: () => ({
        s: `${new Date().getFullYear()}-01-01`,
        e: new Date().toISOString().split('T')[0],
      }),
    },
  ];

  return (
    <div>
      <h4 className="text-white text-uppercase fs-6 mb-4 pb-2 border-bottom border-secondary">
        Báo cáo doanh thu & Hoạt động
      </h4>

      <div className="d-flex gap-2 mb-3 flex-wrap">
        {quickRanges.map(({ label, getDates }) => (
          <button
            key={label}
            className="btn btn-outline-secondary btn-sm fs-8"
            onClick={() => {
              const { s, e } = getDates();
              setStatsStartDate(s);
              setStatsEndDate(e);
              fetchStats(s, e);
            }}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="d-flex gap-2 mb-4 flex-wrap align-items-end bg-black p-3 rounded border border-secondary">
        <div>
          <label className="form-label fs-8 text-secondary">Từ ngày</label>
          <input
            type="date"
            className="form-control form-control-sm bg-dark border-secondary text-white fs-7"
            value={statsStartDate}
            onChange={(e) => setStatsStartDate(e.target.value)}
          />
        </div>
        <div>
          <label className="form-label fs-8 text-secondary">Đến ngày</label>
          <input
            type="date"
            className="form-control form-control-sm bg-dark border-secondary text-white fs-7"
            value={statsEndDate}
            onChange={(e) => setStatsEndDate(e.target.value)}
          />
        </div>
        <button onClick={() => fetchStats()} className="btn btn-primary btn-sm px-3">
          Lọc thống kê
        </button>
        {(statsStartDate || statsEndDate) && (
          <button
            onClick={() => {
              setStatsStartDate('');
              setStatsEndDate('');
              fetchStats('', '');
            }}
            className="btn btn-outline-secondary btn-sm"
          >
            Bỏ lọc
          </button>
        )}
      </div>

      {statsLoading ? (
        <p className="text-center text-secondary py-5">Đang xử lý dữ liệu thống kê...</p>
      ) : stats ? (
        <>
          <div className="row g-4 mb-5 text-center">
            <div className="col-md-4">
              <div className="bg-black p-3 rounded border border-secondary">
                <span className="text-secondary fs-8 uppercase d-block mb-1">Tổng doanh thu</span>
                <h3 className="text-primary fw-bold m-0">
                  {new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(stats.totalRevenue)}
                </h3>
              </div>
            </div>
            <div className="col-md-4">
              <div className="bg-black p-3 rounded border border-secondary">
                <span className="text-secondary fs-8 uppercase d-block mb-1">COD vs Thanh toán Online</span>
                <h4 className="text-success m-0" style={{ fontSize: '1.1rem' }}>
                  COD: {new Intl.NumberFormat('vi-VN').format(stats.paymentSplit.cod)}đ <br />
                  Online: {new Intl.NumberFormat('vi-VN').format(stats.paymentSplit.online)}đ
                </h4>
              </div>
            </div>
            <div className="col-md-4">
              <div className="bg-black p-3 rounded border border-secondary">
                <span className="text-secondary fs-8 uppercase d-block mb-1">Trạng thái đơn hàng</span>
                <div className="d-flex justify-content-center gap-2 flex-wrap fs-8 text-secondary mt-1">
                  <span>Chờ duyệt: {stats.statusCounts.PENDING || 0}</span> |
                  <span>Đang giao: {stats.statusCounts.SHIPPING || 0}</span> |
                  <span>Đã giao: {stats.statusCounts.DELIVERED || 0}</span>
                </div>
              </div>
            </div>
          </div>

          <h5 className="text-white fs-7 mb-3">Biểu đồ doanh thu theo thời gian</h5>
          <RevenueChart data={stats.chartData} />

          <div className="row g-4 mt-3">
            {[
              { key: 'PENDING', label: '⏳ Đơn chờ duyệt', color: 'warning' },
              { key: 'SHIPPING', label: '🚚 Đơn đang vận chuyển', color: 'primary' },
              { key: 'DELIVERED', label: '📦 Đơn đã giao thành công', color: 'success' },
            ].map(({ key, label, color }) => {
              const filtered = orders.filter((o) => o.orderStatus === key);
              const statusTotalMoney = filtered.reduce((sum, o) => sum + (o.totalAmount || 0), 0);
              const formattedMoney = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(
                statusTotalMoney
              );
              return (
                <div key={key} className="col-lg-4">
                  <div className="bg-black p-3 rounded border border-secondary h-100">
                    <h6 className={`text-${color} mb-1 fs-7 fw-bold`}>
                      {label} ({filtered.length} đơn)
                    </h6>
                    <div className="text-white fw-bold mb-3 fs-8">
                      Tổng tiền: <span className={`text-${color}`}>{formattedMoney}</span>
                    </div>
                    {filtered.length === 0 ? (
                      <p className="text-secondary fs-8 text-center py-3">Không có đơn nào</p>
                    ) : (
                      <div className="d-flex flex-column gap-2" style={{ maxHeight: '350px', overflowY: 'auto' }}>
                        {filtered.map((o) => (
                          <div
                            key={o.id}
                            className="p-2 rounded border border-secondary border-opacity-25"
                            style={{ background: '#111', fontSize: '0.72rem' }}
                          >
                            <div className="d-flex justify-content-between mb-1">
                              <strong className="text-white">#{o.id.substring(0, 8).toUpperCase()}</strong>
                              <span className="text-secondary">{new Date(o.createdAt).toLocaleDateString('vi-VN')}</span>
                            </div>
                            <div className="text-secondary mb-1">{o.user?.fullName || o.customerName}</div>

                            {Array.isArray(o.items) && o.items.length > 0 && (
                              <div className="my-1 border-top border-bottom border-dark py-1">
                                {o.items.slice(0, 2).map((item, idx) => (
                                  <div key={idx} className="d-flex align-items-center my-1" style={{ fontSize: '0.7rem' }}>
                                    <img
                                      src={item.product?.imageUrl || 'https://placehold.co/32x32/1a1a1a/ffffff?text=SP'}
                                      width="32"
                                      height="32"
                                      alt={item.product?.name || 'Sản phẩm'}
                                      className="rounded me-2 flex-shrink-0 border border-secondary"
                                      style={{ objectFit: 'contain', backgroundColor: '#000' }}
                                      onError={(e) => {
                                        (e.target as HTMLImageElement).src =
                                          'https://placehold.co/32x32/1a1a1a/ffffff?text=SP';
                                      }}
                                    />
                                    <div className="text-white text-truncate flex-grow-1" style={{ minWidth: 0 }}>
                                      {item.product?.name || 'Sản phẩm'}
                                    </div>
                                    <span className="text-secondary ms-2 flex-shrink-0">x{item.quantity}</span>
                                  </div>
                                ))}
                                {o.items.length > 2 && (
                                  <div className="text-secondary fs-8 fst-italic ms-1 mt-1">
                                    + {o.items.length - 2} sản phẩm khác
                                  </div>
                                )}
                              </div>
                            )}

                            <div className="text-primary fw-bold mt-1">
                              {new Intl.NumberFormat('vi-VN').format(o.totalAmount)}đ
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <p>Lỗi tải dữ liệu.</p>
      )}
    </div>
  );
}
