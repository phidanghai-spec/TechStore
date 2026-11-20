import { Router } from 'express';
import { AdminProductController } from '../controllers/admin-product.controller';
import { AdminUserController } from '../controllers/admin-user.controller';
import { AdminCouponController } from '../controllers/admin-coupon.controller';
import { AdminModerationController } from '../controllers/admin-moderation.controller';
import { AdminOrderController } from '../controllers/admin-order.controller';
import { WarrantyController } from '../controllers/warranty.controller';
import { verifyToken, requireAdmin } from '../middleware/auth.middleware';

const router = Router();

router.use(verifyToken, requireAdmin);

// Product Management
router.get('/products', AdminProductController.getAllProducts);
router.post('/products', AdminProductController.createProduct);
router.put('/products/:id', AdminProductController.updateProduct);
router.delete('/products/:id', AdminProductController.deleteProduct);
router.post('/products/:id/stock-in', AdminProductController.stockIn);
router.post('/products/:id/stock-out', AdminProductController.stockOut);
router.get('/stock-movements', AdminProductController.getStockMovements);

// User Management
router.get('/users', AdminUserController.getAllUsers);
router.post('/users', AdminUserController.createUser);
router.put('/users/:id', AdminUserController.updateUser);
router.put('/users/:id/password', AdminUserController.resetUserPassword);
router.put('/users/:id/lock', AdminUserController.toggleLockUser);

// Warranty Management
router.get('/warranties', WarrantyController.getWarranties);
router.put('/warranties/:id', WarrantyController.updateWarrantyStatus);

// Coupon Management
router.get('/coupons', AdminCouponController.getAllCoupons);
router.post('/coupons', AdminCouponController.createCoupon);
router.put('/coupons/:id', AdminCouponController.updateCoupon);
router.put('/coupons/:id/toggle', AdminCouponController.toggleCoupon);
router.delete('/coupons/:id', AdminCouponController.deleteCoupon);

// Q&A and Review Moderation
router.get('/qnas', AdminModerationController.getQnas);
router.put('/qnas/:id/answer', AdminModerationController.answerQna);
router.delete('/qnas/:id', AdminModerationController.deleteQna);
router.get('/reviews', AdminModerationController.getReviews);
router.put('/reviews/:id/toggle', AdminModerationController.toggleReviewApproval);

// Order Management & Stats
router.get('/orders', AdminOrderController.getAllOrders);
router.put('/orders/:id/status', AdminOrderController.updateOrderStatus);
router.get('/stats', AdminOrderController.getStatistics);

export default router;
