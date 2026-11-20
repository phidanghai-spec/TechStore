export const BACKEND_URL =
  process.env.NEXT_PUBLIC_API_URL || 'https://techstore-backend-l1zs.onrender.com';

export interface AccountUser {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  address: string;
  address2?: string | null;
  bankAccount?: string | null;
  dob?: string | null;
  role: 'ADMIN' | 'CUSTOMER';
  loyaltyPoints: number;
  rank: 'SILVER' | 'GOLD' | 'PLATINUM';
}

export interface AccountOrderItem {
  id?: string;
  productId?: string;
  quantity: number;
  price: number;
  product?: {
    id?: string;
    name?: string;
    imageUrl?: string;
    slug?: string;
  } | null;
}

export interface AccountOrder {
  id: string;
  customerName: string;
  customerPhone?: string;
  customerAddress: string;
  totalAmount: number;
  discountAmount: number;
  paymentMethod: string;
  paymentStatus: 'PENDING' | 'PAID' | 'FAILED';
  orderStatus: 'PENDING' | 'APPROVED' | 'SHIPPING' | 'DELIVERED' | 'CANCELLED';
  deliveryStaff?: string | null;
  cancelReason?: string | null;
  cancelledBy?: string | null;
  cancelledAt?: string | null;
  createdAt: string;
  items: AccountOrderItem[];
}

export interface AccountWarranty {
  id: string;
  warrantyCode: string;
  startDate: string;
  endDate: string;
  status: 'ACTIVE' | 'EXPIRED' | 'CLAIMED';
  notes?: string | null;
  product?: {
    name?: string;
    imageUrl?: string;
  } | null;
}

export interface AccountVoucher {
  id?: string;
  code: string;
  discountType: 'PERCENTAGE' | 'FIXED';
  discountValue: number;
  minOrderAmount: number;
  targetRank?: string | null;
  expiryDate: string;
}
