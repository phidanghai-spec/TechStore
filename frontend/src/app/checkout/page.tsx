import { Metadata } from 'next';
import CheckoutClient from './CheckoutClient';

export const metadata: Metadata = {
  title: 'Thanh Toán Đơn Hàng | TechStore.vn',
  description: 'Hoàn tất thông tin giao hàng và chọn phương thức thanh toán an toàn (COD, MoMo, VNPAY, PayPal) tại TechStore.vn.',
  openGraph: {
    title: 'Thanh Toán Đơn Hàng | TechStore.vn',
    description: 'Hoàn tất thông tin giao hàng và chọn phương thức thanh toán tại TechStore.vn.',
    url: 'https://frontend-ruby-phi-14.vercel.app/checkout',
    siteName: 'TechStore',
    type: 'website',
  }
};

export default function CheckoutPage() {
  return <CheckoutClient />;
}
