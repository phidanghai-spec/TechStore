import { Page, Locator, expect } from '@playwright/test';

/**
 * Page Object Model cho Trang Chủ TechStore.vn
 */
export class HomePage {
  readonly page: Page;
  readonly heroBanner: Locator;
  readonly searchInput: Locator;
  readonly hotProductsSection: Locator;
  readonly flashSaleSection: Locator;
  readonly warrantyPhoneInput: Locator;
  readonly warrantySubmitBtn: Locator;
  readonly chatWidgetBubble: Locator;

  constructor(page: Page) {
    this.page = page;
    this.heroBanner = page.locator('section, div').filter({ hasText: /TechStore|Siêu Sale|Khuyến Mãi/i }).first();
    this.searchInput = page.locator('input[placeholder*="Tìm kiếm"]').first();
    this.hotProductsSection = page.locator('text=Sản phẩm nổi bật, text=Sản phẩm HOT').first();
    this.flashSaleSection = page.locator('text=Flash Sale').first();
    this.warrantyPhoneInput = page.locator('input[placeholder*="SĐT hoặc mã bảo hành"], input[placeholder*="Số điện thoại"]').first();
    this.warrantySubmitBtn = page.locator('button:has-text("Tra cứu"), button:has-text("Kiểm tra")').first();
    this.chatWidgetBubble = page.locator('button[aria-label*="chat" i], button:has-text("TechBot"), button:has-text("Tư vấn")').first();
  }

  async goto() {
    await this.page.goto('/');
    await this.page.waitForLoadState('domcontentloaded');
  }

  async searchProduct(keyword: string) {
    await this.searchInput.fill(keyword);
    await this.searchInput.press('Enter');
  }

  async lookupWarranty(phoneOrCode: string) {
    await this.warrantyPhoneInput.scrollIntoViewIfNeeded();
    await this.warrantyPhoneInput.fill(phoneOrCode);
    await this.warrantySubmitBtn.click();
  }
}
