import dotenv from "dotenv";
import nodemailer from "nodemailer";
import path from "path";
import { fileURLToPath } from "url";

const __filename_compat = fileURLToPath(import.meta.url);
const __dirname_compat = path.dirname(__filename_compat);
dotenv.config({ path: path.resolve(__dirname_compat, "..", ".env") });

const targetEmail = process.argv[2];
if (!targetEmail || !targetEmail.includes("@")) {
  console.error("❌ Thiếu email đích!");
  console.error("   Cách dùng: npm run test-email -- your-email@gmail.com");
  process.exit(1);
}

const smtpHost = process.env.EMAIL_HOST || process.env.SMTP_HOST || "smtp.gmail.com";
const smtpPort = process.env.EMAIL_PORT || process.env.SMTP_PORT || "587";
const smtpUser = process.env.EMAIL_USER || process.env.SMTP_USER;
const smtpPass = process.env.EMAIL_PASS || process.env.SMTP_PASS;

console.log("\n📧 TechStore Email Test Script");
console.log("=".repeat(50));
console.log("📨 Email đích  : " + targetEmail);
console.log("🏠 SMTP Host   : " + smtpHost + ":" + smtpPort);
console.log("👤 SMTP User   : " + (smtpUser || "⚠️  CHƯA CẤU HÌNH"));
console.log("🔑 SMTP Pass   : " + (smtpPass ? "✅ đã có" : "⚠️  CHƯA CẤU HÌNH"));
console.log("=".repeat(50));

if (!smtpUser || !smtpPass) {
  console.error("\n❌ LỖI: EMAIL_USER và/hoặc EMAIL_PASS chưa được set trong .env");
  console.error("📋 Cách fix:");
  console.error("   1. Vào Gmail → Bật 2-Step Verification");
  console.error("   2. Vào https://myaccount.google.com/apppasswords");
  console.error("   3. Tạo App Password → chọn Mail & Other");
  console.error("   4. Thêm vào .env: EMAIL_USER=email@gmail.com / EMAIL_PASS=xxxx");
  process.exit(1);
}

const mockOrderId = "test-order-" + Date.now();
const mockItems = [
  { productName: "Laptop Gaming ASUS ROG Strix G16", quantity: 1, price: 14990000 },
  { productName: "Chuột Logitech MX Master 3", quantity: 2, price: 500000 },
];
const totalAmount = 15990000;
const discountAmount = 500000;
const fmtVnd = (n: number) => new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(n);

const itemsHtml = mockItems
  .map((item) =>
    "<tr>" +
    "<td style='padding:10px;border-bottom:1px solid #eee'>" + item.productName + "</td>" +
    "<td style='padding:10px;border-bottom:1px solid #eee;text-align:center'>" + item.quantity + "</td>" +
    "<td style='padding:10px;border-bottom:1px solid #eee;text-align:right'>" + fmtVnd(item.price) + "</td>" +
    "</tr>"
  )
  .join("");

const html =
  "<div style='font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:20px;border:1px solid #eee;border-radius:5px'>" +
  "<div style='background:#ff6b35;color:white;padding:10px 20px;border-radius:4px;margin-bottom:15px;font-size:12px'>🧪 ĐÂY LÀ EMAIL TEST — Dữ liệu GIẢ, không phải đơn thật</div>" +
  "<h2 style='color:#198754;text-align:center'>ĐẶT HÀNG THÀNH CÔNG!</h2>" +
  "<p>Xin chào <strong>Nguyễn Test Demo</strong>,</p>" +
  "<p>Cảm ơn bạn đã tin tưởng mua sắm tại <strong>TechStore</strong>.</p>" +
  "<h3 style='border-bottom:2px solid #198754;padding-bottom:5px;color:#333'>Thông tin đơn hàng</h3>" +
  "<p><strong>Mã đơn hàng:</strong> #" + mockOrderId.substring(0, 8).toUpperCase() + "</p>" +
  "<p><strong>SĐT:</strong> 0901234567</p>" +
  "<p><strong>Địa chỉ:</strong> 123 Đường Demo, Quận 1, TP.HCM</p>" +
  "<p><strong>Thanh toán:</strong> Ví điện tử MoMo</p>" +
  "<table style='width:100%;border-collapse:collapse;margin-top:15px'>" +
  "<thead><tr style='background:#f8f9fa'>" +
  "<th style='padding:10px;text-align:left;border-bottom:2px solid #ddd'>Sản phẩm</th>" +
  "<th style='padding:10px;text-align:center;border-bottom:2px solid #ddd;width:60px'>SL</th>" +
  "<th style='padding:10px;text-align:right;border-bottom:2px solid #ddd;width:100px'>Giá</th>" +
  "</tr></thead>" +
  "<tbody>" + itemsHtml + "</tbody>" +
  "<tfoot>" +
  "<tr><td colspan='2' style='padding:10px;text-align:right;font-weight:bold'>Giảm giá:</td><td style='padding:10px;text-align:right;color:#dc3545'>-" + fmtVnd(discountAmount) + "</td></tr>" +
  "<tr><td colspan='2' style='padding:10px;text-align:right;font-weight:bold;font-size:16px'>Tổng thanh toán:</td><td style='padding:10px;text-align:right;font-weight:bold;font-size:16px;color:#198754'>" + fmtVnd(totalAmount) + "</td></tr>" +
  "</tfoot></table>" +
  "<hr style='border:0;border-top:1px solid #eee;margin:20px 0'/>" +
  "<p style='font-size:12px;color:#777;text-align:center'>Hotline 1900 360 360. Cảm ơn bạn!</p>" +
  "</div>";

async function main() {
  const transporter = nodemailer.createTransport({
    host: smtpHost,
    port: parseInt(smtpPort),
    secure: smtpPort === "465",
    auth: { user: smtpUser, pass: smtpPass },
  });

  console.log("\n🔌 Đang kết nối SMTP server...");
  try {
    await transporter.verify();
    console.log("✅ Kết nối SMTP thành công!");
  } catch (err: any) {
    console.error("\n❌ Không thể kết nối SMTP server:", err.message);
    console.error("📋 Nguyên nhân thường gặp:");
    console.error("   • EMAIL_PASS sai (phải là Gmail App Password 16 ký tự)");
    console.error("   • Gmail chưa bật 2-Step Verification");
    console.error("   • App Password chưa tạo tại https://myaccount.google.com/apppasswords");
    process.exit(1);
  }

  console.log("\n📤 Đang gửi email test đến " + targetEmail + "...");
  try {
    const info = await transporter.sendMail({
      from: '"TechStore Store" <' + smtpUser + ">",
      to: targetEmail,
      subject: "[TechStore TEST] Xác nhận đơn hàng #" + mockOrderId.substring(0, 8).toUpperCase(),
      html,
    });
    console.log("\n✅ GỬI EMAIL THÀNH CÔNG!");
    console.log("   Message ID : " + info.messageId);
    console.log("   Gửi đến    : " + targetEmail);
    console.log("\n📬 Kiểm tra hộp thư (và mục Spam) của bạn ngay bây giờ.");
  } catch (err: any) {
    console.error("\n❌ Gửi email thất bại:", err.message);
    console.error("   Chi tiết:", err.code || err.responseCode || "");
    process.exit(1);
  }
}

main();