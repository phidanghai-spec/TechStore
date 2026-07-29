import { Metadata } from 'next';
import CartClient from './CartClient';

export const metadata: Metadata = {
  title: 'Giỏ Hàng Của Bạn | TechStore.vn',
  description: 'Quản lý danh sách sản phẩm đã chọn trong giỏ hàng tại TechStore.vn. Kiểm tra số lượng, tổng tiền và tiến hành thanh toán an toàn, tiện lợi.',
  openGraph: {
    title: 'Giỏ Hàng Của Bạn | TechStore.vn',
    description: 'Quản lý danh sách sản phẩm trong giỏ hàng tại TechStore.vn. Kiểm tra và thanh toán đơn hàng.',
    url: 'https://frontend-ruby-phi-14.vercel.app/cart',
    siteName: 'TechStore',
    type: 'website',
  }
};

export default function CartPage() {
  return <CartClient />;
}
