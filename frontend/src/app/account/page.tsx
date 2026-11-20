'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';
import Header from '../../components/Header';
import Footer from '../../components/Footer';
import { AccountUser } from '@/types/account';
import AccountAuthView from '@/components/account/AccountAuthView';
import AccountProfileTab from '@/components/account/AccountProfileTab';
import AccountOrdersTab from '@/components/account/AccountOrdersTab';
import AccountWarrantiesTab from '@/components/account/AccountWarrantiesTab';
import {
  AccountLoyaltyTab,
  AccountVouchersTab,
  AccountSecurityTab,
} from '@/components/account/AccountLoyaltyVouchersSecurity';

const ChatWidget = dynamic(() => import('../../components/ChatWidget'), { ssr: false });

type AccountTab = 'profile' | 'orders' | 'loyalty' | 'security' | 'warranties' | 'vouchers';

export default function AccountPage() {
  const router = useRouter();
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [user, setUser] = useState<AccountUser | null>(null);
  const [activeTab, setActiveTab] = useState<AccountTab>('profile');
  const [initialAuthError, setInitialAuthError] = useState('');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const urlParams = new URLSearchParams(window.location.search);
      const tokenParam = urlParams.get('token');
      const userParam = urlParams.get('user');
      const errorParam = urlParams.get('error');

      if (errorParam) {
        Promise.resolve().then(() => setInitialAuthError(decodeURIComponent(errorParam)));
        const cleanUrl = window.location.protocol + '//' + window.location.host + window.location.pathname;
        window.history.replaceState({ path: cleanUrl }, '', cleanUrl);
      } else if (tokenParam && userParam) {
        try {
          const decodedUser = decodeURIComponent(userParam);
          const parsed = JSON.parse(decodedUser) as AccountUser;
          if (parsed.role === 'ADMIN') {
            localStorage.setItem('admin_token', tokenParam);
            localStorage.setItem('admin_user', decodedUser);
            window.location.href = window.location.protocol + '//' + window.location.host + '/admin';
            return;
          }
          localStorage.setItem('token', tokenParam);
          localStorage.setItem('user', decodedUser);
          Promise.resolve().then(() => {
            setUser(parsed);
            setIsLoggedIn(true);
            window.dispatchEvent(new Event('user-logged-in'));
          });
          const cleanUrl = window.location.protocol + '//' + window.location.host + window.location.pathname;
          window.history.replaceState({ path: cleanUrl }, '', cleanUrl);
          return;
        } catch (e) {
          console.error('Error handling Facebook redirect parameters:', e);
          Promise.resolve().then(() => setInitialAuthError('Không thể xử lý thông tin đăng nhập từ Facebook.'));
        }
      }
    }

    const token = localStorage.getItem('token');
    const storedUser = localStorage.getItem('user');
    if (token && storedUser) {
      try {
        const parsed = JSON.parse(storedUser) as AccountUser;
        Promise.resolve().then(() => {
          setUser(parsed);
          setIsLoggedIn(true);
        });
      } catch {
        Promise.resolve().then(() => setIsLoggedIn(false));
      }
    }
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setIsLoggedIn(false);
    setUser(null);
    window.dispatchEvent(new Event('user-logged-in'));
    router.push('/');
  };

  return (
    <>
      <Header />
      <div className="bg-black text-white py-5 min-vh-75">
        <div className="container-fluid px-md-5">
          {!isLoggedIn ? (
            <AccountAuthView
              initialError={initialAuthError}
              onLoginSuccess={(loggedUser) => {
                setUser(loggedUser);
                setIsLoggedIn(true);
              }}
            />
          ) : (
            <div className="row g-4">
              <div className="col-lg-3">
                <div className="bg-dark p-4 rounded border border-secondary">
                  <div className="text-center mb-4 pb-3 border-bottom border-secondary">
                    <div
                      className="bg-primary text-white d-inline-flex justify-content-center align-items-center rounded-circle mb-2"
                      style={{ width: '60px', height: '60px', fontSize: '1.5rem', fontWeight: 'bold' }}
                    >
                      {user?.fullName?.charAt(0).toUpperCase()}
                    </div>
                    <h6 className="m-0 text-white fw-bold">{user?.fullName}</h6>
                    <span className="badge bg-secondary fs-9 mt-1 uppercase">
                      {user?.role === 'ADMIN' ? 'Quản trị viên' : 'Khách hàng'}
                    </span>
                  </div>

                  <div className="list-group list-group-flush bg-transparent">
                    <button
                      onClick={() => setActiveTab('profile')}
                      className={`list-group-item list-group-item-action bg-transparent border-0 text-start py-2 fs-7 ${
                        activeTab === 'profile' ? 'text-primary fw-bold' : 'text-secondary'
                      }`}
                    >
                      👤 Thông tin cá nhân
                    </button>
                    {user?.role !== 'ADMIN' && (
                      <>
                        <button
                          onClick={() => setActiveTab('orders')}
                          className={`list-group-item list-group-item-action bg-transparent border-0 text-start py-2 fs-7 ${
                            activeTab === 'orders' ? 'text-primary fw-bold' : 'text-secondary'
                          }`}
                        >
                          📦 Lịch sử mua hàng
                        </button>
                        <button
                          onClick={() => setActiveTab('warranties')}
                          className={`list-group-item list-group-item-action bg-transparent border-0 text-start py-2 fs-7 ${
                            activeTab === 'warranties' ? 'text-primary fw-bold' : 'text-secondary'
                          }`}
                        >
                          🛡 Bảo hành sản phẩm
                        </button>
                        <button
                          onClick={() => setActiveTab('loyalty')}
                          className={`list-group-item list-group-item-action bg-transparent border-0 text-start py-2 fs-7 ${
                            activeTab === 'loyalty' ? 'text-primary fw-bold' : 'text-secondary'
                          }`}
                        >
                          💎 Khách hàng thân thiết
                        </button>
                        <button
                          onClick={() => setActiveTab('vouchers')}
                          className={`list-group-item list-group-item-action bg-transparent border-0 text-start py-2 fs-7 ${
                            activeTab === 'vouchers' ? 'text-primary fw-bold' : 'text-secondary'
                          }`}
                        >
                          🎟️ Voucher của tôi
                        </button>
                      </>
                    )}
                    <button
                      onClick={() => setActiveTab('security')}
                      className={`list-group-item list-group-item-action bg-transparent border-0 text-start py-2 fs-7 ${
                        activeTab === 'security' ? 'text-primary fw-bold' : 'text-secondary'
                      }`}
                    >
                      🔑 Đổi mật khẩu / Bảo mật
                    </button>
                    <button
                      onClick={handleLogout}
                      className="list-group-item list-group-item-action bg-transparent border-0 text-start py-2 fs-7 text-danger mt-3"
                    >
                      🚪 Đăng xuất
                    </button>
                  </div>
                </div>
              </div>

              <div className="col-lg-9">
                <div className="bg-dark p-4 rounded border border-secondary h-100">
                  {activeTab === 'profile' && <AccountProfileTab user={user} onUserUpdated={setUser} />}
                  {activeTab === 'orders' && <AccountOrdersTab />}
                  {activeTab === 'loyalty' && <AccountLoyaltyTab user={user} />}
                  {activeTab === 'security' && <AccountSecurityTab />}
                  {activeTab === 'warranties' && <AccountWarrantiesTab />}
                  {activeTab === 'vouchers' && <AccountVouchersTab user={user} />}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <ChatWidget />
      <Footer />

      <style jsx>{`
        .max-w-600 {
          max-width: 600px;
        }
        .max-h-300 {
          max-height: 300px;
        }
        .shadow-text {
          text-shadow: 0 1px 1px rgba(255, 255, 255, 0.3);
        }
      `}</style>
    </>
  );
}
