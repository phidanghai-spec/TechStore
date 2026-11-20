# 📐 HỆ THỐNG SƠ ĐỒ KIẾN TRÚC & LUỒNG NGHIỆP VỤ TECHSTORE.VN
> **Tài liệu trực quan hóa kiến trúc phục vụ Báo cáo Đồ án Tốt nghiệp & Slide Bảo vệ (Editorial HTML + SVG)**

---

## 🏛️ Sơ đồ 1: Kiến Trúc Tổng Thể Cloud-Native (System Architecture)

Sơ đồ thể hiện luồng giao tiếp giữa 3 tầng (Client Tier, API & Realtime Tier, Distributed Storage & AI Tier).

<div style="background: #0f172a; padding: 28px; border-radius: 16px; color: #f8fafc; font-family: system-ui, -apple-system, sans-serif; border: 1px solid #334155; margin: 20px 0;">
  <div style="text-align: center; margin-bottom: 24px;">
    <span style="background: #1e293b; color: #38bdf8; padding: 6px 14px; border-radius: 20px; font-size: 13px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.05em; border: 1px solid #0284c7;">Cloud-Native Distributed Topology</span>
    <h3 style="margin: 10px 0 4px; font-size: 22px; color: #ffffff;">TechStore.vn Cloud-Native Infrastructure</h3>
    <p style="margin: 0; color: #94a3b8; font-size: 14px;">Mô hình phân tán đám mây kết nối an toàn qua TLS/HTTPS và WSS</p>
  </div>

  <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 20px;">
    <!-- Box 1: Frontend Tier -->
    <div style="background: #1e293b; border-radius: 12px; padding: 20px; border: 1px solid #475569; position: relative;">
      <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 14px;">
        <div style="width: 36px; height: 36px; background: #0284c7; border-radius: 8px; display: flex; align-items: center; justify-content: center; font-weight: bold; color: #fff;">FE</div>
        <div>
          <div style="font-weight: 700; color: #f1f5f9; font-size: 16px;">Frontend Presentation</div>
          <div style="color: #38bdf8; font-size: 12px;">Vercel Edge Network</div>
        </div>
      </div>
      <ul style="margin: 0; padding-left: 18px; font-size: 13px; color: #cbd5e1; line-height: 1.8;">
        <li><strong>Next.js 16 (App Router)</strong> + React 19</li>
        <li>Dynamic Server-Side & Client Components</li>
        <li>SEO Structured Data (JSON-LD + OpenGraph)</li>
        <li>Tối ưu hóa phản hồi di động Tailwind CSS 4</li>
        <li>Socket.io Client kết nối realtime</li>
      </ul>
      <div style="margin-top: 14px; padding: 8px 12px; background: #0f172a; border-radius: 6px; font-size: 12px; color: #94a3b8; border: 1px dashed #334155;">
        🔗 <code>https://frontend-ruby-phi-14.vercel.app</code>
      </div>
    </div>

    <!-- Box 2: Backend API Tier -->
    <div style="background: #1e293b; border-radius: 12px; padding: 20px; border: 1px solid #475569; position: relative;">
      <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 14px;">
        <div style="width: 36px; height: 36px; background: #4f46e5; border-radius: 8px; display: flex; align-items: center; justify-content: center; font-weight: bold; color: #fff;">BE</div>
        <div>
          <div style="font-weight: 700; color: #f1f5f9; font-size: 16px;">Core API & Realtime</div>
          <div style="color: #818cf8; font-size: 12px;">Render Cloud Container</div>
        </div>
      </div>
      <ul style="margin: 0; padding-left: 18px; font-size: 13px; color: #cbd5e1; line-height: 1.8;">
        <li><strong>Node.js + Express (TypeScript)</strong></li>
        <li>Gzip Compression & Rate Limiting Guard</li>
        <li>Socket.io Server cho Live Support Chat</li>
        <li>Atomic Transaction chống Overselling</li>
        <li>Xử lý ảnh tự động qua Sharp Engine</li>
      </ul>
      <div style="margin-top: 14px; padding: 8px 12px; background: #0f172a; border-radius: 6px; font-size: 12px; color: #94a3b8; border: 1px dashed #334155;">
        🔗 <code>https://techstore-backend-l1zs.onrender.com</code>
      </div>
    </div>

    <!-- Box 3: Database & AI Tier -->
    <div style="background: #1e293b; border-radius: 12px; padding: 20px; border: 1px solid #475569; position: relative;">
      <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 14px;">
        <div style="width: 36px; height: 36px; background: #059669; border-radius: 8px; display: flex; align-items: center; justify-content: center; font-weight: bold; color: #fff;">DB</div>
        <div>
          <div style="font-weight: 700; color: #f1f5f9; font-size: 16px;">Distributed Data & AI</div>
          <div style="color: #34d399; font-size: 12px;">TiDB Cloud + Gemini/Claude</div>
        </div>
      </div>
      <ul style="margin: 0; padding-left: 18px; font-size: 13px; color: #cbd5e1; line-height: 1.8;">
        <li><strong>TiDB Cloud (Singapore)</strong> Serverless SQL</li>
        <li>Kết nối SSL/TLS mã hóa nghiêm ngặt</li>
        <li>Prisma ORM với Connection Pool tối ưu</li>
        <li><strong>Google Gemini AI & Anthropic Claude RAG</strong></li>
        <li>Smart DB Fallback chống downtime demo</li>
      </ul>
      <div style="margin-top: 14px; padding: 8px 12px; background: #0f172a; border-radius: 6px; font-size: 12px; color: #94a3b8; border: 1px dashed #334155;">
        ⚡ <code>Distributed MySQL Compatible</code>
      </div>
    </div>
  </div>
</div>

---

## 🤖 Sơ đồ 2: Luồng Trợ Lý AI Bán Hàng (RAG & Smart Fallback Pipeline)

Sơ đồ thể hiện cách TechBot đọc dữ liệu trực tiếp từ kho để tư vấn chính xác giá bán và tồn kho, đồng thời tự động kích hoạt bộ máy dự phòng khi mất kết nối mạng.

<div style="background: #0f172a; padding: 26px; border-radius: 16px; color: #f8fafc; font-family: system-ui, -apple-system, sans-serif; border: 1px solid #334155; margin: 20px 0;">
  <div style="text-align: center; margin-bottom: 20px;">
    <span style="background: #312e81; color: #a5b4fc; padding: 4px 12px; border-radius: 20px; font-size: 12px; font-weight: 600; text-transform: uppercase;">Intelligent Retrieval Flow</span>
    <h3 style="margin: 8px 0 4px; font-size: 20px; color: #ffffff;">TechBot RAG & Smart Fallback Workflow</h3>
  </div>

  <div style="display: flex; flex-direction: column; gap: 14px; max-width: 760px; margin: 0 auto;">
    <!-- Step 1 -->
    <div style="display: flex; gap: 14px; align-items: center; background: #1e293b; padding: 14px 18px; border-radius: 10px; border-left: 4px solid #38bdf8;">
      <div style="background: #0284c7; width: 28px; height: 28px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: bold; flex-shrink: 0;">1</div>
      <div style="flex: 1;">
        <strong style="color: #38bdf8;">Khách hàng gửi câu hỏi qua ChatWidget</strong>
        <div style="color: #94a3b8; font-size: 13px;">Ví dụ: <em>"MacBook Air M3 giá bao nhiêu, còn hàng không?"</em> kèm theo lịch sử hội thoại 10 tin nhắn gần nhất.</div>
      </div>
    </div>

    <!-- Step 2 -->
    <div style="display: flex; gap: 14px; align-items: center; background: #1e293b; padding: 14px 18px; border-radius: 10px; border-left: 4px solid #818cf8;">
      <div style="background: #4f46e5; width: 28px; height: 28px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: bold; flex-shrink: 0;">2</div>
      <div style="flex: 1;">
        <strong style="color: #818cf8;">RAG Context Ingestion (Backend bóc tách từ khóa & truy vấn CSDL)</strong>
        <div style="color: #94a3b8; font-size: 13px;">Hệ thống truy vấn TiDB Cloud lấy top 8 sản phẩm liên quan: giá bán gốc, giá sale, số lượng tồn kho thực tế, mô tả kỹ thuật.</div>
      </div>
    </div>

    <!-- Step 3 -->
    <div style="display: flex; gap: 14px; align-items: center; background: #1e293b; padding: 14px 18px; border-radius: 10px; border-left: 4px solid #34d399;">
      <div style="background: #059669; width: 28px; height: 28px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: bold; flex-shrink: 0;">3</div>
      <div style="flex: 1;">
        <strong style="color: #34d399;">Bơm ngữ cảnh & Gọi LLM (Google Gemini AI / Claude Haiku)</strong>
        <div style="color: #94a3b8; font-size: 13px;">Bơm dữ liệu sản phẩm vào System Prompt ➔ LLM suy luận và trả lời dưới định dạng JSON có chứa câu trả lời và 3 câu hỏi gợi ý tiếp theo.</div>
      </div>
    </div>

    <!-- Step 4 -->
    <div style="display: flex; gap: 14px; align-items: center; background: #1e293b; padding: 14px 18px; border-radius: 10px; border-left: 4px solid #fbbf24;">
      <div style="background: #d97706; width: 28px; height: 28px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: bold; flex-shrink: 0;">4</div>
      <div style="flex: 1;">
        <strong style="color: #fbbf24;">Smart DB Fallback Engine (Cơ chế phòng vệ)</strong>
        <div style="color: #94a3b8; font-size: 13px;">Nếu không có API Key hoặc kết nối LLM gặp sự cố, hệ thống tự động bóc tách từ khóa trả lời ngay từ CSDL nội bộ ➔ <strong>Đảm bảo 100% không bao giờ văng lỗi</strong>.</div>
      </div>
    </div>
  </div>
</div>

---

## 📦 Sơ đồ 3: Vòng Đời Đơn Hàng & Kích Hoạt Bảo Hành Điện Tử (E-Warranty State Machine)

Sơ đồ quy trình chuyển trạng thái đơn hàng và các hành động nguyên tử tự động đi kèm.

<div style="background: #0f172a; padding: 26px; border-radius: 16px; color: #f8fafc; font-family: system-ui, -apple-system, sans-serif; border: 1px solid #334155; margin: 20px 0;">
  <div style="text-align: center; margin-bottom: 24px;">
    <span style="background: #064e3b; color: #6ee7b7; padding: 4px 12px; border-radius: 20px; font-size: 12px; font-weight: 600; text-transform: uppercase;">Lifecycle & Automation Trigger</span>
    <h3 style="margin: 8px 0 4px; font-size: 20px; color: #ffffff;">Order Status & E-Warranty Automation Lifecycle</h3>
  </div>

  <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 14px; text-align: center;">
    <!-- Step A -->
    <div style="background: #1e293b; padding: 16px; border-radius: 10px; border: 1px solid #eab308;">
      <div style="color: #eab308; font-weight: bold; font-size: 14px; margin-bottom: 6px;">1. PENDING</div>
      <div style="font-size: 12px; color: #cbd5e1; line-height: 1.5;">Khách đặt hàng. Kiểm tra tồn kho nguyên tử & trừ kho ngay trong $transaction.</div>
    </div>

    <!-- Step B -->
    <div style="background: #1e293b; padding: 16px; border-radius: 10px; border: 1px solid #38bdf8;">
      <div style="color: #38bdf8; font-weight: bold; font-size: 14px; margin-bottom: 6px;">2. APPROVED</div>
      <div style="font-size: 12px; color: #cbd5e1; line-height: 1.5;">Admin kiểm tra đơn, xác nhận thông tin và phân công Shipper giao hàng.</div>
    </div>

    <!-- Step C -->
    <div style="background: #1e293b; padding: 16px; border-radius: 10px; border: 1px solid #818cf8;">
      <div style="color: #818cf8; font-weight: bold; font-size: 14px; margin-bottom: 6px;">3. SHIPPING</div>
      <div style="font-size: 12px; color: #cbd5e1; line-height: 1.5;">Đơn hàng đang trên đường giao. Theo dõi công nợ COD và trạng thái kiện hàng.</div>
    </div>

    <!-- Step D -->
    <div style="background: #1e293b; padding: 16px; border-radius: 10px; border: 1px solid #22c55e;">
      <div style="color: #22c55e; font-weight: bold; font-size: 14px; margin-bottom: 6px;">4. DELIVERED</div>
      <div style="font-size: 12px; color: #cbd5e1; line-height: 1.5;">
        <strong style="color: #4ade80;">TỰ ĐỘNG TRIGGER:</strong><br>
        • Sinh mã bảo hành <code>BH-XXXX</code><br>
        • Kích hoạt thời hạn 12-24 tháng<br>
        • Tích điểm hội viên (Silver ➔ Gold ➔ Platinum)
      </div>
    </div>
  </div>
</div>
