import { test, expect } from '@playwright/test';

test.describe('Kịch bản 2: Giỏ hàng & Thanh toán (Checkout Flow)', () => {
  test('TC04 - Kiểm tra giỏ hàng rỗng và điều hướng', async ({ page }) => {
    // Xóa giỏ hàng trong localStorage
    await page.goto('/');
    await page.evaluate(() => localStorage.removeItem('cart'));

    // Truy cập checkout trực tiếp khi giỏ trống -> chuyển hướng về /cart
    await page.goto('/checkout');
    await page.waitForTimeout(1000);
    expect(page.url()).toContain('/cart');
  });

  test('TC05 - Thêm sản phẩm mẫu vào giỏ hàng và mở trang Checkout', async ({ page }) => {
    await page.goto('/');

    // Giả lập giỏ hàng có 1 sản phẩm
    await page.evaluate(() => {
      const mockCart = [
        {
          id: 'mock-p1',
          name: 'iPhone 16 Pro Max 256GB',
          price: 34990000,
          quantity: 1,
          imageUrl: 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=800'
        }
      ];
      localStorage.setItem('cart', JSON.stringify(mockCart));
    });

    // Truy cập lại /checkout
    await page.goto('/checkout');
    await page.waitForTimeout(1000);

    // Kiểm tra đã vào được form checkout
    const checkoutTitle = page.locator('text=Thanh toán, text=Thông tin giao hàng').first();
    await expect(checkoutTitle).toBeVisible();

    // Kiểm tra tổng tiền hiển thị định dạng VND
    const priceText = page.locator('text=34.990.000').first();
    await expect(priceText).toBeVisible();
  });
});
