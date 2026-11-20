import { Page, Locator } from '@playwright/test';

/**
 * Page Object Model cho Trang Checkout TechStore.vn
 */
export class CheckoutPage {
  readonly page: Page;
  readonly nameInput: Locator;
  readonly phoneInput: Locator;
  readonly emailInput: Locator;
  readonly addressInput: Locator;
  readonly codRadio: Locator;
  readonly momoRadio: Locator;
  readonly vnpayRadio: Locator;
  readonly couponInput: Locator;
  readonly applyCouponBtn: Locator;
  readonly submitOrderBtn: Locator;

  constructor(page: Page) {
    this.page = page;
    this.nameInput = page.locator('input[placeholder*="Họ và tên"], input[name="fullName"]').first();
    this.phoneInput = page.locator('input[placeholder*="Số điện thoại"], input[name="phone"]').first();
    this.emailInput = page.locator('input[placeholder*="Email"], input[name="email"]').first();
    this.addressInput = page.locator('input[placeholder*="Địa chỉ"], textarea[placeholder*="Địa chỉ"]').first();
    this.codRadio = page.locator('input[value="COD"], label:has-text("COD"), text=Thanh toán khi nhận hàng').first();
    this.momoRadio = page.locator('input[value="MOMO"], label:has-text("MoMo")').first();
    this.vnpayRadio = page.locator('input[value="VNPAY"], label:has-text("VNPAY")').first();
    this.couponInput = page.locator('input[placeholder*="Mã giảm giá"]').first();
    this.applyCouponBtn = page.locator('button:has-text("Áp dụng")').first();
    this.submitOrderBtn = page.locator('button:has-text("Đặt hàng"), button:has-text("Thanh toán")').first();
  }

  async goto() {
    await this.page.goto('/checkout');
    await this.page.waitForLoadState('domcontentloaded');
  }

  async fillCustomerInfo(name: string, phone: string, email: string, address: string) {
    await this.nameInput.fill(name);
    await this.phoneInput.fill(phone);
    await this.emailInput.fill(email);
    await this.addressInput.fill(address);
  }

  async applyCoupon(code: string) {
    await this.couponInput.fill(code);
    await this.applyCouponBtn.click();
  }

  async submitOrder() {
    await this.submitOrderBtn.click();
  }
}
