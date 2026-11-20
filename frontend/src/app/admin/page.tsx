'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Footer from '../../components/Footer';
import Header from '../../components/Header';
import { AdminOrder } from '@/types/admin';
import { BACKEND_URL, getAdminHeaders } from '@/components/admin/adminUtils';
import AdminDashboardTab from '@/components/admin/AdminDashboardTab';
import AdminProductsTab from '@/components/admin/AdminProductsTab';
import AdminOrdersTab from '@/components/admin/AdminOrdersTab';
import AdminUsersTab from '@/components/admin/AdminUsersTab';
import AdminCouponsTab from '@/components/admin/AdminCouponsTab';
import AdminCskhTab from '@/components/admin/AdminCskhTab';
import AdminChatTab from '@/components/admin/AdminChatTab';
import AdminWarrantiesTab from '@/components/admin/AdminWarrantiesTab';
import AdminInventoryTab from '@/components/admin/AdminInventoryTab';

type AdminTab =
  | 'dashboard'
  | 'products'
  | 'orders'
  | 'users'
  | 'coupons'
  | 'cskh'
  | 'chat'
  | 'warranties'
  | 'inventory';

export default function AdminPage() {
  const router = useRouter();
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminInfo, setAdminInfo] = useState<{ fullName: string; email: string } | null>(null);
  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');
  const [orders, setOrders] = useState<AdminOrder[]>([]);

  const fetchAdminOrders = useCallback(async (startDate = '', endDate = '', status = '') => {
    try {
      const params = new URLSearchParams();
      if (startDate) params.append('startDate', startDate);
      if (endDate) params.append('endDate', endDate);
      if (status) params.append('status', status);
      const res = await fetch(`${BACKEND_URL}/api/admin/orders?${params.toString()}`, {
        headers: getAdminHeaders(),
      });
      if (res.ok) {
        const data = await res.json();
        setOrders(Array.isArray(data) ? data : []);
      }
    } catch (e) {
      console.error('Fetch admin orders error:', e);
    }
  }, []);

  useEffect(() => {
    const adminToken = localStorage.getItem('admin_token');
    const adminUser = localStorage.getItem('admin_user');

    if (
      !adminToken ||
      adminToken === 'null' ||
      adminToken === 'undefined' ||
      !adminUser ||
      adminUser === 'null' ||
      adminUser === 'undefined'
    ) {
      router.push('/account');
      return;
    }

    try {
      const parsedUser = JSON.parse(adminUser) as { role?: string; fullName?: string; email?: string };
      if (parsedUser.role !== 'ADMIN') {
        alert('Bạn không có quyền truy cập trang quản trị.');
        router.push('/account');
        return;
      }
      Promise.resolve().then(() => {
        setAdminInfo({ fullName: parsedUser.fullName || 'Admin', email: parsedUser.email || '' });
        setIsAdmin(true);
      });
    } catch {
      router.push('/account');
    }
  }, [router]);

  const handleAdminLogout = () => {
    localStorage.removeItem('admin_token');
    localStorage.removeItem('admin_user');
    router.push('/account');
  };

  if (!isAdmin) {
    return (
      <div className="bg-black text-white min-vh-100 d-flex justify-content-center align-items-center">
        <p className="fs-5">Đang xác thực quyền Admin...</p>
      </div>
    );
  }

  const pendingOrderCount = orders.filter((o) => o.orderStatus === 'PENDING').length;

  const navItems: Array<{ id: AdminTab; label: string; badge?: number }> = [
    { id: 'dashboard', label: '📊 Thống kê doanh thu' },
    { id: 'products', label: '📱 Quản lý sản phẩm (CRUD)' },
    { id: 'orders', label: '📦 Xử lý đơn hàng', badge: pendingOrderCount },
    { id: 'users', label: '👥 Quản lý người dùng' },
    { id: 'coupons', label: '🎟 Mã khuyến mãi (Vouchers)' },
    { id: 'cskh', label: '💬 Duyệt Đánh giá & Hỏi đáp' },
    { id: 'warranties', label: '🛡 Quản lý Bảo hành' },
    { id: 'inventory', label: '📦 Quản lý Kho' },
    { id: 'chat', label: '💬 Chat hỗ trợ trực tuyến' },
  ];

  return (
    <>
      <Header />
      <div className="d-flex justify-content-between align-items-center px-4 py-3 bg-dark border-bottom border-secondary">
        <span className="text-white fw-bold fs-6">
          TECH<span className="text-danger">STORE</span> <span className="text-secondary fs-8">/ Quản trị</span>
        </span>
        <div className="d-flex align-items-center gap-3">
          <span className="text-secondary fs-8">
            Xin chào, <span className="text-white fw-bold">{adminInfo?.fullName || 'Admin'}</span>
          </span>
          <button onClick={handleAdminLogout} className="btn btn-sm btn-outline-danger">
            Đăng xuất
          </button>
        </div>
      </div>

      <div className="bg-black text-white py-5 min-vh-100">
        <div className="container-fluid px-md-5">
          <h2 className="text-uppercase mb-5 pb-2 border-bottom border-secondary">Trang quản trị TechStore</h2>

          <div className="row g-4">
            <div className="col-lg-3">
              <div className="bg-dark p-4 rounded border border-secondary">
                <div className="list-group list-group-flush bg-transparent">
                  {navItems.map((item) => (
                    <button
                      key={item.id}
                      onClick={() => setActiveTab(item.id)}
                      className={`list-group-item list-group-item-action bg-transparent border-0 text-start py-2 fs-7 ${
                        activeTab === item.id ? 'text-primary fw-bold' : 'text-secondary'
                      }`}
                    >
                      {item.label}
                      {item.badge && item.badge > 0 ? (
                        <span className="badge bg-warning text-black ms-2">{item.badge}</span>
                      ) : null}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="col-lg-9">
              <div className="bg-dark p-4 rounded border border-secondary h-100">
                {activeTab === 'dashboard' && (
                  <AdminDashboardTab orders={orders} onOrdersRefresh={() => fetchAdminOrders()} />
                )}
                {activeTab === 'products' && <AdminProductsTab />}
                {activeTab === 'orders' && <AdminOrdersTab orders={orders} onFetchOrders={fetchAdminOrders} />}
                {activeTab === 'users' && <AdminUsersTab />}
                {activeTab === 'coupons' && <AdminCouponsTab />}
                {activeTab === 'cskh' && <AdminCskhTab />}
                {activeTab === 'warranties' && <AdminWarrantiesTab />}
                {activeTab === 'inventory' && <AdminInventoryTab />}
                {activeTab === 'chat' && <AdminChatTab />}
              </div>
            </div>
          </div>
        </div>
      </div>
      <Footer />

      <style jsx>{`
        .btn-xs {
          padding: 2px 8px;
          font-size: 0.7rem;
          border-radius: 4px;
        }
        .btn-xs.w-100 {
          display: block;
        }
        .hover-bg-dark:hover {
          background-color: #1a1a1a !important;
        }
        .max-w-85 {
          max-width: 85%;
        }
      `}</style>
    </>
  );
}
