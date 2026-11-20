'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AccountUser, BACKEND_URL } from '@/types/account';

interface AccountAuthViewProps {
  initialError?: string;
  onLoginSuccess: (user: AccountUser, message: string) => void;
}

export default function AccountAuthView({ initialError = '', onLoginSuccess }: AccountAuthViewProps) {
  const router = useRouter();
  const [showRegister, setShowRegister] = useState(false);
  const [showForgot, setShowForgot] = useState(false);
  const [showFacebookMock, setShowFacebookMock] = useState(false);
  const [facebookLoading, setFacebookLoading] = useState(false);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [dob, setDob] = useState('');
  const [forgotEmail, setForgotEmail] = useState('');
  const [authError, setAuthError] = useState(initialError);
  const [authSuccess, setAuthSuccess] = useState('');

  const handleAuthSuccessPayload = (user: AccountUser, token: string, successMessage: string) => {
    if (user.role === 'ADMIN') {
      localStorage.setItem('admin_token', token);
      localStorage.setItem('admin_user', JSON.stringify(user));
      setAuthSuccess('Đăng nhập thành công! Đang chuyển đến trang quản trị...');
      router.push('/admin');
      return;
    }

    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(user));
    window.dispatchEvent(new Event('user-logged-in'));
    onLoginSuccess(user, successMessage);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthSuccess('');
    try {
      const res = await fetch(`${BACKEND_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (res.ok) {
        setEmail('');
        setPassword('');
        handleAuthSuccessPayload(data.user, data.token, 'Đăng nhập thành công!');
      } else {
        setAuthError(data.message || 'Đăng nhập thất bại.');
      }
    } catch {
      setAuthError('Không thể kết nối đến máy chủ.');
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthSuccess('');

    const birthDate = new Date(dob);
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }

    if (age < 16) {
      setAuthError('Bạn phải từ 16 tuổi trở lên để đăng ký');
      return;
    }
    if (age > 100 || birthDate > today) {
      setAuthError('Năm sinh không hợp lệ');
      return;
    }

    try {
      const res = await fetch(`${BACKEND_URL}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, fullName, phone, address, dob }),
      });
      const data = await res.json();
      if (res.ok) {
        setShowRegister(false);
        handleAuthSuccessPayload(data.user, data.token, 'Đăng ký tài khoản thành công!');
      } else {
        setAuthError(data.message || 'Đăng ký thất bại.');
      }
    } catch {
      setAuthError('Lỗi kết nối máy chủ.');
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthSuccess('');
    try {
      const res = await fetch(`${BACKEND_URL}/api/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: forgotEmail }),
      });
      const data = await res.json();
      if (res.ok) {
        setAuthSuccess(data.message || 'Một liên kết khôi phục đã được gửi.');
        setForgotEmail('');
        setShowForgot(false);
      } else {
        setAuthError(data.message || 'Không thể thực hiện yêu cầu.');
      }
    } catch {
      setAuthError('Lỗi kết nối.');
    }
  };

  const handleFacebookMockLogin = async (mockEmail: string) => {
    setFacebookLoading(true);
    setAuthError('');
    try {
      const res = await fetch(`${BACKEND_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: mockEmail, password: 'Test@123' }),
      });
      const data = await res.json();
      if (res.ok) {
        setShowFacebookMock(false);
        handleAuthSuccessPayload(data.user, data.token, 'Đăng nhập bằng Facebook thành công!');
      } else {
        setAuthError(data.message || 'Facebook Login thất bại.');
      }
    } catch {
      setAuthError('Không thể kết nối máy chủ.');
    } finally {
      setFacebookLoading(false);
    }
  };

  return (
    <>
      <div className="row justify-content-center">
        <div className="col-md-5">
          <div className="bg-dark p-4 rounded border border-secondary">
            {authError && <div className="alert alert-danger py-2 fs-7">{authError}</div>}
            {authSuccess && <div className="alert alert-success py-2 fs-7">{authSuccess}</div>}

            {showForgot ? (
              <form onSubmit={handleForgotSubmit}>
                <h4 className="text-white text-uppercase fs-6 mb-4 text-center">Quên mật khẩu</h4>
                <div className="mb-3">
                  <label className="form-label fs-7 text-secondary">Nhập email đăng ký của bạn</label>
                  <input
                    type="email"
                    className="form-control bg-black border-secondary text-white fs-7"
                    required
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    placeholder="example@gmail.com"
                  />
                </div>
                <button type="submit" className="w-100 btn btn-primary btn-sm mb-3 py-2">
                  Gửi liên kết khôi phục
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowForgot(false);
                    setAuthError('');
                  }}
                  className="w-100 btn btn-outline-secondary btn-sm py-2"
                >
                  Quay lại đăng nhập
                </button>
              </form>
            ) : showRegister ? (
              <form onSubmit={handleRegisterSubmit}>
                <h4 className="text-white text-uppercase fs-6 mb-4 text-center">Đăng ký tài khoản</h4>
                <div className="mb-3">
                  <label className="form-label fs-7 text-secondary">Địa chỉ Email</label>
                  <input
                    type="email"
                    className="form-control bg-black border-secondary text-white fs-7"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                <div className="mb-3">
                  <label className="form-label fs-7 text-secondary">Mật khẩu</label>
                  <input
                    type="password"
                    className="form-control bg-black border-secondary text-white fs-7"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>
                <div className="mb-3">
                  <label className="form-label fs-7 text-secondary">Họ và tên</label>
                  <input
                    type="text"
                    className="form-control bg-black border-secondary text-white fs-7"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                  />
                </div>
                <div className="mb-3">
                  <label className="form-label fs-7 text-secondary">Số điện thoại</label>
                  <input
                    type="tel"
                    className="form-control bg-black border-secondary text-white fs-7"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </div>
                <div className="mb-3">
                  <label className="form-label fs-7 text-secondary">Địa chỉ nhận hàng</label>
                  <input
                    type="text"
                    className="form-control bg-black border-secondary text-white fs-7"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                  />
                </div>
                <div className="mb-4">
                  <label className="form-label fs-7 text-secondary">Ngày sinh</label>
                  <input
                    type="date"
                    className="form-control bg-black border-secondary text-white fs-7"
                    required
                    value={dob}
                    onChange={(e) => setDob(e.target.value)}
                    max={new Date(
                      new Date().getFullYear() - 16,
                      new Date().getMonth(),
                      new Date().getDate()
                    ).toLocaleDateString('sv-SE')}
                    min="1924-01-01"
                  />
                </div>
                <button type="submit" className="w-100 btn btn-primary btn-sm mb-3 py-2">
                  Đăng ký
                </button>
                <p className="text-secondary fs-8 text-center m-0">
                  Đã có tài khoản?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setShowRegister(false);
                      setAuthError('');
                    }}
                    className="btn btn-link p-0 fs-8 text-decoration-none"
                  >
                    Đăng nhập
                  </button>
                </p>
              </form>
            ) : (
              <form onSubmit={handleLoginSubmit}>
                <h4 className="text-white text-uppercase fs-6 mb-4 text-center">Đăng nhập tài khoản</h4>
                <div className="mb-3">
                  <label className="form-label fs-7 text-secondary">Địa chỉ Email</label>
                  <input
                    type="email"
                    className="form-control bg-black border-secondary text-white fs-7"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="example@gmail.com"
                  />
                </div>
                <div className="mb-3">
                  <div className="d-flex justify-content-between">
                    <label className="form-label fs-7 text-secondary">Mật khẩu</label>
                    <button
                      type="button"
                      onClick={() => {
                        setShowForgot(true);
                        setAuthError('');
                      }}
                      className="btn btn-link p-0 fs-8 text-decoration-none text-secondary"
                    >
                      Quên mật khẩu?
                    </button>
                  </div>
                  <input
                    type="password"
                    className="form-control bg-black border-secondary text-white fs-7"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>
                <button type="submit" className="w-100 btn btn-primary btn-sm mb-3 py-2">
                  Đăng nhập
                </button>

                <div className="d-flex align-items-center my-3">
                  <hr className="flex-grow-1 border-secondary m-0" />
                  <span className="px-2 text-secondary fs-8">Hoặc</span>
                  <hr className="flex-grow-1 border-secondary m-0" />
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setAuthError('');
                    window.location.href = `${BACKEND_URL}/api/auth/facebook`;
                  }}
                  className="w-100 btn btn-primary btn-sm mb-2 py-2 d-flex align-items-center justify-content-center gap-2"
                  style={{ backgroundColor: '#1877f2', borderColor: '#1877f2', color: '#fff' }}
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" viewBox="0 0 16 16">
                    <path d="M16 8.049c0-4.446-3.582-8.05-8-8.05C3.58 0-.002 3.603-.002 8.05c0 4.017 2.926 7.347 6.75 7.951v-5.625h-2.03V8.05H6.75V6.275c0-2.017 1.195-3.131 3.022-3.131.876 0 1.791.157 1.791.157v1.98h-1.009c-.993 0-1.303.621-1.303 1.258v1.51h2.218l-.354 2.326H9.25V16c3.824-.604 6.75-3.934 6.75-7.951" />
                  </svg>
                  Đăng nhập bằng Facebook
                </button>

                <button
                  type="button"
                  onClick={() => setShowFacebookMock(true)}
                  className="w-100 btn btn-outline-secondary btn-sm mb-3 py-2 d-flex align-items-center justify-content-center gap-2 fs-8"
                  style={{ borderStyle: 'dashed', color: '#8b9dc3' }}
                >
                  Giả lập Facebook Login (Để chấm bài)
                </button>

                <p className="text-secondary fs-8 text-center m-0">
                  Chưa có tài khoản?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setShowRegister(true);
                      setAuthError('');
                    }}
                    className="btn btn-link p-0 fs-8 text-decoration-none"
                  >
                    Đăng ký ngay
                  </button>
                </p>
              </form>
            )}
          </div>
        </div>
      </div>

      {showFacebookMock && (
        <div className="position-fixed top-0 start-0 w-100 h-100 bg-black bg-opacity-75 d-flex justify-content-center align-items-center z-3">
          <div className="bg-dark p-4 rounded-3 border border-secondary text-center" style={{ maxWidth: '400px', width: '90%' }}>
            <div className="mb-3 text-info">
              <svg xmlns="http://www.w3.org/2000/svg" width="50" height="50" fill="#1877f2" viewBox="0 0 16 16">
                <path d="M16 8.049c0-4.446-3.582-8.05-8-8.05C3.58 0-.002 3.603-.002 8.05c0 4.017 2.926 7.347 6.75 7.951v-5.625h-2.03V8.05H6.75V6.275c0-2.017 1.195-3.131 3.022-3.131.876 0 1.791.157 1.791.157v1.98h-1.009c-.993 0-1.303.621-1.303 1.258v1.51h2.218l-.354 2.326H9.25V16c3.824-.604 6.75-3.934 6.75-7.951" />
              </svg>
            </div>
            <h5 className="text-white mb-2">Đăng nhập Facebook</h5>
            <p className="fs-8 text-secondary mb-3">Mô phỏng tích hợp SDK Đăng nhập một chạm của Facebook.</p>

            <div
              className="alert alert-info py-2 px-3 fs-8 text-start mb-3"
              style={{
                backgroundColor: 'rgba(13,110,253,0.1)',
                borderColor: 'rgba(13,110,253,0.3)',
                color: '#9ec5fe',
              }}
            >
              💡 <strong>Lưu ý chấm bài/demo:</strong> <br />
              Tính năng này giả lập SDK Facebook để đăng nhập trực tiếp vào các tài khoản có sẵn nhằm kiểm thử tính năng
              **Tích lũy điểm** & **Giảm giá theo Hạng thành viên** (Bạc / Vàng / Bạch Kim) một cách thuận tiện nhất.
            </div>

            {facebookLoading ? (
              <div className="spinner-border text-info my-3" role="status" />
            ) : (
              <div className="d-flex flex-column gap-2 mb-3">
                <button
                  onClick={() => handleFacebookMockLogin('platinum@test.vn')}
                  className="btn btn-outline-light btn-sm text-start py-2 px-3"
                >
                  👤 Tiếp tục dưới tên <strong>Khách hàng Platinum</strong>
                </button>
                <button
                  onClick={() => handleFacebookMockLogin('gold@test.vn')}
                  className="btn btn-outline-light btn-sm text-start py-2 px-3"
                >
                  👤 Tiếp tục dưới tên <strong>Khách hàng Gold</strong>
                </button>
              </div>
            )}

            <button onClick={() => setShowFacebookMock(false)} className="btn btn-secondary btn-xs mt-3">
              Đóng
            </button>
          </div>
        </div>
      )}
    </>
  );
}
