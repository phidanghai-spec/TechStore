'use client';

import { useState } from 'react';
import { AccountUser, BACKEND_URL } from '@/types/account';

interface AccountProfileTabProps {
  user: AccountUser | null;
  onUserUpdated: (user: AccountUser) => void;
}

export default function AccountProfileTab({ user, onUserUpdated }: AccountProfileTabProps) {
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [address, setAddress] = useState(user?.address || '');
  const [address2, setAddress2] = useState(user?.address2 || '');
  const [bankAccount, setBankAccount] = useState(user?.bankAccount || '');
  const [dob, setDob] = useState(user?.dob ? user.dob.substring(0, 10) : '');
  const [profileSuccess, setProfileSuccess] = useState('');
  const [profileError, setProfileError] = useState('');

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError('');
    setProfileSuccess('');

    const birthDate = new Date(dob);
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }

    if (age < 16) {
      setProfileError('Bạn phải từ 16 tuổi trở lên để cập nhật thông tin cá nhân');
      return;
    }
    if (age > 100 || birthDate > today) {
      setProfileError('Năm sinh không hợp lệ');
      return;
    }

    const token = localStorage.getItem('token');
    try {
      const res = await fetch(`${BACKEND_URL}/api/auth/profile`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ fullName, phone, address, address2, bankAccount, dob }),
      });

      const data = await res.json();
      if (res.ok) {
        const updatedUser = data.user as AccountUser;
        localStorage.setItem('user', JSON.stringify(updatedUser));
        onUserUpdated(updatedUser);
        setProfileSuccess('Cập nhật thông tin tài khoản thành công!');
        window.dispatchEvent(new Event('user-logged-in'));
      } else {
        setProfileError(data.message || 'Lỗi cập nhật thông tin.');
      }
    } catch {
      setProfileError('Không thể lưu thông tin. Lỗi kết nối.');
    }
  };

  return (
    <div>
      <h4 className="text-white text-uppercase fs-6 mb-4 pb-2 border-bottom border-secondary">
        Thông tin cá nhân của bạn
      </h4>
      {profileSuccess && <div className="alert alert-success py-2 fs-7">{profileSuccess}</div>}
      {profileError && <div className="alert alert-danger py-2 fs-7">{profileError}</div>}

      <form onSubmit={handleUpdateProfile} className="max-w-600">
        <div className="mb-3">
          <label className="form-label fs-7 text-secondary">Địa chỉ Email (Không thể thay đổi)</label>
          <input
            type="email"
            className="form-control bg-black border-secondary text-secondary fs-7"
            disabled
            value={user?.email || ''}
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
          <label className="form-label fs-7 text-secondary">Địa chỉ giao hàng 1 (Chính)</label>
          <input
            type="text"
            className="form-control bg-black border-secondary text-white fs-7"
            required
            value={address}
            onChange={(e) => setAddress(e.target.value)}
          />
        </div>
        <div className="mb-3">
          <label className="form-label fs-7 text-secondary">Địa chỉ giao hàng 2 (Phụ)</label>
          <input
            type="text"
            className="form-control bg-black border-secondary text-white fs-7"
            value={address2}
            onChange={(e) => setAddress2(e.target.value)}
            placeholder="Nhập địa chỉ giao hàng dự phòng..."
          />
        </div>
        <div className="mb-3">
          <label className="form-label fs-7 text-secondary">Thông tin tài khoản ngân hàng (Không bắt buộc)</label>
          <input
            type="text"
            className="form-control bg-black border-secondary text-white fs-7"
            value={bankAccount}
            onChange={(e) => setBankAccount(e.target.value)}
            placeholder="Ví dụ: MB Bank - 123456789 - NGUYEN VAN A"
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
            max={new Date(new Date().getFullYear() - 16, new Date().getMonth(), new Date().getDate()).toLocaleDateString(
              'sv-SE'
            )}
            min="1924-01-01"
          />
        </div>
        <button type="submit" className="btn btn-primary btn-sm px-4 py-2">
          Lưu thay đổi
        </button>
      </form>
    </div>
  );
}
