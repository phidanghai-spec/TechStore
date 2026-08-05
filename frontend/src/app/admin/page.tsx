'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { io, Socket } from 'socket.io-client';
import Footer from '../../components/Footer';
import Header from '../../components/Header';
import dynamic from 'next/dynamic';

const RevenueChart = dynamic(() => import('../../components/RevenueChart'), {
  ssr: false,
  loading: () => <div className="text-center py-5 text-secondary">Đang tải biểu đồ doanh thu...</div>
});

const BACKEND_URL = process.env.NEXT_PUBLIC_API_URL || 'https://techstore-backend-l1zs.onrender.com';
const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL || BACKEND_URL;

const formatDate = (dateStr: string) => {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '-';
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');
  return `${day}/${month}/${year} ${hours}:${minutes}`;
};

export default function AdminPage() {
  const router = useRouter();
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminInfo, setAdminInfo] = useState<{ fullName: string; email: string } | null>(null);
  // Trigger Vercel rebuild for admin warranty management
  const [activeTab, setActiveTab] = useState<'dashboard' | 'products' | 'orders' | 'users' | 'coupons' | 'cskh' | 'chat' | 'warranties' | 'inventory'>('dashboard');

  // Dashboard Stats State
  const [stats, setStats] = useState<any>(null);
  const [statsLoading, setStatsLoading] = useState(true);

  // Products CRUD State
  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [prodName, setProdName] = useState('');
  const [prodCategory, setProdCategory] = useState('');
  const [prodBrand, setProdBrand] = useState('');
  const [prodOrigPrice, setProdOrigPrice] = useState('');
  const [prodSalePrice, setProdSalePrice] = useState('');
  const [prodStock, setProdStock] = useState('');
  const [prodStatus, setProdStatus] = useState<'HOT' | 'BEST_SELLER' | 'NORMAL'>('NORMAL');
  const [prodImg, setProdImg] = useState('');
  const [prodDesc, setProdDesc] = useState('');
  const [prodTags, setProdTags] = useState('');
  const [editingProdId, setEditingProdId] = useState<string | null>(null);

  // Orders State
  const [orders, setOrders] = useState<any[]>([]);
  const [deliveryStaffName, setDeliveryStaffName] = useState('');
  const [assigningOrderId, setAssigningOrderId] = useState<string | null>(null);

  // Admin modal hủy đơn
  const [adminCancelModal, setAdminCancelModal] = useState<{ orderId: string; open: boolean }>({ orderId: '', open: false });
  const [adminCancelReason, setAdminCancelReason] = useState('');

  // Modal nhập kho
  const [stockInModal, setStockInModal] = useState<{ productId: string; productName: string; open: boolean }>({ productId: '', productName: '', open: false });
  const [stockInQty, setStockInQty] = useState('');
  const [stockInNote, setStockInNote] = useState('');

  // Dashboard Filter State
  const [statsStartDate, setStatsStartDate] = useState('');
  const [statsEndDate, setStatsEndDate] = useState('');


  const [warrantyFilterStatus, setWarrantyFilterStatus] = useState('');
  const [warrantySearchQuery, setWarrantySearchQuery] = useState('');
  const [updatingWarrantyId, setUpdatingWarrantyId] = useState<string | null>(null);
  const [newWarrantyStatus, setNewWarrantyStatus] = useState<'RECEIVED' | 'PROCESSING' | 'COMPLETED' | 'REJECTED'>('RECEIVED');
  const [newWarrantyResolution, setNewWarrantyResolution] = useState('');

  // Stock Movement History State
  const [stockMovements, setStockMovements] = useState<any[]>([]);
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
  const [invPage, setInvPage] = useState(1);
  const [invTotalPages, setInvTotalPages] = useState(1);
  const [invLoading, setInvLoading] = useState(false);



  // Orders Filter State
  const [orderStartDate, setOrderStartDate] = useState('');
  const [orderEndDate, setOrderEndDate] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState('');

  // Product Visibility State
  const [prodVisible, setProdVisible] = useState(true);

  // Users State
  const [users, setUsers] = useState<any[]>([]);

  // Coupons State
  const [coupons, setCoupons] = useState<any[]>([]);
  const [cpCode, setCpCode] = useState('');
  const [cpType, setCpType] = useState<'PERCENTAGE' | 'FIXED'>('PERCENTAGE');
  const [cpValue, setCpValue] = useState('');
  const [cpMinOrderAmount, setCpMinOrderAmount] = useState('');
  const [cpMaxUsage, setCpMaxUsage] = useState('');
  const [cpExpiry, setCpExpiry] = useState('');
  const [cpIsActive, setCpIsActive] = useState(true);
  const [cpTargetRank, setCpTargetRank] = useState('ALL');
  const [editingCouponId, setEditingCouponId] = useState<string | null>(null);

  // CSKH (Reviews & QnA) State
  const [reviews, setReviews] = useState<any[]>([]);
  const [qnas, setQnas] = useState<any[]>([]);
  const [qnaAnswerText, setQnaAnswerText] = useState('');
  const [answeringQnaId, setAnsweringQnaId] = useState<string | null>(null);

  // Admin Chat State
  const [conversations, setConversations] = useState<any[]>([]);
  const [activeCustomerId, setActiveCustomerId] = useState<string | null>(null);
  const activeCustomerIdRef = useRef<string | null>(null); // Ref để không bị stale closure trong socket listener
  const [chatMessages, setChatMessages] = useState<any[]>([]);
  const [adminChatInput, setAdminChatInput] = useState('');
  const [isCustomerTyping, setIsCustomerTyping] = useState(false);
  const socketRef = useRef<Socket | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // Test Email State
  const [testEmailAddr, setTestEmailAddr] = useState('danghaiphi@gmail.com');
  const [testEmailLoading, setTestEmailLoading] = useState(false);
  const [testEmailResult, setTestEmailResult] = useState<{ success: boolean; message: string } | null>(null);
  const [showTestEmailModal, setShowTestEmailModal] = useState(false);

  const handleSendTestEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testEmailAddr.trim()) return;
    setTestEmailLoading(true);
    setTestEmailResult(null);

    try {
      const res = await fetch(`${BACKEND_URL}/api/auth/test-email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: testEmailAddr.trim() })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setTestEmailResult({ success: true, message: data.message });
      } else {
        setTestEmailResult({ success: false, message: data.message || data.error || 'Lỗi gửi email.' });
      }
    } catch (err: any) {
      setTestEmailResult({ success: false, message: 'Lỗi kết nối máy chủ.' });
    } finally {
      setTestEmailLoading(false);
    }
  };

  // Xác thực quyền Admin khi mở trang Quản trị (CHỈ dùng admin_token và admin_user)
  useEffect(() => {
    const adminToken = localStorage.getItem('admin_token');
    const adminUser = localStorage.getItem('admin_user');

    if (!adminToken || adminToken === 'null' || adminToken === 'undefined' || !adminUser || adminUser === 'null' || adminUser === 'undefined') {
      router.push('/account');
      return;
    }

    try {
      const parsedUser = JSON.parse(adminUser);
      if (parsedUser.role !== 'ADMIN') {
        alert('Bạn không có quyền truy cập trang quản trị.');
        router.push('/account');
      } else {
        setAdminInfo({ fullName: parsedUser.fullName, email: parsedUser.email });
        setIsAdmin(true);
      }
    } catch (e) {
      router.push('/account');
    }
  }, []);

  // Fetch data based on active tab
  useEffect(() => {
    if (!isAdmin) return;

    if (activeTab === 'dashboard') { fetchStats(); fetchAdminOrders(); }
    if (activeTab === 'products') { fetchAdminProducts(); fetchCats(); }
    if (activeTab === 'orders') fetchAdminOrders();
    if (activeTab === 'users') fetchAdminUsers();
    if (activeTab === 'coupons') fetchAdminCoupons();
    if (activeTab === 'cskh') { fetchAdminReviews(); fetchAdminQnas(); }
    if (activeTab === 'chat') { fetchAdminChatList(); initChatSocket(); }
    if (activeTab === 'warranties') fetchAdminWarranties();
    if (activeTab === 'inventory') { fetchAdminProducts(); fetchStockMovements(1); }

    // cleanup socket on tab change
    return () => {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
    };
  }, [isAdmin, activeTab]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages, isCustomerTyping]);

  const getHeaders = () => {
    const adminToken = localStorage.getItem('admin_token') || '';
    return {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${adminToken}`
    };
  };

  // ==========================================
  // API FETCH CALLS
  // ==========================================
  const fetchStats = async () => {
    setStatsLoading(true);
    try {
      const params = new URLSearchParams();
      if (statsStartDate) params.append('startDate', statsStartDate);
      if (statsEndDate) params.append('endDate', statsEndDate);
      const res = await fetch(`${BACKEND_URL}/api/admin/stats?${params.toString()}`, { headers: getHeaders() });
      if (res.ok) {
        setStats(await res.json());
      } else {
        setStats({
          totalRevenue: 0,
          paymentSplit: { cod: 0, online: 0 },
          statusCounts: { PENDING: 0, APPROVED: 0, SHIPPING: 0, DELIVERED: 0, CANCELLED: 0 },
          chartData: []
        });
      }
    } catch (e) {
      console.error(e);
      setStats({
        totalRevenue: 0,
        paymentSplit: { cod: 0, online: 0 },
        statusCounts: { PENDING: 0, APPROVED: 0, SHIPPING: 0, DELIVERED: 0, CANCELLED: 0 },
        chartData: []
      });
    }
    setStatsLoading(false);
  };

  const fetchAdminProducts = async () => {
    try {
      const res = await fetch(`${BACKEND_URL}/api/admin/products`, { headers: getHeaders() });
      if (res.ok) setProducts(await res.json());
    } catch (e) { console.error(e); }
  };

  const fetchCats = async () => {
    try {
      const res = await fetch(`${BACKEND_URL}/api/products/categories`);
      if (res.ok) setCategories(await res.json());
    } catch (e) { console.error(e); }
  };

  const fetchAdminOrders = async () => {
    try {
      const params = new URLSearchParams();
      if (orderStartDate) params.append('startDate', orderStartDate);
      if (orderEndDate) params.append('endDate', orderEndDate);
      if (orderStatusFilter) params.append('status', orderStatusFilter);
      const res = await fetch(`${BACKEND_URL}/api/admin/orders?${params.toString()}`, { headers: getHeaders() });
      if (res.ok) {
        const data = await res.json();
        setOrders(Array.isArray(data) ? data : []);
      } else {
        console.error('Fetch admin orders response not ok:', res.status);
      }
    } catch (e) {
      console.error('Fetch admin orders error:', e);
    }
  };

  const fetchAdminUsers = async () => {
    try {
      const res = await fetch(`${BACKEND_URL}/api/admin/users`, { headers: getHeaders() });
      if (res.ok) setUsers(await res.json());
    } catch (e) { console.error(e); }
  };

  const fetchAdminCoupons = async () => {
    try {
      const res = await fetch(`${BACKEND_URL}/api/admin/coupons`, { headers: getHeaders() });
      if (res.ok) setCoupons(await res.json());
    } catch (e) { console.error(e); }
  };

  const fetchAdminReviews = async () => {
    try {
      const res = await fetch(`${BACKEND_URL}/api/admin/reviews`, { headers: getHeaders() });
      if (res.ok) setReviews(await res.json());
    } catch (e) { console.error(e); }
  };

  const fetchAdminQnas = async () => {
    try {
      const res = await fetch(`${BACKEND_URL}/api/admin/qnas`, { headers: getHeaders() });
      if (res.ok) setQnas(await res.json());
    } catch (e) { console.error(e); }
  };

  const fetchAdminChatList = async () => {
    try {
      const res = await fetch(`${BACKEND_URL}/api/chats/admin/list`, { headers: getHeaders() });
      if (res.ok) setConversations(await res.json());
    } catch (e) { console.error(e); }
  };

  // ==========================================
  // PRODUCTS CRUD LOGIC
  // ==========================================
  const handleProductSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const url = editingProdId 
      ? `${BACKEND_URL}/api/admin/products/${editingProdId}`
      : `${BACKEND_URL}/api/admin/products`;
    
    const method = editingProdId ? 'PUT' : 'POST';

    const bodyData = {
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
      isVisible: prodVisible
    };

    try {
      const res = await fetch(url, {
        method,
        headers: getHeaders(),
        body: JSON.stringify(bodyData)
      });
      const data = await res.json();
      if (res.ok) {
        alert(data.message);
        clearProductForm();
        fetchAdminProducts();
      } else {
        alert(data.message || 'Lỗi xử lý sản phẩm.');
      }
    } catch (err) {
      alert('Lỗi kết nối.');
    }
  };

  const handleEditProduct = (p: any) => {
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
        headers: getHeaders()
      });
      if (res.ok) {
        alert('Xóa thành công!');
        fetchAdminProducts();
      } else {
        const data = await res.json();
        alert(data.message || 'Lỗi xóa sản phẩm.');
      }
    } catch (err) {
      alert('Lỗi kết nối.');
    }
  };

  const handleToggleVisibility = async (id: string, isVisible: boolean) => {
    try {
      const res = await fetch(`${BACKEND_URL}/api/admin/products/${id}`, {
        method: 'PUT',
        headers: getHeaders(),
        body: JSON.stringify({ isVisible })
      });
      if (res.ok) {
        fetchAdminProducts();
      }
    } catch (err) {
      console.error(err);
    }
  };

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

  // ==========================================
  // ORDERS MANAGEMENT LOGIC
  // ==========================================
  const handleUpdateOrderStatus = async (orderId: string, status: string) => {
    // Nếu hủy đơn — mở modal nhập lý do trước
    if (status === 'CANCELLED') {
      setAdminCancelModal({ orderId, open: true });
      setAdminCancelReason('');
      return;
    }
    try {
      const res = await fetch(`${BACKEND_URL}/api/admin/orders/${orderId}/status`, {
        method: 'PUT',
        headers: getHeaders(),
        body: JSON.stringify({ orderStatus: status })
      });
      const data = await res.json();
      if (res.ok) {
        fetchAdminOrders();
      } else {
        alert(data.message || 'Lỗi cập nhật trạng thái đơn hàng.');
      }
    } catch (err) {
      alert('Lỗi kết nối máy chủ.');
    }
  };

  const confirmAdminCancelOrder = async () => {
    try {
      const res = await fetch(`${BACKEND_URL}/api/admin/orders/${adminCancelModal.orderId}/status`, {
        method: 'PUT',
        headers: getHeaders(),
        body: JSON.stringify({ orderStatus: 'CANCELLED', cancelReason: adminCancelReason || undefined })
      });
      const data = await res.json();
      if (res.ok) {
        setAdminCancelModal({ orderId: '', open: false });
        fetchAdminOrders();
      } else {
        alert(data.message || 'Lỗi hủy đơn hàng.');
      }
    } catch (err) {
      alert('Lỗi kết nối.');
    }
  };

  const handleAssignDelivery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deliveryStaffName.trim() || !assigningOrderId) return;

    try {
      const res = await fetch(`${BACKEND_URL}/api/admin/orders/${assigningOrderId}/status`, {
        method: 'PUT',
        headers: getHeaders(),
        body: JSON.stringify({
          orderStatus: 'SHIPPING',
          deliveryStaff: deliveryStaffName
        })
      });
      const data = await res.json();
      if (res.ok) {
        setAssigningOrderId(null);
        setDeliveryStaffName('');
        fetchAdminOrders();
      } else {
        alert(data.message || 'Lỗi phân công giao hàng.');
      }
    } catch (err) {
      alert('Lỗi kết nối.');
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
        headers: getHeaders(),
        body: JSON.stringify({ quantity: parseInt(stockInQty), note: stockInNote || undefined })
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
    } catch (err) {
      alert('Lỗi kết nối.');
    }
  };

  // User CRUD states & handlers
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [userPasswordResetOpen, setUserPasswordResetOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<any>(null);

  const [usrEmail, setUsrEmail] = useState('');
  const [usrPassword, setUsrPassword] = useState('');
  const [usrFullName, setUsrFullName] = useState('');
  const [usrPhone, setUsrPhone] = useState('');
  const [usrAddress, setUsrAddress] = useState('');
  const [usrAddress2, setUsrAddress2] = useState('');
  const [usrBankAccount, setUsrBankAccount] = useState('');
  const [usrDob, setUsrDob] = useState('');
  const [usrRole, setUsrRole] = useState<'CUSTOMER' | 'ADMIN'>('CUSTOMER');
  const [usrLoyaltyPoints, setUsrLoyaltyPoints] = useState('');
  const [usrRank, setUsrRank] = useState<'SILVER' | 'GOLD' | 'PLATINUM'>('SILVER');
  const [usrDeposit, setUsrDeposit] = useState('');
  const [usrNewPassword, setUsrNewPassword] = useState('');

  const handleUserSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const url = selectedUser
      ? `${BACKEND_URL}/api/admin/users/${selectedUser.id}`
      : `${BACKEND_URL}/api/admin/users`;
    
    const method = selectedUser ? 'PUT' : 'POST';

    const bodyData = {
      email: usrEmail,
      password: usrPassword || undefined,
      fullName: usrFullName,
      phone: usrPhone,
      address: usrAddress,
      address2: usrAddress2 || null,
      bankAccount: usrBankAccount || null,
      dob: usrDob,
      role: usrRole,
      loyaltyPoints: Math.floor(parseInt(usrLoyaltyPoints || '0') / 100000),
      rank: usrRank,
      deposit: parseFloat(usrDeposit || '0')
    };

    try {
      const res = await fetch(url, {
        method,
        headers: getHeaders(),
        body: JSON.stringify(bodyData)
      });
      const data = await res.json();
      if (res.ok) {
        alert(selectedUser ? 'Cập nhật thông tin thành công!' : 'Tạo người dùng mới thành công!');
        setUserModalOpen(false);
        clearUserForm();
        fetchAdminUsers();
      } else {
        alert(data.message || 'Lỗi xử lý.');
      }
    } catch (err) {
      alert('Lỗi kết nối.');
    }
  };

  const handleEditUserClick = (u: any) => {
    setSelectedUser(u);
    setUsrEmail(u.email);
    setUsrPassword('');
    setUsrFullName(u.fullName);
    setUsrPhone(u.phone);
    setUsrAddress(u.address);
    setUsrAddress2(u.address2 || '');
    setUsrBankAccount(u.bankAccount || '');
    setUsrDob(u.dob ? u.dob.substring(0, 10) : '');
    setUsrRole(u.role);
    setUsrLoyaltyPoints((u.loyaltyPoints * 100000).toString());
    setUsrRank(u.rank);
    setUsrDeposit(u.deposit ? u.deposit.toString() : '0');
    setUserModalOpen(true);
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!usrNewPassword || !selectedUser) return;

    try {
      const res = await fetch(`${BACKEND_URL}/api/admin/users/${selectedUser.id}/password`, {
        method: 'PUT',
        headers: getHeaders(),
        body: JSON.stringify({ newPassword: usrNewPassword })
      });
      const data = await res.json();
      if (res.ok) {
        alert('Đặt lại mật khẩu thành công!');
        setUserPasswordResetOpen(false);
        setUsrNewPassword('');
      } else {
        alert(data.message || 'Lỗi xử lý.');
      }
    } catch (err) {
      alert('Lỗi kết nối.');
    }
  };

  const clearUserForm = () => {
    setSelectedUser(null);
    setUsrEmail('');
    setUsrPassword('');
    setUsrFullName('');
    setUsrPhone('');
    setUsrAddress('');
    setUsrAddress2('');
    setUsrBankAccount('');
    setUsrDob('');
    setUsrRole('CUSTOMER');
    setUsrLoyaltyPoints('');
    setUsrRank('SILVER');
    setUsrDeposit('');
  };

  // Warranty Admin states & handlers
  const [warranties, setWarranties] = useState<any[]>([]);
  const [warrantyStatusFilter, setWarrantyStatusFilter] = useState('');
  const [warrantyQueryFilter, setWarrantyQueryFilter] = useState('');
  const [editingWarranty, setEditingWarranty] = useState<any>(null);
  const [wrtStatus, setWrtStatus] = useState<'ACTIVE' | 'EXPIRED' | 'CLAIMED'>('ACTIVE');
  const [wrtNotes, setWrtNotes] = useState('');

  const fetchAdminWarranties = async () => {
    try {
      const params = new URLSearchParams();
      if (warrantyStatusFilter) params.append('status', warrantyStatusFilter);
      if (warrantyQueryFilter) params.append('query', warrantyQueryFilter);

      const res = await fetch(`${BACKEND_URL}/api/admin/warranties?${params.toString()}`, { headers: getHeaders() });
      if (res.ok) {
        setWarranties(await res.json());
      }
    } catch (e) { console.error(e); }
  };

  const handleUpdateWarrantySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingWarranty) return;

    try {
      const res = await fetch(`${BACKEND_URL}/api/admin/warranties/${editingWarranty.id}`, {
        method: 'PUT',
        headers: getHeaders(),
        body: JSON.stringify({ status: wrtStatus, notes: wrtNotes })
      });
      const data = await res.json();
      if (res.ok) {
        alert('Cập nhật bảo hành thành công!');
        setEditingWarranty(null);
        fetchAdminWarranties();
      } else {
        alert(data.message || 'Lỗi cập nhật.');
      }
    } catch (err) { console.error(err); }
  };

  // ==========================================
  // USERS MANAGEMENT LOGIC
  // ==========================================
  const handleToggleLockUser = async (userId: string, currentLock: boolean) => {
    try {
      const res = await fetch(`${BACKEND_URL}/api/admin/users/${userId}/lock`, {
        method: 'PUT',
        headers: getHeaders(),
        body: JSON.stringify({ isLocked: !currentLock })
      });
      if (res.ok) {
        fetchAdminUsers();
      }
    } catch (err) { console.error(err); }
  };

  // ==========================================
  // COUPONS CRUD LOGIC
  // ==========================================
  const handleCouponSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const url = editingCouponId
      ? `${BACKEND_URL}/api/admin/coupons/${editingCouponId}`
      : `${BACKEND_URL}/api/admin/coupons`;
    const method = editingCouponId ? 'PUT' : 'POST';

    try {
      const res = await fetch(url, {
        method,
        headers: getHeaders(),
        body: JSON.stringify({
          code: cpCode,
          discountType: cpType,
          discountValue: cpValue,
          minOrderAmount: cpMinOrderAmount || 0,
          targetRank: cpTargetRank || 'ALL',
          maxUsage: cpMaxUsage,
          expiryDate: cpExpiry,
          isActive: cpIsActive
        })
      });
      const data = await res.json();
      if (res.ok) {
        alert(editingCouponId ? 'Cập nhật mã giảm giá thành công!' : 'Tạo mã giảm giá thành công!');
        clearCouponForm();
        fetchAdminCoupons();
      } else {
        alert(data.message || 'Lỗi xử lý mã giảm giá.');
      }
    } catch (err) { console.error(err); }
  };

  const handleEditCoupon = (c: any) => {
    setEditingCouponId(c.id);
    setCpCode(c.code);
    setCpType(c.discountType);
    setCpValue(c.discountValue.toString());
    setCpMinOrderAmount(c.minOrderAmount ? c.minOrderAmount.toString() : '0');
    setCpTargetRank(c.targetRank || 'ALL');
    setCpMaxUsage(c.maxUsage.toString());
    setCpExpiry(c.expiryDate ? new Date(c.expiryDate).toISOString().substring(0, 10) : '');
    setCpIsActive(c.isActive !== undefined ? c.isActive : true);
  };

  const handleToggleCoupon = async (id: string) => {
    try {
      const res = await fetch(`${BACKEND_URL}/api/admin/coupons/${id}/toggle`, {
        method: 'PUT',
        headers: getHeaders()
      });
      const data = await res.json();
      if (res.ok) {
        fetchAdminCoupons();
      } else {
        alert(data.message || 'Lỗi đổi trạng thái.');
      }
    } catch (err) { console.error(err); }
  };

  const clearCouponForm = () => {
    setEditingCouponId(null);
    setCpCode('');
    setCpType('PERCENTAGE');
    setCpValue('');
    setCpMinOrderAmount('');
    setCpTargetRank('ALL');
    setCpMaxUsage('');
    setCpExpiry('');
    setCpIsActive(true);
  };

  const handleDeleteCoupon = async (id: string) => {
    if (!confirm('Xóa mã giảm giá này?')) return;
    try {
      const res = await fetch(`${BACKEND_URL}/api/admin/coupons/${id}`, {
        method: 'DELETE',
        headers: getHeaders()
      });
      if (res.ok) {
        fetchAdminCoupons();
      }
    } catch (err) { console.error(err); }
  };

  // ==========================================
  // CSKH LOGIC (REVIEWS & QNAS)
  // ==========================================
  const handleToggleReview = async (reviewId: string, currentApproval: boolean) => {
    try {
      const res = await fetch(`${BACKEND_URL}/api/admin/reviews/${reviewId}/toggle`, {
        method: 'PUT',
        headers: getHeaders(),
        body: JSON.stringify({ isApproved: !currentApproval })
      });
      if (res.ok) {
        fetchAdminReviews();
      }
    } catch (err) { console.error(err); }
  };

  const handleAnswerQnaSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!qnaAnswerText.trim() || !answeringQnaId) return;

    try {
      const res = await fetch(`${BACKEND_URL}/api/admin/qnas/${answeringQnaId}/answer`, {
        method: 'PUT',
        headers: getHeaders(),
        body: JSON.stringify({ answer: qnaAnswerText })
      });
      if (res.ok) {
        setAnsweringQnaId(null);
        setQnaAnswerText('');
        fetchAdminQnas();
      }
    } catch (err) { console.error(err); }
  };

  const handleDeleteQna = async (id: string) => {
    if (!confirm('Xóa câu hỏi này?')) return;
    try {
      const res = await fetch(`${BACKEND_URL}/api/admin/qnas/${id}`, {
        method: 'DELETE',
        headers: getHeaders()
      });
      if (res.ok) fetchAdminQnas();
    } catch (err) { console.error(err); }
  };

  // ==========================================
  // REAL-TIME CHAT LOGIC FOR ADMIN
  // ==========================================
  const initChatSocket = () => {
    const socket = io(SOCKET_URL, { withCredentials: true });
    socketRef.current = socket;

    // new_message_notification: CHỈ refresh danh sách hội thoại (preview bên trái)
    // KHÔNG append vào chatMessages — tránh hiện thị trùng lắp với receive_message
    socket.on('new_message_notification', () => {
      fetchAdminChatList();
    });

    // receive_message: nơi DUY NHẤT append tin nhắn vào khung chat đang mở
    socket.on('receive_message', (msg: any) => {
      const currentRoom = activeCustomerIdRef.current;
      if (currentRoom && (msg.senderId === currentRoom || msg.receiverId === currentRoom)) {
        setChatMessages(prev => [...prev, msg]);
      }
    });

    socket.on('typing_status', (data: { isTyping: boolean; senderName: string }) => {
      if (activeCustomerIdRef.current) {
        setIsCustomerTyping(data.isTyping);
      }
    });
  };

  const fetchStockMovements = async (page = 1) => {
    setInvLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: '15' });
      if (invFilterType) params.set('type', invFilterType);
      if (invFilterFrom) params.set('from', invFilterFrom);
      if (invFilterTo) params.set('to', invFilterTo);
      const res = await fetch(`${BACKEND_URL}/api/admin/stock-movements?${params}`, { headers: getHeaders() });
      if (res.ok) {
        const d = await res.json();
        setStockMovements(d.movements || []);
        setStockMovTotal(d.total || 0);
        setStockMovTotalPages(d.totalPages || 1);
        setStockMovPage(page);
      }
    } catch {}
    finally { setInvLoading(false); }
  };

  const handleSelectCustomerChat = async (customerId: string) => {
    setActiveCustomerId(customerId);
    activeCustomerIdRef.current = customerId; // Đồng bộ ref với state
    setChatMessages([]);
    setIsCustomerTyping(false);

    if (socketRef.current) {
      socketRef.current.emit('join_room', customerId); // Join customer room
    }

    try {
      const res = await fetch(`${BACKEND_URL}/api/chats/admin/history/${customerId}`, { headers: getHeaders() });
      if (res.ok) {
        setChatMessages(await res.json());
      }
    } catch (err) { console.error(err); }
  };

  const handleAdminSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminChatInput.trim() || !activeCustomerId || !socketRef.current) return;

    const storedUser = JSON.parse(localStorage.getItem('admin_user')!);

    socketRef.current.emit('send_message', {
      senderId: storedUser.id,
      receiverId: activeCustomerId,
      message: adminChatInput.trim(),
      roomId: activeCustomerId
    });

    // Emit stop typing
    socketRef.current.emit('typing', {
      roomId: activeCustomerId,
      isTyping: false,
      senderName: 'Admin'
    });

    setAdminChatInput('');
  };

  const handleAdminChatInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setAdminChatInput(e.target.value);
    if (!socketRef.current || !activeCustomerId) return;

    socketRef.current.emit('typing', {
      roomId: activeCustomerId,
      isTyping: e.target.value.length > 0,
      senderName: 'Admin'
    });
  };

  if (!isAdmin) {
    return (
      <div className="bg-black text-white min-vh-100 d-flex justify-content-center align-items-center">
        <p className="fs-5">Đang xác thực quyền Admin...</p>
      </div>
    );
  }

  const handleAdminLogout = () => {
    localStorage.removeItem('admin_token');
    localStorage.removeItem('admin_user');
    router.push('/account');
  };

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
          <button onClick={() => { setShowTestEmailModal(true); setTestEmailResult(null); }} className="btn btn-sm btn-outline-info">
            📧 Test Gửi Email
          </button>
          <button onClick={handleAdminLogout} className="btn btn-sm btn-outline-danger">
            Đăng xuất
          </button>
        </div>
      </div>

      {/* Modal Test Gửi Email */}
      {showTestEmailModal && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.85)', zIndex: 1060 }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content bg-dark text-white border border-info shadow-lg">
              <div className="modal-header border-secondary">
                <h5 className="modal-title text-info">📧 Thử nghiệm Gửi Email Đơn hàng</h5>
                <button type="button" className="btn-close btn-close-white" onClick={() => setShowTestEmailModal(false)}></button>
              </div>
              <form onSubmit={handleSendTestEmail}>
                <div className="modal-body">
                  <p className="text-secondary fs-7 mb-3">
                    Nhập địa chỉ email bất kỳ bạn muốn kiểm tra. Hệ thống sẽ phát một email đơn hàng mẫu từ máy chủ Render về địa chỉ này.
                  </p>
                  
                  <div className="mb-3">
                    <label className="form-label fs-7 text-white">Địa chỉ email nhận thư:</label>
                    <input
                      type="email"
                      className="form-control bg-black text-white border-secondary"
                      placeholder="VD: danghaiphi@gmail.com"
                      value={testEmailAddr}
                      onChange={(e) => setTestEmailAddr(e.target.value)}
                      required
                    />
                  </div>

                  {testEmailResult && (
                    <div className={`alert ${testEmailResult.success ? 'alert-success' : 'alert-danger'} fs-7 mb-0`}>
                      {testEmailResult.message}
                    </div>
                  )}
                </div>
                <div className="modal-footer border-secondary">
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowTestEmailModal(false)}>
                    Đóng
                  </button>
                  <button type="submit" className="btn btn-info btn-sm fw-bold" disabled={testEmailLoading}>
                    {testEmailLoading ? '⏳ Đang gửi email...' : '🚀 Bấm Gửi Thử Ngay'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
      <div className="bg-black text-white py-5 min-vh-100">
        <div className="container-fluid px-md-5">
          <h2 className="text-uppercase mb-5 pb-2 border-bottom border-secondary">Trang quản trị TechStore</h2>
          
          <div className="row g-4">
            {/* Admin Sidebar Navigation */}
            <div className="col-lg-3">
              <div className="bg-dark p-4 rounded border border-secondary">
                <div className="list-group list-group-flush bg-transparent">
                  <button onClick={() => setActiveTab('dashboard')} className={`list-group-item list-group-item-action bg-transparent border-0 text-start py-2 fs-7 ${activeTab === 'dashboard' ? 'text-primary fw-bold' : 'text-secondary'}`}>
                    📊 Thống kê doanh thu
                  </button>
                  <button onClick={() => setActiveTab('products')} className={`list-group-item list-group-item-action bg-transparent border-0 text-start py-2 fs-7 ${activeTab === 'products' ? 'text-primary fw-bold' : 'text-secondary'}`}>
                    📱 Quản lý sản phẩm (CRUD)
                  </button>
                  <button onClick={() => setActiveTab('orders')} className={`list-group-item list-group-item-action bg-transparent border-0 text-start py-2 fs-7 ${activeTab === 'orders' ? 'text-primary fw-bold' : 'text-secondary'}`}>
                    📦 Xử lý đơn hàng {orders.filter(o=>o.orderStatus==='PENDING').length > 0 && <span className="badge bg-warning text-black ms-2">{orders.filter(o=>o.orderStatus==='PENDING').length}</span>}
                  </button>
                  <button onClick={() => setActiveTab('users')} className={`list-group-item list-group-item-action bg-transparent border-0 text-start py-2 fs-7 ${activeTab === 'users' ? 'text-primary fw-bold' : 'text-secondary'}`}>
                    👥 Quản lý người dùng
                  </button>
                  <button onClick={() => setActiveTab('coupons')} className={`list-group-item list-group-item-action bg-transparent border-0 text-start py-2 fs-7 ${activeTab === 'coupons' ? 'text-primary fw-bold' : 'text-secondary'}`}>
                    🎟 Mã khuyến mãi (Vouchers)
                  </button>
                  <button onClick={() => setActiveTab('cskh')} className={`list-group-item list-group-item-action bg-transparent border-0 text-start py-2 fs-7 ${activeTab === 'cskh' ? 'text-primary fw-bold' : 'text-secondary'}`}>
                    💬 Duyệt Đánh giá & Hỏi đáp
                  </button>
                  <button onClick={() => setActiveTab('warranties')} className={`list-group-item list-group-item-action bg-transparent border-0 text-start py-2 fs-7 ${activeTab === 'warranties' ? 'text-primary fw-bold' : 'text-secondary'}`}>
                    🛡 Quản lý Bảo hành
                  </button>
                  <button onClick={() => setActiveTab('inventory')} className={`list-group-item list-group-item-action bg-transparent border-0 text-start py-2 fs-7 ${activeTab === 'inventory' ? 'text-primary fw-bold' : 'text-secondary'}`}>
                    📦 Quản lý Kho
                  </button>
                  <button onClick={() => setActiveTab('chat')} className={`list-group-item list-group-item-action bg-transparent border-0 text-start py-2 fs-7 ${activeTab === 'chat' ? 'text-primary fw-bold' : 'text-secondary'}`}>
                    💬 Chat hỗ trợ trực tuyến
                  </button>
                </div>
              </div>
            </div>

            {/* Main Admin Panels */}
            <div className="col-lg-9">
              <div className="bg-dark p-4 rounded border border-secondary h-100">
                
                {/* ==========================================
                    1. DASHBOARD PANEL
                   ========================================== */}
                {activeTab === 'dashboard' && (
                  <div>
                    <h4 className="text-white text-uppercase fs-6 mb-4 pb-2 border-bottom border-secondary">Báo cáo doanh thu & Hoạt động</h4>
                    
                    {/* Bộ lọc nhanh theo kỳ hạn */}
                    <div className="d-flex gap-2 mb-3 flex-wrap">
                      {[
                        { label: 'Tuần này', getDates: () => {
                          const now = new Date(); const day = now.getDay() || 7;
                          const mon = new Date(now); mon.setDate(now.getDate() - day + 1);
                          const sun = new Date(mon); sun.setDate(mon.getDate() + 6);
                          return { s: mon.toISOString().split('T')[0], e: sun.toISOString().split('T')[0] };
                        }},
                        { label: 'Tháng này', getDates: () => {
                          const now = new Date();
                          return { s: `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-01`, e: now.toISOString().split('T')[0] };
                        }},
                        { label: 'Quý này', getDates: () => {
                          const now = new Date(); const q = Math.floor(now.getMonth() / 3);
                          const sm = q * 3; const em = sm + 2;
                          const lastDay = new Date(now.getFullYear(), em + 1, 0);
                          return { s: `${now.getFullYear()}-${String(sm+1).padStart(2,'0')}-01`, e: lastDay.toISOString().split('T')[0] };
                        }},
                        { label: 'Năm này', getDates: () => ({
                          s: `${new Date().getFullYear()}-01-01`, e: new Date().toISOString().split('T')[0]
                        })}
                      ].map(({ label, getDates }) => (
                        <button key={label} className="btn btn-outline-secondary btn-sm fs-8" onClick={() => {
                          const { s, e } = getDates();
                          setStatsStartDate(s); setStatsEndDate(e);
                          setTimeout(() => fetchStats(), 50);
                        }}>{label}</button>
                      ))}
                    </div>

                    {/* Stats Filter Bar */}
                    <div className="d-flex gap-2 mb-4 flex-wrap align-items-end bg-black p-3 rounded border border-secondary">
                      <div>
                        <label className="form-label fs-8 text-secondary">Từ ngày</label>
                        <input type="date" className="form-control form-control-sm bg-dark border-secondary text-white fs-7" value={statsStartDate} onChange={(e) => setStatsStartDate(e.target.value)} />
                      </div>
                      <div>
                        <label className="form-label fs-8 text-secondary">Đến ngày</label>
                        <input type="date" className="form-control form-control-sm bg-dark border-secondary text-white fs-7" value={statsEndDate} onChange={(e) => setStatsEndDate(e.target.value)} />
                      </div>
                      <button onClick={fetchStats} className="btn btn-primary btn-sm px-3">Lọc thống kê</button>
                      {(statsStartDate || statsEndDate) && (
                        <button onClick={() => { 
                          setStatsStartDate(''); 
                          setStatsEndDate(''); 
                          // Fetch directly with empty params to avoid stale state in same tick
                          const resCall = async () => {
                            setStatsLoading(true);
                            try {
                              const res = await fetch(`${BACKEND_URL}/api/admin/stats`, { headers: getHeaders() });
                              if (res.ok) setStats(await res.json());
                            } catch (e) { console.error(e); }
                            setStatsLoading(false);
                          };
                          resCall();
                        }} className="btn btn-outline-secondary btn-sm">Bỏ lọc</button>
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
                              <h3 className="text-primary fw-bold m-0">{new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(stats.totalRevenue)}</h3>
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

                        {/* Chart */}
                        <h5 className="text-white fs-7 mb-3">Biểu đồ doanh thu theo thời gian</h5>
                        <RevenueChart data={stats.chartData} />

                        {/* 3 bảng đơn theo trạng thái */}
                        <div className="row g-4 mt-3">
                          {[
                            { key: 'PENDING',   label: '⏳ Đơn chờ duyệt',        color: 'warning' },
                            { key: 'SHIPPING',  label: '🚚 Đơn đang vận chuyển',   color: 'primary' },
                            { key: 'DELIVERED', label: '📦 Đơn đã giao thành công', color: 'success' },
                          ].map(({ key, label, color }) => {
                            const filtered = orders.filter(o => o.orderStatus === key);
                            const statusTotalMoney = filtered.reduce((sum: number, o: any) => sum + (o.totalAmount || 0), 0);
                            const formattedMoney = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(statusTotalMoney);
                            return (
                              <div key={key} className="col-lg-4">
                                <div className="bg-black p-3 rounded border border-secondary h-100">
                                  <h6 className={`text-${color} mb-1 fs-7 fw-bold`}>{label} ({filtered.length} đơn)</h6>
                                  <div className="text-white fw-bold mb-3 fs-8">Tổng tiền: <span className={`text-${color}`}>{formattedMoney}</span></div>
                                  {filtered.length === 0 ? (
                                    <p className="text-secondary fs-8 text-center py-3">Không có đơn nào</p>
                                  ) : (
                                    <div className="d-flex flex-column gap-2" style={{ maxHeight: '350px', overflowY: 'auto' }}>
                                      {filtered.map((o: any) => (
                                        <div key={o.id} className="p-2 rounded border border-secondary border-opacity-25" style={{ background: '#111', fontSize: '0.72rem' }}>
                                          <div className="d-flex justify-content-between mb-1">
                                            <strong className="text-white">#{o.id.substring(0,8).toUpperCase()}</strong>
                                            <span className="text-secondary">{new Date(o.createdAt).toLocaleDateString('vi-VN')}</span>
                                          </div>
                                          <div className="text-secondary mb-1">{o.user?.fullName || o.customerName}</div>
                                          
                                          {/* Danh sách sản phẩm trong đơn */}
                                          {Array.isArray(o.items) && o.items.length > 0 && (
                                            <div className="my-1 border-top border-bottom border-dark py-1">
                                              {o.items.slice(0, 2).map((item: any, idx: number) => (
                                                <div key={idx} className="d-flex align-items-center my-1" style={{ fontSize: '0.7rem' }}>
                                                  <img
                                                    src={item.product?.imageUrl || 'https://placehold.co/32x32/1a1a1a/ffffff?text=SP'}
                                                    width="32"
                                                    height="32"
                                                    className="rounded me-2 flex-shrink-0 border border-secondary"
                                                    style={{ objectFit: 'contain', backgroundColor: '#000' }}
                                                    onError={(e) => {
                                                      (e.target as HTMLImageElement).src = 'https://placehold.co/32x32/1a1a1a/ffffff?text=SP';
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

                                          <div className="text-primary fw-bold mt-1">{new Intl.NumberFormat('vi-VN').format(o.totalAmount)}đ</div>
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
                    ) : <p>Lỗi tải dữ liệu.</p>}
                  </div>
                )}

                {/* ==========================================
                    2. PRODUCTS Panel (CRUD)
                   ========================================== */}
                {activeTab === 'products' && (
                  <div>
                    <h4 className="text-white text-uppercase fs-6 mb-4 pb-2 border-bottom border-secondary">{editingProdId ? 'Cập nhật sản phẩm' : 'Thêm sản phẩm mới'}</h4>
                    
                    {/* Add/Edit Form */}
                    <form onSubmit={handleProductSubmit} className="mb-5 bg-black p-3 rounded border border-secondary">
                      <div className="row">
                        <div className="col-md-6 mb-3">
                          <label className="form-label fs-8 text-secondary">Tên sản phẩm</label>
                          <input type="text" className="form-control bg-dark border-secondary text-white fs-7" required value={prodName} onChange={(e) => setProdName(e.target.value)} placeholder="iPhone 16 Pro Max..." />
                        </div>
                        <div className="col-md-3 mb-3">
                          <label className="form-label fs-8 text-secondary">Danh mục</label>
                          <select className="form-select bg-dark border-secondary text-white fs-7" required value={prodCategory} onChange={(e) => setProdCategory(e.target.value)}>
                            <option value="">Chọn danh mục</option>
                            {categories.map((c, i) => (
                              <option key={i} value={c.id}>{c.name}</option>
                            ))}
                          </select>
                        </div>
                        <div className="col-md-3 mb-3">
                          <label className="form-label fs-8 text-secondary">Hãng sản xuất</label>
                          <input type="text" className="form-control bg-dark border-secondary text-white fs-7" required value={prodBrand} onChange={(e) => setProdBrand(e.target.value)} placeholder="Apple, Samsung..." />
                        </div>
                        <div className="col-md-3 mb-3">
                          <label className="form-label fs-8 text-secondary">Giá gốc (VND)</label>
                          <input type="number" className="form-control bg-dark border-secondary text-white fs-7" required value={prodOrigPrice} onChange={(e) => setProdOrigPrice(e.target.value)} />
                        </div>
                        <div className="col-md-3 mb-3">
                          <label className="form-label fs-8 text-secondary">Giá khuyến mãi (VND)</label>
                          <input type="number" className="form-control bg-dark border-secondary text-white fs-7" required value={prodSalePrice} onChange={(e) => setProdSalePrice(e.target.value)} />
                        </div>
                        <div className="col-md-3 mb-3">
                          <label className="form-label fs-8 text-secondary">Số lượng tồn kho</label>
                          <input type="number" className="form-control bg-dark border-secondary text-white fs-7" required value={prodStock} onChange={(e) => setProdStock(e.target.value)} />
                        </div>
                        <div className="col-md-3 mb-3">
                          <label className="form-label fs-8 text-secondary">Phân loại hàng</label>
                          <select className="form-select bg-dark border-secondary text-white fs-7" value={prodStatus} onChange={(e: any) => setProdStatus(e.target.value)}>
                            <option value="NORMAL">Bình thường (NORMAL)</option>
                            <option value="HOT">Hàng HOT</option>
                            <option value="BEST_SELLER">Bán chạy (BEST_SELLER)</option>
                          </select>
                        </div>
                        <div className="col-md-3 mb-3 d-flex align-items-end" style={{ minHeight: '68px' }}>
                          <div className="form-check form-switch mb-2">
                            <input className="form-check-input" type="checkbox" id="prodVisibleCheckbox" checked={prodVisible} onChange={(e) => setProdVisible(e.target.checked)} />
                            <label className="form-check-label fs-8 text-secondary" htmlFor="prodVisibleCheckbox">Hiển thị trên web</label>
                          </div>
                        </div>
                        <div className="col-md-6 mb-3">
                          <label className="form-label fs-8 text-secondary">URL hình ảnh</label>
                          <input type="text" className="form-control bg-dark border-secondary text-white fs-7" required value={prodImg} onChange={(e) => setProdImg(e.target.value)} placeholder="https://images.unsplash.com/..." />
                        </div>
                        <div className="col-md-6 mb-3">
                          <label className="form-label fs-8 text-secondary">Tìm kiếm Tags (cách nhau bởi dấu phẩy)</label>
                          <input type="text" className="form-control bg-dark border-secondary text-white fs-7" value={prodTags} onChange={(e) => setProdTags(e.target.value)} placeholder="iphone, flagship, 256gb" />
                        </div>
                        <div className="col-md-12 mb-3">
                          <label className="form-label fs-8 text-secondary">Thông số kỹ thuật chi tiết (Cấu hình chuỗi JSON)</label>
                          <textarea className="form-control bg-dark border-secondary text-white fs-7 font-monospace" rows={3} value={prodDesc} onChange={(e) => setProdDesc(e.target.value)} placeholder='{"screen":"6.9 inch","cpu":"A18 Pro","ram":"8 GB","storage":"256 GB","detail":"Chi tiết..."}'></textarea>
                        </div>
                      </div>
                      <div className="d-flex gap-2">
                        <button type="submit" className="btn btn-primary btn-sm px-4">{editingProdId ? 'Cập nhật' : 'Thêm mới'}</button>
                        {editingProdId && <button type="button" onClick={clearProductForm} className="btn btn-outline-secondary btn-sm">Hủy</button>}
                      </div>
                    </form>

                    {/* Products List Table */}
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
                            <th className="text-center" style={{ width: '150px' }}>Hành động</th>
                          </tr>
                        </thead>
                        <tbody>
                          {products.map((p, i) => (
                            <tr key={i}>
                              <td className="ps-3">
                                <div className="d-flex align-items-center gap-2">
                                  <img 
                                    src={p.imageUrl || 'https://placehold.co/600x600/1a1a1a/ffffff?text=TechStore'} 
                                    width="35" 
                                    height="35" 
                                    className="rounded" 
                                    style={{ objectFit: 'contain' }} 
                                    onError={(e) => {
                                      (e.target as HTMLImageElement).src = 'https://placehold.co/600x600/1a1a1a/ffffff?text=TechStore';
                                    }}
                                  />
                                  <span className="text-white text-truncate" style={{ maxWidth: '150px' }}>{p.name}</span>
                                </div>
                              </td>
                              <td>{p.brand}</td>
                              <td>{new Intl.NumberFormat('vi-VN').format(p.salePrice)}đ</td>
                              <td>
                                {p.stock === 0 ? (
                                  p.status === 'HOT' ? <span className="text-warning fw-bold">CHÁY HÀNG</span> : <span className="text-danger">Hết</span>
                                ) : p.stock}
                              </td>
                              <td><span className={`badge ${p.status==='HOT'?'bg-warning text-black':p.status==='BEST_SELLER'?'bg-success':'bg-secondary'}`}>{p.status}</span></td>
                              <td>
                                <div className="form-check form-switch">
                                  <input className="form-check-input" type="checkbox" checked={p.isVisible} onChange={() => handleToggleVisibility(p.id, !p.isVisible)} />
                                </div>
                              </td>
                              <td className="text-center">
                                <button onClick={() => handleEditProduct(p)} className="btn btn-link text-primary btn-sm p-0 me-2">Sửa</button>
                                <button
                                  onClick={() => setStockInModal({ productId: p.id, productName: p.name, open: true })}
                                  className="btn btn-link text-success btn-sm p-0 me-2"
                                  title="Nhập kho"
                                >+Kho</button>
                                <button onClick={() => handleDeleteProduct(p.id)} className="btn btn-link text-danger btn-sm p-0">Xóa</button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                  </div>
                )}

                {/* ==========================================
                    3. ORDERS PANEL (Xử lý đơn hàng)
                   ========================================== */}
                {activeTab === 'orders' && (
                  <div>
                    <h4 className="text-white text-uppercase fs-6 mb-4 pb-2 border-bottom border-secondary">Xử lý đơn hàng</h4>

                    {/* Order Filter Bar */}
                    <div className="d-flex gap-2 mb-4 flex-wrap align-items-end bg-black p-3 rounded border border-secondary">
                      <div>
                        <label className="form-label fs-8 text-secondary">Từ ngày</label>
                        <input type="date" className="form-control form-control-sm bg-dark border-secondary text-white fs-7" value={orderStartDate} onChange={(e) => setOrderStartDate(e.target.value)} />
                      </div>
                      <div>
                        <label className="form-label fs-8 text-secondary">Đến ngày</label>
                        <input type="date" className="form-control form-control-sm bg-dark border-secondary text-white fs-7" value={orderEndDate} onChange={(e) => setOrderEndDate(e.target.value)} />
                      </div>
                      <div>
                        <label className="form-label fs-8 text-secondary">Trạng thái</label>
                        <select className="form-select form-select-sm bg-dark border-secondary text-white fs-7" value={orderStatusFilter} onChange={(e) => setOrderStatusFilter(e.target.value)}>
                          <option value="">Tất cả trạng thái</option>
                          <option value="PENDING">Chờ duyệt (PENDING)</option>
                          <option value="APPROVED">Đã duyệt (APPROVED)</option>
                          <option value="SHIPPING">Đang giao (SHIPPING)</option>
                          <option value="DELIVERED">Đã giao (DELIVERED)</option>
                          <option value="CANCELLED">Đã hủy (CANCELLED)</option>
                        </select>
                      </div>
                      <button onClick={fetchAdminOrders} className="btn btn-primary btn-sm px-3">Lọc</button>
                      {(orderStartDate || orderEndDate || orderStatusFilter) && (
                        <button onClick={() => { 
                          setOrderStartDate(''); 
                          setOrderEndDate(''); 
                          setOrderStatusFilter('');
                          // Fetch directly with empty params to avoid stale state in same tick
                          const resCall = async () => {
                            try {
                              const res = await fetch(`${BACKEND_URL}/api/admin/orders`, { headers: getHeaders() });
                              if (res.ok) setOrders(await res.json());
                            } catch (e) { console.error(e); }
                          };
                          resCall();
                        }} className="btn btn-outline-secondary btn-sm">Bỏ lọc</button>
                      )}
                    </div>

                    {/* Delivery Assignment Modal Form */}
                    {assigningOrderId && (
                      <div className="bg-black p-3 rounded border border-primary mb-4">
                        <h6 className="text-primary mb-3">Phân công giao hàng cho đơn #{assigningOrderId.substring(0,8).toUpperCase()}</h6>
                        <form onSubmit={handleAssignDelivery} className="d-flex gap-2">
                          <input type="text" className="form-control bg-dark border-secondary text-white fs-7" required value={deliveryStaffName} onChange={(e) => setDeliveryStaffName(e.target.value)} placeholder="Tên nhân viên giao hàng..." />
                          <button type="submit" className="btn btn-primary btn-sm px-3">Xác nhận giao hàng</button>
                          <button type="button" onClick={() => setAssigningOrderId(null)} className="btn btn-outline-secondary btn-sm">Hủy</button>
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
                            <th className="text-center" style={{ width: '180px' }}>Hành động</th>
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
                            orders.map((o, i) => (
                              <tr key={i}>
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
                              <td><span className={o.paymentStatus==='PAID'?'text-success':'text-warning'}>{o.paymentStatus === 'PAID' ? 'Đã thu' : 'Chưa thu'}</span></td>
                              <td>{o.deliveryStaff || '-'}</td>
                              <td className="text-center">
                                {o.orderStatus === 'PENDING' && (
                                  <div className="d-flex gap-1 justify-content-center">
                                    <button onClick={() => setAssigningOrderId(o.id)} className="btn btn-success btn-xs">Duyệt & Giao</button>
                                    <button onClick={() => handleUpdateOrderStatus(o.id, 'CANCELLED')} className="btn btn-danger btn-xs">Hủy</button>
                                  </div>
                                )}
                                {o.orderStatus === 'SHIPPING' && (
                                  <div className="d-flex gap-1 justify-content-center">
                                    <button onClick={() => handleUpdateOrderStatus(o.id, 'DELIVERED')} className="btn btn-success btn-xs">Thành công</button>
                                    <button onClick={() => handleUpdateOrderStatus(o.id, 'CANCELLED')} className="btn btn-danger btn-xs">Thất bại</button>
                                  </div>
                                )}
                              </td>
                            </tr>
                          )))}
                        </tbody>
                      </table>
                    </div>

                  </div>
                )}

                {/* ==========================================
                    4. USERS PANEL (Quản lý người dùng)
                   ========================================== */}
                {activeTab === 'users' && (
                  <div>
                    <div className="d-flex justify-content-between align-items-center mb-4 pb-2 border-bottom border-secondary">
                      <h4 className="text-white text-uppercase fs-6 m-0">Quản lý người dùng</h4>
                      <button onClick={() => { clearUserForm(); setUserModalOpen(true); }} className="btn btn-primary btn-sm">➕ Thêm người dùng mới</button>
                    </div>

                    {/* User Add/Edit Form */}
                    {userModalOpen && (
                      <form onSubmit={handleUserSubmit} className="mb-5 bg-black p-4 rounded border border-primary">
                        <h5 className="text-primary fs-7 mb-3">{selectedUser ? `Chỉnh sửa: ${selectedUser.email}` : 'Thêm tài khoản người dùng mới'}</h5>
                        <div className="row">
                          <div className="col-md-4 mb-3">
                            <label className="form-label fs-8 text-secondary">Họ và tên</label>
                            <input type="text" className="form-control bg-dark border-secondary text-white fs-7" required value={usrFullName} onChange={(e) => setUsrFullName(e.target.value)} placeholder="Nguyễn Văn A" />
                          </div>
                          <div className="col-md-4 mb-3">
                            <label className="form-label fs-8 text-secondary">Email đăng nhập</label>
                            <input type="email" className="form-control bg-dark border-secondary text-white fs-7" required disabled={!!selectedUser} value={usrEmail} onChange={(e) => setUsrEmail(e.target.value)} placeholder="user@gmail.com" />
                          </div>
                          {!selectedUser && (
                            <div className="col-md-4 mb-3">
                              <label className="form-label fs-8 text-secondary">Mật khẩu</label>
                              <input type="password" className="form-control bg-dark border-secondary text-white fs-7" required value={usrPassword} onChange={(e) => setUsrPassword(e.target.value)} placeholder="Nhập mật khẩu..." />
                            </div>
                          )}
                          <div className="col-md-4 mb-3">
                            <label className="form-label fs-8 text-secondary">Số điện thoại</label>
                            <input type="tel" className="form-control bg-dark border-secondary text-white fs-7" required value={usrPhone} onChange={(e) => setUsrPhone(e.target.value)} placeholder="0901234567" />
                          </div>
                          <div className="col-md-4 mb-3">
                            <label className="form-label fs-8 text-secondary">Ngày sinh</label>
                            <input type="date" className="form-control bg-dark border-secondary text-white fs-7" required value={usrDob} onChange={(e) => setUsrDob(e.target.value)} />
                          </div>
                          <div className="col-md-4 mb-3">
                            <label className="form-label fs-8 text-secondary">Hạng thẻ thành viên</label>
                            <select className="form-select bg-dark border-secondary text-white fs-7" value={usrRank} onChange={(e: any) => setUsrRank(e.target.value)}>
                              <option value="SILVER">Thẻ Bạc (SILVER)</option>
                              <option value="GOLD">Thẻ Vàng (GOLD)</option>
                              <option value="PLATINUM">Thẻ Bạch Kim (PLATINUM)</option>
                            </select>
                          </div>
                          <div className="col-md-4 mb-3">
                            <label className="form-label fs-8 text-secondary">Doanh số mua tích lũy (VNĐ)</label>
                            <input type="number" className="form-control bg-dark border-secondary text-white fs-7" value={usrLoyaltyPoints} onChange={(e) => setUsrLoyaltyPoints(e.target.value)} placeholder="Ví dụ: 50000000" />
                          </div>
                          <div className="col-md-4 mb-3">
                            <label className="form-label fs-8 text-secondary">Tiền ký quỹ (VNĐ)</label>
                            <input type="number" className="form-control bg-dark border-secondary text-white fs-7" value={usrDeposit} onChange={(e) => setUsrDeposit(e.target.value)} placeholder="0" />
                          </div>
                          <div className="col-md-4 mb-3">
                            <label className="form-label fs-8 text-secondary">Vai trò</label>
                            <select className="form-select bg-dark border-secondary text-white fs-7" value={usrRole} onChange={(e: any) => setUsrRole(e.target.value)}>
                              <option value="CUSTOMER">Khách hàng (CUSTOMER)</option>
                              <option value="ADMIN">Quản trị viên (ADMIN)</option>
                            </select>
                          </div>
                          <div className="col-md-6 mb-3">
                            <label className="form-label fs-8 text-secondary">Địa chỉ giao hàng 1</label>
                            <input type="text" className="form-control bg-dark border-secondary text-white fs-7" required value={usrAddress} onChange={(e) => setUsrAddress(e.target.value)} placeholder="Địa chỉ chính..." />
                          </div>
                          <div className="col-md-6 mb-3">
                            <label className="form-label fs-8 text-secondary">Địa chỉ giao hàng 2</label>
                            <input type="text" className="form-control bg-dark border-secondary text-white fs-7" value={usrAddress2} onChange={(e) => setUsrAddress2(e.target.value)} placeholder="Địa chỉ dự phòng..." />
                          </div>
                          <div className="col-md-12 mb-3">
                            <label className="form-label fs-8 text-secondary">Tài khoản ngân hàng liên kết</label>
                            <input type="text" className="form-control bg-dark border-secondary text-white fs-7" value={usrBankAccount} onChange={(e) => setUsrBankAccount(e.target.value)} placeholder="Ví dụ: Techcombank - 1902834789..." />
                          </div>
                        </div>
                        <div className="d-flex gap-2 mt-2">
                          <button type="submit" className="btn btn-primary btn-sm px-4">{selectedUser ? 'Cập nhật' : 'Thêm mới'}</button>
                          <button type="button" onClick={() => { setUserModalOpen(false); clearUserForm(); }} className="btn btn-outline-secondary btn-sm">Hủy</button>
                        </div>
                      </form>
                    )}

                    {/* Reset Password Form */}
                    {userPasswordResetOpen && selectedUser && (
                      <form onSubmit={handleResetPasswordSubmit} className="mb-5 bg-black p-4 rounded border border-warning">
                        <h5 className="text-warning fs-7 mb-3">Đặt lại mật khẩu cho: {selectedUser.fullName} ({selectedUser.email})</h5>
                        <div className="row align-items-end g-3">
                          <div className="col-md-8">
                            <label className="form-label fs-8 text-secondary">Mật khẩu mới</label>
                            <input type="password" className="form-control bg-dark border-secondary text-white fs-7" required value={usrNewPassword} onChange={(e) => setUsrNewPassword(e.target.value)} placeholder="Nhập mật khẩu mới..." />
                          </div>
                          <div className="col-md-4 d-flex gap-2">
                            <button type="submit" className="btn btn-warning btn-sm w-100">Xác nhận</button>
                            <button type="button" onClick={() => { setUserPasswordResetOpen(false); setUsrNewPassword(''); }} className="btn btn-outline-secondary btn-sm w-100">Hủy</button>
                          </div>
                        </div>
                      </form>
                    )}

                    <div className="table-responsive rounded border border-secondary bg-black">
                      <table className="table table-dark table-striped align-middle fs-7 m-0">
                        <thead>
                          <tr>
                            <th className="ps-3">Họ tên / Email</th>
                            <th>SĐT</th>
                            <th>Vai trò / Hạng</th>
                            <th>Ký quỹ</th>
                            <th>Thông tin phụ</th>
                            <th>Trạng thái</th>
                            <th className="text-center" style={{ width: '220px' }}>Hành động</th>
                          </tr>
                        </thead>
                        <tbody>
                          {users.map((u, i) => (
                            <tr key={i}>
                              <td className="ps-3">
                                <strong className="text-white d-block">{u.fullName}</strong>
                                <small className="text-secondary">{u.email}</small>
                              </td>
                              <td>{u.phone}</td>
                              <td>
                                <span className={`badge ${u.role==='ADMIN'?'bg-primary':'bg-secondary'} me-1`}>{u.role}</span>
                                {u.role === 'CUSTOMER' && <span className="badge bg-dark border border-secondary text-secondary">{u.rank}</span>}
                              </td>
                              <td className="text-warning fw-bold">{new Intl.NumberFormat('vi-VN').format(u.deposit || 0)}đ</td>
                              <td>
                                <small className="d-block text-secondary text-truncate" style={{ maxWidth: '180px' }} title={u.address2 || ''}>ĐC2: {u.address2 || '-'}</small>
                                <small className="d-block text-secondary text-truncate" style={{ maxWidth: '180px' }} title={u.bankAccount || ''}>NH: {u.bankAccount || '-'}</small>
                              </td>
                              <td>
                                {u.isLocked ? <span className="text-danger">Đã khóa</span> : <span className="text-success">Hoạt động</span>}
                              </td>
                              <td className="text-center">
                                <button onClick={() => handleEditUserClick(u)} className="btn btn-link text-primary btn-sm p-0 me-2">Sửa</button>
                                <button onClick={() => { setSelectedUser(u); setUserPasswordResetOpen(true); }} className="btn btn-link text-warning btn-sm p-0 me-2">Đổi MK</button>
                                {u.role !== 'ADMIN' && (
                                  <button 
                                    onClick={() => handleToggleLockUser(u.id, u.isLocked)} 
                                    className={`btn btn-link btn-sm p-0 ${u.isLocked ? 'text-success' : 'text-danger'}`}
                                  >
                                    {u.isLocked ? 'Mở' : 'Khóa'}
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* ==========================================
                    5. COUPONS PANEL (Vouchers)
                   ========================================== */}
                {activeTab === 'coupons' && (
                  <div>
                    <h4 className="text-white text-uppercase fs-6 mb-4 pb-2 border-bottom border-secondary">Mã khuyến mãi (Vouchers)</h4>
                    
                    {/* Add / Edit Coupon Form */}
                    <form onSubmit={handleCouponSubmit} className="mb-4 bg-black p-3 rounded border border-secondary">
                      <div className="d-flex justify-content-between align-items-center mb-3">
                        <h6 className="text-white fs-7 m-0 fw-bold">
                          {editingCouponId ? '✏️ Chỉnh sửa mã giảm giá' : '➕ Tạo mã giảm giá mới'}
                        </h6>
                        {editingCouponId && (
                          <button type="button" onClick={clearCouponForm} className="btn btn-outline-secondary btn-sm">Hủy chỉnh sửa</button>
                        )}
                      </div>
                      <div className="row g-3">
                        <div className="col-md-2">
                          <label className="form-label fs-8 text-secondary">Mã giảm giá</label>
                          <input type="text" className="form-control bg-dark border-secondary text-white fs-7 text-uppercase" required value={cpCode} onChange={(e) => setCpCode(e.target.value)} placeholder="SALE10" />
                        </div>
                        <div className="col-md-2">
                          <label className="form-label fs-8 text-secondary">Loại giảm</label>
                          <select className="form-select bg-dark border-secondary text-white fs-7" value={cpType} onChange={(e: any) => setCpType(e.target.value)}>
                            <option value="PERCENTAGE">% Giảm</option>
                            <option value="FIXED">Số tiền cố định (VNĐ)</option>
                          </select>
                        </div>
                        <div className="col-md-2">
                          <label className="form-label fs-8 text-secondary">Giá trị giảm</label>
                          <input type="number" className="form-control bg-dark border-secondary text-white fs-7" required value={cpValue} onChange={(e) => setCpValue(e.target.value)} placeholder="10" />
                        </div>
                        <div className="col-md-2">
                          <label className="form-label fs-8 text-secondary">Đơn tối thiểu (VNĐ)</label>
                          <input type="number" className="form-control bg-dark border-secondary text-white fs-7" value={cpMinOrderAmount} onChange={(e) => setCpMinOrderAmount(e.target.value)} placeholder="Ví dụ: 500000" />
                        </div>
                        <div className="col-md-2">
                          <label className="form-label fs-8 text-secondary">Hạng áp dụng</label>
                          <select className="form-select bg-dark border-secondary text-white fs-7" value={cpTargetRank} onChange={(e: any) => setCpTargetRank(e.target.value)}>
                            <option value="ALL">Tất cả thành viên</option>
                            <option value="SILVER">Bạc (Silver+)</option>
                            <option value="GOLD">Vàng (Gold+)</option>
                            <option value="PLATINUM">Bạch Kim (Platinum)</option>
                          </select>
                        </div>
                        <div className="col-md-1">
                          <label className="form-label fs-8 text-secondary">Lượt tối đa</label>
                          <input type="number" className="form-control bg-dark border-secondary text-white fs-7" required value={cpMaxUsage} onChange={(e) => setCpMaxUsage(e.target.value)} placeholder="100" />
                        </div>
                        <div className="col-md-1">
                          <label className="form-label fs-8 text-secondary">Hạn dùng</label>
                          <input type="date" className="form-control bg-dark border-secondary text-white fs-7 px-1" required value={cpExpiry} onChange={(e) => setCpExpiry(e.target.value)} />
                        </div>
                      </div>
                      <div className="d-flex align-items-center justify-content-between mt-3 pt-2 border-top border-secondary">
                        <div className="form-check form-switch m-0">
                          <input className="form-check-input" type="checkbox" id="cpActiveSwitch" checked={cpIsActive} onChange={(e) => setCpIsActive(e.target.checked)} />
                          <label className="form-check-label fs-8 text-white" htmlFor="cpActiveSwitch">Kích hoạt mã để áp dụng cho đơn hàng</label>
                        </div>
                        <button type="submit" className="btn btn-primary btn-sm px-4">
                          {editingCouponId ? 'Cập nhật mã giảm giá' : 'Tạo mã giảm giá'}
                        </button>
                      </div>
                    </form>

                    <div className="table-responsive rounded border border-secondary bg-black">
                      <table className="table table-dark table-striped align-middle fs-7 m-0">
                        <thead>
                          <tr>
                            <th className="ps-3">Mã giảm</th>
                            <th>Loại</th>
                            <th>Giá trị giảm</th>
                            <th>Đơn tối thiểu</th>
                            <th>Hạng áp dụng</th>
                            <th>Đã dùng / Tối đa</th>
                            <th>Hết hạn</th>
                            <th>Trạng thái</th>
                            <th className="text-center">Hành động</th>
                          </tr>
                        </thead>
                        <tbody>
                          {coupons.length === 0 ? (
                            <tr>
                              <td colSpan={9} className="text-center text-secondary py-4">Chưa có mã giảm giá nào.</td>
                            </tr>
                          ) : (
                            coupons.map((c, i) => (
                              <tr key={i}>
                                <td className="ps-3 fw-bold text-white">{c.code}</td>
                                <td>{c.discountType === 'PERCENTAGE' ? '% Giảm' : 'Tiền cố định'}</td>
                                <td className="text-primary fw-bold">
                                  {c.discountType === 'PERCENTAGE' ? `${c.discountValue}%` : `${new Intl.NumberFormat('vi-VN').format(c.discountValue)}đ`}
                                </td>
                                <td className="text-warning">
                                  {c.minOrderAmount > 0 ? `${new Intl.NumberFormat('vi-VN').format(c.minOrderAmount)}đ` : 'Không yêu cầu'}
                                </td>
                                <td>
                                  {c.targetRank === 'GOLD' ? (
                                    <span className="badge bg-warning text-dark">Vàng+</span>
                                  ) : c.targetRank === 'PLATINUM' ? (
                                    <span className="badge bg-info text-dark">Bạch Kim</span>
                                  ) : c.targetRank === 'SILVER' ? (
                                    <span className="badge bg-light text-dark">Bạc+</span>
                                  ) : (
                                    <span className="text-secondary">Tất cả</span>
                                  )}
                                </td>
                                <td>{c.usedCount} / {c.maxUsage}</td>
                                <td>{new Date(c.expiryDate).toLocaleDateString('vi-VN')}</td>
                                <td>
                                  {c.isActive ? (
                                    <span className="badge bg-success">Đang áp dụng</span>
                                  ) : (
                                    <span className="badge bg-secondary">Tạm dừng</span>
                                  )}
                                </td>
                                <td className="text-center">
                                  <button onClick={() => handleEditCoupon(c)} className="btn btn-link text-primary btn-sm p-0 me-2">Sửa</button>
                                  <button onClick={() => handleToggleCoupon(c.id)} className={`btn btn-link btn-sm p-0 me-2 ${c.isActive ? 'text-warning' : 'text-success'}`}>
                                    {c.isActive ? 'Tắt' : 'Bật'}
                                  </button>
                                  <button onClick={() => handleDeleteCoupon(c.id)} className="btn btn-link text-danger btn-sm p-0">Xóa</button>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>

                  </div>
                )}

                {/* ==========================================
                    6. CSKH Panel (Duyệt Đánh giá & Hỏi đáp)
                   ========================================== */}
                {activeTab === 'cskh' && (
                  <div>
                    <h4 className="text-white text-uppercase fs-6 mb-4 pb-2 border-bottom border-secondary">Duyệt Đánh giá & Hỏi đáp câu hỏi khách hàng</h4>
                    
                    {/* Answer QnA form */}
                    {answeringQnaId && (
                      <div className="bg-black p-3 rounded border border-primary mb-4">
                        <h6 className="text-primary mb-2">Trả lời hỏi đáp của khách hàng</h6>
                        <form onSubmit={handleAnswerQnaSubmit}>
                          <div className="mb-3">
                            <input type="text" className="form-control bg-dark border-secondary text-white fs-7" required value={qnaAnswerText} onChange={(e) => setQnaAnswerText(e.target.value)} placeholder="Nhập câu trả lời giải đáp thắc mắc..." />
                          </div>
                          <div className="d-flex gap-2">
                            <button type="submit" className="btn btn-primary btn-sm px-3">Gửi câu trả lời</button>
                            <button type="button" onClick={() => setAnsweringQnaId(null)} className="btn btn-outline-secondary btn-sm">Hủy</button>
                          </div>
                        </form>
                      </div>
                    )}

                    <nav className="mb-4">
                      <div className="nav nav-tabs border-secondary" id="admin-tab" role="tablist">
                        <button className="nav-link active bg-transparent text-white border-secondary" id="admin-qna-tab" data-bs-toggle="tab" data-bs-target="#admin-qna" type="button" role="tab">Hỏi đáp</button>
                        <button className="nav-link bg-transparent text-white border-secondary" id="admin-review-tab" data-bs-toggle="tab" data-bs-target="#admin-review" type="button" role="tab">Đánh giá sản phẩm</button>
                      </div>
                    </nav>

                    <div className="tab-content" id="admin-tabContent">
                      {/* QnA Tab list */}
                      <div className="tab-pane fade show active" id="admin-qna" role="tabpanel">
                        <div className="d-flex flex-column gap-3">
                          {qnas.length === 0 && <p className="text-secondary fs-7 text-center py-4">Chưa có câu hỏi nào.</p>}
                          {qnas.map((q, i) => (
                            <div key={i} className="bg-black p-3 rounded border border-secondary">
                              <div className="d-flex justify-content-between align-items-center">
                                <span className="fs-8 text-secondary">Khách hàng: <strong>{q.user?.fullName}</strong> | Sản phẩm: <strong>{q.product?.name}</strong></span>
                                <button onClick={() => handleDeleteQna(q.id)} className="btn btn-link text-danger btn-sm p-0">Xóa</button>
                              </div>
                              <p className="fs-7 text-white fw-bold mt-2 mb-1">❓ {q.question}</p>
                              {q.answer ? (
                                <p className="fs-7 text-success mt-1 mb-0 ps-3">💡 {q.answer}</p>
                              ) : (
                                <button onClick={() => { setAnsweringQnaId(q.id); setQnaAnswerText(''); }} className="btn btn-primary btn-xs mt-2">Trả lời ngay</button>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Reviews Tab list */}
                      <div className="tab-pane fade" id="admin-review" role="tabpanel">
                        <div className="table-responsive rounded border border-secondary bg-black">
                          <table className="table table-dark table-striped align-middle fs-7 m-0">
                            <thead>
                              <tr>
                                <th className="ps-3">Người dùng</th>
                                <th>Sản phẩm</th>
                                <th>Đánh giá sao</th>
                                <th>Nội dung bình luận</th>
                                <th>Hiển thị Web</th>
                                <th>Xóa</th>
                              </tr>
                            </thead>
                            <tbody>
                              {reviews.map((r, i) => (
                                <tr key={i}>
                                  <td className="ps-3">{r.user?.fullName}</td>
                                  <td className="text-truncate" style={{ maxWidth: '150px' }}>{r.product?.name}</td>
                                  <td className="text-warning">{'★'.repeat(r.rating) + '☆'.repeat(5-r.rating)}</td>
                                  <td>{r.comment}</td>
                                  <td>
                                    <div className="form-check form-switch">
                                      <input className="form-check-input" type="checkbox" checked={r.isApproved} onChange={() => handleToggleReview(r.id, r.isApproved)} />
                                    </div>
                                  </td>
                                  <td>
                                    {/* Delete action can be routed or we just toggle hide/show */}
                                    <button onClick={() => handleToggleReview(r.id, true)} className="btn btn-link text-danger btn-sm p-0">Xóa</button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </div>

                  </div>
                )}

                {/* ==========================================
                    7. ADMIN LIVE CHAT PANEL
                   ========================================== */}
                {activeTab === 'chat' && (
                  <div className="row g-0 rounded border border-secondary overflow-hidden bg-black" style={{ height: '550px' }}>
                    {/* Customer chat list sidebar */}
                    <div className="col-md-4 border-end border-secondary bg-dark d-flex flex-column" style={{ height: '100%' }}>
                      <div className="p-3 bg-black border-bottom border-secondary">
                        <h6 className="m-0 text-white fw-bold">Danh sách hội thoại</h6>
                      </div>
                      <div className="flex-grow-1 overflow-y-auto">
                        {conversations.length === 0 && (
                          <p className="text-secondary fs-8 text-center mt-5">Chưa có khách hàng nhắn tin.</p>
                        )}
                        {conversations.map((conv, i) => (
                          <div 
                            key={i} 
                            onClick={() => handleSelectCustomerChat(conv.userId)}
                            className={`p-3 border-bottom border-dark cursor-pointer transition-all hover-bg-dark ${conv.userId === activeCustomerId ? 'bg-black border-start border-primary border-4' : ''}`}
                          >
                            <strong className="d-block text-white fs-7">{conv.fullName}</strong>
                            <small className="text-secondary fs-8 text-truncate d-block mt-1">{conv.lastMessage}</small>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Chat Box panel */}
                    <div className="col-md-8 d-flex flex-column bg-black" style={{ height: '100%' }}>
                      {activeCustomerId ? (
                        <>
                          {/* Chat Title bar */}
                          <div className="p-3 bg-dark border-bottom border-secondary d-flex justify-content-between align-items-center">
                            <strong className="text-white fs-7">
                              Chat với: {conversations.find(c => c.userId === activeCustomerId)?.fullName}
                            </strong>
                          </div>

                          {/* Messages */}
                          <div className="flex-grow-1 p-3 overflow-y-auto d-flex flex-column gap-2" style={{ minHeight: 0 }}>
                            {chatMessages.map((msg, index) => {
                              const isMe = msg.sender?.role === 'ADMIN';
                              return (
                                <div 
                                  key={index}
                                  className={`d-flex flex-column ${isMe ? 'align-items-end' : 'align-items-start'}`}
                                >
                                  <span className="text-secondary mb-1" style={{ fontSize: '0.65rem' }}>
                                    {isMe ? 'Bạn (Admin)' : msg.sender?.fullName || 'Khách hàng'}
                                  </span>
                                  <div 
                                    className={`p-2 rounded-3 fs-7 max-w-85 ${isMe ? 'bg-primary text-white' : 'bg-secondary text-white'}`}
                                    style={{ wordBreak: 'break-word' }}
                                  >
                                    {msg.message}
                                  </div>
                                </div>
                              );
                            })}

                            {isCustomerTyping && (
                              <div className="d-flex flex-column align-items-start">
                                <span className="text-secondary mb-1" style={{ fontSize: '0.65rem' }}>Khách hàng</span>
                                <div className="p-2 rounded-3 fs-7 bg-secondary text-gray-400 italic">
                                  Khách hàng đang nhập tin nhắn...
                                </div>
                              </div>
                            )}

                            <div ref={chatEndRef} />
                          </div>

                          {/* Input Bar */}
                          <div className="p-3 border-top border-secondary bg-dark">
                            <form onSubmit={handleAdminSendChat} className="d-flex gap-2">
                              <input 
                                type="text" 
                                className="form-control bg-black border-secondary text-white fs-7" 
                                placeholder="Nhập câu trả lời của admin..."
                                value={adminChatInput}
                                onChange={handleAdminChatInputChange}
                              />
                              <button type="submit" className="btn btn-primary btn-sm px-4">Gửi</button>
                            </form>
                          </div>
                        </>
                      ) : (
                        <div className="my-auto text-center text-secondary">
                          <p className="fs-5 mb-0">💬 Chọn một khách hàng bên trái để bắt đầu chat hỗ trợ trực tuyến.</p>
                        </div>
                      )}
                    </div>

                  </div>
                )}

                {/* ── WARRANTY MANAGEMENT TAB ── */}
                {activeTab === 'warranties' && (
                  <div>
                    <div className="d-flex justify-content-between align-items-center mb-4">
                      <h5 className="text-uppercase m-0 text-white border-start border-primary border-4 ps-3">Quản lý Bảo hành Điện tử</h5>
                    </div>

                    {/* Filter bar */}
                    <div className="bg-dark p-3 rounded border border-secondary mb-4">
                      <div className="row g-2 align-items-center">
                        <div className="col-md-5">
                          <input 
                            type="text" 
                            className="form-control form-control-sm bg-black border-secondary text-white" 
                            placeholder="Tìm theo Mã BH, SĐT, Tên khách hàng..." 
                            value={warrantyQueryFilter}
                            onChange={(e) => setWarrantyQueryFilter(e.target.value)}
                          />
                        </div>
                        <div className="col-md-4">
                          <select 
                            className="form-select form-select-sm bg-black border-secondary text-white"
                            value={warrantyStatusFilter}
                            onChange={(e) => setWarrantyStatusFilter(e.target.value)}
                          >
                            <option value="">-- Tất cả trạng thái --</option>
                            <option value="ACTIVE">Đang hiệu lực (ACTIVE)</option>
                            <option value="CLAIMED">Đang tiếp nhận/bảo hành (CLAIMED)</option>
                            <option value="EXPIRED">Hết hạn (EXPIRED)</option>
                          </select>
                        </div>
                        <div className="col-md-3">
                          <button onClick={fetchAdminWarranties} className="btn btn-primary btn-sm w-100">
                            🔍 Lọc dữ liệu
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Edit Form Modal */}
                    {editingWarranty && (
                      <div className="bg-dark p-4 rounded border border-primary mb-4">
                        <h6 className="text-primary mb-3">✏️ Cập nhật bảo hành: <span className="text-white fw-bold">{editingWarranty.warrantyCode}</span></h6>
                        <form onSubmit={handleUpdateWarrantySubmit}>
                          <div className="row g-3 mb-3">
                            <div className="col-md-6">
                              <label className="form-label text-secondary fs-8 mb-1">Sản phẩm bảo hành</label>
                              <input type="text" className="form-control form-control-sm bg-black border-secondary text-white" disabled value={editingWarranty.product?.name || ''} />
                            </div>
                            <div className="col-md-6">
                              <label className="form-label text-secondary fs-8 mb-1">Khách hàng / SĐT</label>
                              <input type="text" className="form-control form-control-sm bg-black border-secondary text-white" disabled value={`${editingWarranty.customerName} (${editingWarranty.customerPhone})`} />
                            </div>
                            <div className="col-md-6">
                              <label className="form-label text-secondary fs-8 mb-1">Trạng thái bảo hành</label>
                              <select className="form-select form-select-sm bg-black border-secondary text-white" value={wrtStatus} onChange={(e: any) => setWrtStatus(e.target.value)}>
                                <option value="ACTIVE">ACTIVE - Đang hiệu lực</option>
                                <option value="CLAIMED">CLAIMED - Đang bảo hành/sửa chữa</option>
                                <option value="EXPIRED">EXPIRED - Hết hạn bảo hành</option>
                              </select>
                            </div>
                            <div className="col-md-6">
                              <label className="form-label text-secondary fs-8 mb-1">Ghi chú tình trạng / sửa chữa</label>
                              <input type="text" className="form-control form-control-sm bg-black border-secondary text-white" value={wrtNotes} onChange={(e) => setWrtNotes(e.target.value)} placeholder="Nhập ghi chú sửa chữa, tình trạng máy..." />
                            </div>
                          </div>
                          <div className="d-flex gap-2">
                            <button type="submit" className="btn btn-success btn-sm px-4">Lưu cập nhật</button>
                            <button type="button" className="btn btn-secondary btn-sm px-3" onClick={() => setEditingWarranty(null)}>Hủy</button>
                          </div>
                        </form>
                      </div>
                    )}

                    {/* Table */}
                    <div className="table-responsive rounded border border-secondary bg-black">
                      <table className="table table-dark table-hover align-middle m-0 fs-7">
                        <thead>
                          <tr>
                            <th>Mã bảo hành</th>
                            <th>Sản phẩm</th>
                            <th>Khách hàng</th>
                            <th>Thời hạn</th>
                            <th>Trạng thái</th>
                            <th>Ghi chú</th>
                            <th className="text-end">Thao tác</th>
                          </tr>
                        </thead>
                        <tbody>
                          {warranties.length === 0 ? (
                            <tr>
                              <td colSpan={7} className="text-center text-secondary py-4">Chưa có dữ liệu bảo hành nào.</td>
                            </tr>
                          ) : (
                            warranties.map((w) => (
                              <tr key={w.id}>
                                <td className="fw-bold text-primary">{w.warrantyCode}</td>
                                <td>
                                  <div className="d-flex align-items-center gap-2">
                                    {w.product?.imageUrl && <img src={w.product.imageUrl} alt="" style={{ width: 32, height: 32, objectFit: 'contain' }} />}
                                    <span>{w.product?.name}</span>
                                  </div>
                                </td>
                                <td>
                                  <div className="fw-bold">{w.customerName}</div>
                                  <small className="text-secondary">{w.customerPhone}</small>
                                </td>
                                <td>
                                  <div className="text-secondary fs-8">Kích hoạt: {formatDate(w.startDate)}</div>
                                  <div className="text-danger fw-bold fs-8">Hết hạn: {formatDate(w.endDate)}</div>
                                </td>
                                <td>
                                  {w.status === 'ACTIVE' && <span className="badge bg-success">Đang hiệu lực</span>}
                                  {w.status === 'CLAIMED' && <span className="badge bg-warning text-black">Đang bảo hành</span>}
                                  {w.status === 'EXPIRED' && <span className="badge bg-danger">Hết hạn</span>}
                                </td>
                                <td>{w.notes || '-'}</td>
                                <td className="text-end">
                                  <button 
                                    className="btn btn-outline-info btn-xs"
                                    onClick={() => {
                                      setEditingWarranty(w);
                                      setWrtStatus(w.status);
                                      setWrtNotes(w.notes || '');
                                    }}
                                  >
                                    ✏️ Sửa
                                  </button>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
                {/* ==========================================
                    9. QUẢN LÝ KHO HÀNG
                   ========================================== */}
                {activeTab === 'inventory' && (() => {
                  const fetchSM = async (page = 1) => {
                    setInvLoading(true);
                    try {
                      const params = new URLSearchParams({ page: String(page), limit: '15' });
                      if (invFilterType) params.set('type', invFilterType);
                      if (invFilterFrom) params.set('from', invFilterFrom);
                      if (invFilterTo) params.set('to', invFilterTo);
                      const res = await fetch(`${BACKEND_URL}/api/admin/stock-movements?${params}`, { headers: getHeaders() });
                      if (res.ok) {
                        const d = await res.json();
                        setStockMovements(d.movements || []);
                        setStockMovTotal(d.total || 0);
                        setStockMovTotalPages(d.totalPages || 1);
                        setStockMovPage(page);
                      }
                    } catch {}
                    finally { setInvLoading(false); }
                  };
                  const handleInvTx = async () => {
                    if (!invSelectedProduct || !invTxQty || parseInt(invTxQty) <= 0) {
                      return alert('Vui lòng chọn sản phẩm và nhập số lượng hợp lệ.');
                    }
                    setInvTxLoading(true);
                    const ep = invTxType === 'IMPORT' ? 'stock-in' : 'stock-out';
                    try {
                      const res = await fetch(`${BACKEND_URL}/api/admin/products/${invSelectedProduct}/${ep}`, {
                        method: 'POST',
                        headers: { ...getHeaders(), 'Content-Type': 'application/json' },
                        body: JSON.stringify({ quantity: parseInt(invTxQty), note: invTxNote || undefined })
                      });
                      const d = await res.json();
                      if (res.ok) { alert(d.message); setInvTxQty(''); setInvTxNote(''); fetchSM(1); }
                      else alert(d.message || 'Lỗi xảy ra.');
                    } catch { alert('Lỗi kết nối.'); }
                    finally { setInvTxLoading(false); }
                  };
                  return (
                    <div>
                      <h4 className="text-white text-uppercase fs-6 mb-4 pb-2 border-bottom border-secondary">📦 Quản lý Kho hàng</h4>
                      <div className="bg-black border border-secondary rounded p-3 mb-4">
                        <h6 className="text-white fs-7 mb-3">➕ Giao dịch nhập / xuất kho</h6>
                        <div className="row g-2">
                          <div className="col-md-4">
                            <label className="form-label fs-8 text-secondary">Sản phẩm</label>
                            <select className="form-select form-select-sm bg-black border-secondary text-white fs-8" value={invSelectedProduct} onChange={e => setInvSelectedProduct(e.target.value)}>
                              <option value="">-- Chọn sản phẩm --</option>
                              {products.map((p: any) => <option key={p.id} value={p.id}>{p.name} (Tồn: {p.stock})</option>)}
                            </select>
                          </div>
                          <div className="col-md-2">
                            <label className="form-label fs-8 text-secondary">Loại GD</label>
                            <select className="form-select form-select-sm bg-black border-secondary text-white fs-8" value={invTxType} onChange={e => setInvTxType(e.target.value as 'IMPORT' | 'EXPORT')}>
                              <option value="IMPORT">📥 Nhập kho</option>
                              <option value="EXPORT">📤 Xuất kho</option>
                            </select>
                          </div>
                          <div className="col-md-2">
                            <label className="form-label fs-8 text-secondary">Số lượng</label>
                            <input type="number" min="1" className="form-control form-control-sm bg-black border-secondary text-white fs-8" value={invTxQty} onChange={e => setInvTxQty(e.target.value)} placeholder="0" />
                          </div>
                          <div className="col-md-3">
                            <label className="form-label fs-8 text-secondary">Ghi chú</label>
                            <input type="text" className="form-control form-control-sm bg-black border-secondary text-white fs-8" value={invTxNote} onChange={e => setInvTxNote(e.target.value)} placeholder="Hàng hư, kiểm kê..." />
                          </div>
                          <div className="col-md-1 d-flex align-items-end">
                            <button onClick={handleInvTx} disabled={invTxLoading} className={`btn btn-sm w-100 ${invTxType === 'IMPORT' ? 'btn-success' : 'btn-warning'}`}>
                              {invTxLoading ? '⏳' : invTxType === 'IMPORT' ? '📥' : '📤'}
                            </button>
                          </div>
                        </div>
                      </div>
                      <div className="d-flex flex-wrap gap-2 mb-3 align-items-end">
                        <div>
                          <label className="form-label fs-8 text-secondary m-0 mb-1">Loại GD</label>
                          <select className="form-select form-select-sm bg-black border-secondary text-white fs-8" value={invFilterType} onChange={e => setInvFilterType(e.target.value)} style={{ width: '130px' }}>
                            <option value="">Tất cả</option>
                            <option value="IMPORT">📥 Nhập</option>
                            <option value="EXPORT">📤 Xuất</option>
                          </select>
                        </div>
                        <div>
                          <label className="form-label fs-8 text-secondary m-0 mb-1">Từ ngày</label>
                          <input type="date" className="form-control form-control-sm bg-black border-secondary text-white fs-8" value={invFilterFrom} onChange={e => setInvFilterFrom(e.target.value)} />
                        </div>
                        <div>
                          <label className="form-label fs-8 text-secondary m-0 mb-1">Đến ngày</label>
                          <input type="date" className="form-control form-control-sm bg-black border-secondary text-white fs-8" value={invFilterTo} onChange={e => setInvFilterTo(e.target.value)} />
                        </div>
                        <button onClick={() => fetchSM(1)} className="btn btn-primary btn-sm">🔍 Lọc</button>
                        <button onClick={() => { setInvFilterType(''); setInvFilterFrom(''); setInvFilterTo(''); fetchSM(1); }} className="btn btn-outline-secondary btn-sm">↺ Reset</button>
                        <span className="text-secondary fs-8 ms-auto">Tổng: {stockMovTotal} giao dịch</span>
                      </div>
                      <div className="table-responsive">
                        <table className="table table-dark table-sm table-hover border-secondary">
                          <thead>
                            <tr className="text-secondary fs-8">
                              <th>Thời gian</th><th>Sản phẩm</th><th>Loại</th><th className="text-center">SL</th><th>Ghi chú</th>
                            </tr>
                          </thead>
                          <tbody className="fs-8">
                            {invLoading ? (
                              <tr><td colSpan={5} className="text-center text-secondary py-4">Đang tải...</td></tr>
                            ) : stockMovements.length === 0 ? (
                              <tr><td colSpan={5} className="text-center text-secondary py-4">Chưa có lịch sử.</td></tr>
                            ) : stockMovements.map((mv: any) => (
                              <tr key={mv.id}>
                                <td className="text-secondary">{formatDate(mv.createdAt)}</td>
                                <td>
                                  <div className="text-white" style={{ maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                    {mv.product?.name || mv.productId}
                                  </div>
                                  <small className="text-secondary">Tồn: {mv.product?.stock ?? '—'}</small>
                                </td>
                                <td><span className={`badge ${mv.type === 'IMPORT' ? 'bg-success' : 'bg-warning text-dark'}`}>{mv.type === 'IMPORT' ? '📥 Nhập' : '📤 Xuất'}</span></td>
                                <td className="text-center fw-bold text-white">{mv.quantity}</td>
                                <td className="text-secondary">{mv.note || '—'}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      {stockMovTotalPages > 1 && (
                        <div className="d-flex justify-content-center gap-2 mt-2">
                          <button disabled={stockMovPage <= 1} onClick={() => fetchSM(stockMovPage - 1)} className="btn btn-outline-secondary btn-sm">‹ Trước</button>
                          <span className="text-secondary align-self-center fs-8">{stockMovPage} / {stockMovTotalPages}</span>
                          <button disabled={stockMovPage >= stockMovTotalPages} onClick={() => fetchSM(stockMovPage + 1)} className="btn btn-outline-secondary btn-sm">Sau ›</button>
                        </div>
                      )}
                    </div>
                  );
                })()}

              </div>
            </div>

          </div>
        </div>
      </div>
      <Footer />

      {/* Modal hủy đơn hàng (Admin) */}
      {adminCancelModal.open && (
        <div className="modal d-block" style={{ background: 'rgba(0,0,0,0.75)', zIndex: 9999 }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content bg-dark border border-secondary text-white">
              <div className="modal-header border-secondary">
                <h5 className="modal-title">❌ Hủy đơn hàng (Admin)</h5>
                <button onClick={() => setAdminCancelModal({ orderId: '', open: false })} className="btn-close btn-close-white" />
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
                <button onClick={() => setAdminCancelModal({ orderId: '', open: false })} className="btn btn-secondary btn-sm">Hủy bỏ</button>
                <button onClick={confirmAdminCancelOrder} className="btn btn-danger btn-sm px-4">Xác nhận hủy đơn</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal nhập kho */}
      {stockInModal.open && (
        <div className="modal d-block" style={{ background: 'rgba(0,0,0,0.75)', zIndex: 9999 }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content bg-dark border border-secondary text-white">
              <div className="modal-header border-secondary">
                <h5 className="modal-title">📦 Nhập kho sản phẩm</h5>
                <button onClick={() => setStockInModal({ productId: '', productName: '', open: false })} className="btn-close btn-close-white" />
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
                <button onClick={() => setStockInModal({ productId: '', productName: '', open: false })} className="btn btn-secondary btn-sm">Hủy</button>
                <button onClick={handleStockIn} className="btn btn-success btn-sm px-4">✅ Xác nhận nhập kho</button>
              </div>
            </div>
          </div>
        </div>
      )}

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
