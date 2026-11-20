export interface AdminCategory {
  id: string;
  name: string;
  slug?: string;
}

export type ProductStatusType = 'HOT' | 'BEST_SELLER' | 'NORMAL';

export interface AdminProduct {
  id: string;
  categoryId: string;
  name: string;
  slug?: string;
  brand: string;
  originalPrice: number;
  salePrice: number;
  stock: number;
  status: ProductStatusType;
  imageUrl: string;
  description: string;
  tags: string;
  isVisible: boolean;
  category?: AdminCategory;
}

export interface AdminOrderItem {
  id?: string;
  productId: string;
  quantity: number;
  price: number;
  product?: {
    name?: string;
    imageUrl?: string;
  } | null;
}

export interface AdminOrder {
  id: string;
  userId?: string | null;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  customerAddress?: string;
  totalAmount: number;
  discountAmount?: number;
  paymentMethod: string;
  paymentStatus: 'PENDING' | 'PAID' | 'FAILED';
  orderStatus: 'PENDING' | 'APPROVED' | 'SHIPPING' | 'DELIVERED' | 'CANCELLED';
  deliveryStaff?: string | null;
  createdAt: string;
  user?: {
    fullName: string;
    email: string;
  } | null;
  items: AdminOrderItem[];
}

export interface AdminStats {
  totalRevenue: number;
  paymentSplit: {
    cod: number;
    online: number;
  };
  statusCounts: Record<string, number>;
  chartData: Array<{ date: string; revenue: number }>;
}

export interface AdminUser {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  address: string;
  address2?: string | null;
  bankAccount?: string | null;
  dob?: string | null;
  role: 'CUSTOMER' | 'ADMIN';
  loyaltyPoints: number;
  rank: 'SILVER' | 'GOLD' | 'PLATINUM';
  deposit?: number;
  isLocked: boolean;
  createdAt?: string;
}

export interface AdminCoupon {
  id: string;
  code: string;
  discountType: 'PERCENTAGE' | 'FIXED';
  discountValue: number;
  minOrderAmount: number;
  targetRank: string;
  usedCount: number;
  maxUsage: number;
  expiryDate: string;
  isActive: boolean;
}

export interface AdminReview {
  id: string;
  rating: number;
  comment: string;
  isApproved: boolean;
  user?: { fullName?: string; email?: string } | null;
  product?: { name?: string; imageUrl?: string } | null;
}

export interface AdminQna {
  id: string;
  question: string;
  answer?: string | null;
  user?: { fullName?: string; email?: string } | null;
  product?: { name?: string; imageUrl?: string } | null;
}

export interface AdminWarranty {
  id: string;
  warrantyCode: string;
  customerName: string;
  customerPhone: string;
  startDate: string;
  endDate: string;
  status: 'ACTIVE' | 'EXPIRED' | 'CLAIMED';
  notes?: string | null;
  product?: { name?: string; imageUrl?: string } | null;
}

export interface StockMovement {
  id: string;
  productId: string;
  type: 'IMPORT' | 'EXPORT' | 'ADJUST';
  quantity: number;
  note?: string | null;
  createdAt: string;
  product?: {
    id: string;
    name: string;
    stock: number;
    imageUrl?: string;
  } | null;
}

export interface ChatConversationSummary {
  userId: string;
  fullName: string;
  lastMessage: string;
}

export interface ChatMessageItem {
  id?: string;
  senderId: string;
  receiverId: string;
  message: string;
  sender?: {
    role?: string;
    fullName?: string;
  } | null;
}
