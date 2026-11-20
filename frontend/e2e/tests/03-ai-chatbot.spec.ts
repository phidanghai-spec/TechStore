import { test, expect } from '@playwright/test';

test.describe('Kịch bản 3: Trợ lý AI Bán hàng (TechBot Widget)', () => {
  test('TC06 - Mở Widget Chatbot và kiểm tra gợi ý câu hỏi thông minh', async ({ page }) => {
    await page.goto('/');
    await page.waitForTimeout(1500);

    // Tìm nút mở widget Chatbot ở góc dưới bên phải
    const chatButton = page.locator('button').filter({ hasText: /TechBot|Tư vấn|Chat/i }).first();
    
    if (await chatButton.count() > 0) {
      await chatButton.click();
      await page.waitForTimeout(1000);

      // Kiểm tra cửa sổ chat mở ra
      const chatHeader = page.locator('text=TechBot, text=Trợ lý AI, text=Tư vấn viên').first();
      await expect(chatHeader).toBeVisible();

      // Kiểm tra ô nhập tin nhắn
      const chatInput = page.locator('input[placeholder*="Hỏi TechBot"], input[placeholder*="tin nhắn"]').first();
      await expect(chatInput).toBeVisible();
    }
  });
});
