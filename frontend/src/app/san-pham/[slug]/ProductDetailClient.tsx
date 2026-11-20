'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import Header from '../../../components/Header';
import Footer from '../../../components/Footer';
import dynamic from 'next/dynamic';
const ChatWidget = dynamic(() => import('../../../components/ChatWidget'), { ssr: false });
import { validateProductImage } from '../../../utils/image';

const BACKEND_URL = process.env.NEXT_PUBLIC_API_URL || 'https://techstore-backend-l1zs.onrender.com';

interface ProductReviewItem {
  rating: number;
  comment: string;
  createdAt: string;
  user?: { fullName?: string } | null;
}

interface ProductQnaItem {
  question: string;
  answer?: string | null;
  user?: { fullName?: string } | null;
}

interface ProductDetailItem {
  id: string;
  slug: string;
  name: string;
  brand: string;
  originalPrice: number;
  salePrice: number;
  price?: number;
  stock: number;
  status: string;
  imageUrl: string;
  description: string;
  avgRating?: number;
  ratingsCount?: number;
  category?: { name?: string; slug: string };
  reviews?: ProductReviewItem[];
  qnas?: ProductQnaItem[];
}

export default function ProductDetailClient({ initialProduct }: { initialProduct: ProductDetailItem }) {
  const [product, setProduct] = useState<ProductDetailItem>(initialProduct);
  const [quantity, setQuantity] = useState(1);
  const [user, setUser] = useState<{ id?: string; fullName?: string } | null>(null);
  const [relatedProducts, setRelatedProducts] = useState<ProductDetailItem[]>([]);

  // Lưu lịch sử xem sản phẩm gần đây (VIỆC 2)
  useEffect(() => {
    if (!product?.id) return;
    try {
      const raw = localStorage.getItem('recently_viewed');
      let list: Partial<ProductDetailItem>[] = raw ? JSON.parse(raw) : [];
      list = list.filter((p) => p.id !== product.id);
      list.unshift({
        id: product.id,
        slug: product.slug,
        name: product.name,
        originalPrice: product.originalPrice || product.price,
        salePrice: product.salePrice || product.price,
        stock: product.stock,
        status: product.status || 'NORMAL',
        imageUrl: product.imageUrl,
        brand: product.brand,
        avgRating: product.avgRating,
        ratingsCount: product.ratingsCount,
      });
      list = list.slice(0, 8);
      localStorage.setItem('recently_viewed', JSON.stringify(list));
    } catch (e) { /* ignore */ }
  }, [product?.id]);

  // Lấy danh sách sản phẩm liên quan cùng danh mục (VIỆC 3)
  useEffect(() => {
    const categorySlug = product?.category?.slug;
    if (!categorySlug) return;
    fetch(`${BACKEND_URL}/api/products?category=${categorySlug}&limit=8`)
      .then((res) => res.json())
      .then((data) => {
        const filtered = ((data.products || []) as ProductDetailItem[]).filter((p) => p.id !== product.id);
        setRelatedProducts(filtered.slice(0, 4));
      })
      .catch(() => setRelatedProducts([]));
  }, [product?.category?.slug, product?.id]);

  // Tính phần trăm giảm giá sản phẩm
  const discountPercent = product && product.originalPrice > product.salePrice 
    ? Math.round(((product.originalPrice - product.salePrice) / product.originalPrice) * 100) 
    : 0;

  // Tính số tiền được giảm và giá thanh toán cuối cùng
  const discountAmount = product ? Math.round(product.originalPrice * (discountPercent / 100)) : 0;
  const finalPrice = product ? (discountPercent > 0 ? product.originalPrice - discountAmount : product.salePrice) : 0;

  // Kiểm tra đường dẫn hình ảnh sản phẩm hợp lệ
  const displayImage = product ? validateProductImage(product.imageUrl, product) || '' : '';

  // Khai báo state cho Form Đánh giá (Review)
  const [rating, setRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewError, setReviewError] = useState('');
  const [reviewSuccess, setReviewSuccess] = useState('');
  const [canReview, setCanReview] = useState(false);
  const [reviewReason, setReviewReason] = useState('');

  // Khai báo state cho Form Hỏi & Đáp (Q&A)
  const [questionText, setQuestionText] = useState('');
  const [qnaError, setQnaError] = useState('');
  const [qnaSuccess, setQnaSuccess] = useState('');

  // Đọc thông tin người dùng đã đăng nhập từ localStorage
  useEffect(() => {
    const storedUser = localStorage.getItem('user');
    if (storedUser) {
      try {
        const parsed = JSON.parse(storedUser);
        Promise.resolve().then(() => setUser(parsed));
      } catch {
        Promise.resolve().then(() => setUser(null));
      }
    }
  }, []);

  // Check if user is allowed to review
  useEffect(() => {
    let active = true;
    const checkPurchase = async () => {
      const token = localStorage.getItem('token');
      if (!token) {
        if (active) {
          setCanReview(false);
          setReviewReason('Bạn vui lòng đăng nhập để đánh giá sản phẩm.');
        }
        return;
      }
      try {
        const res = await fetch(`${BACKEND_URL}/api/reviews/check-purchase?productId=${product.id}`, {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });
        if (!active) return;
        if (res.ok) {
          const data = await res.json();
          setCanReview(data.canReview);
          setReviewReason(data.reason || '');
        } else {
          setCanReview(false);
          setReviewReason('Lỗi kiểm tra quyền đánh giá.');
        }
      } catch {
        if (active) {
          setCanReview(false);
          setReviewReason('Lỗi kết nối máy chủ.');
        }
      }
    };
    if (product?.id && user) {
      checkPurchase();
    } else {
      Promise.resolve().then(() => {
        if (active) {
          setCanReview(false);
          setReviewReason('Bạn vui lòng đăng nhập để đánh giá sản phẩm.');
        }
      });
    }
    return () => {
      active = false;
    };
  }, [product?.id, user]);

  // Fetch product detail (to refresh reviews/Q&As after submission)
  const fetchProductDetail = async () => {
    if (!product || !product.slug) return;
    try {
      const res = await fetch(`${BACKEND_URL}/api/products/${product.slug}`);
      if (res.ok) {
        const data = await res.json();
        setProduct(data);
      }
    } catch (err) {
      console.error(err);
    }
  };

  if (!product) {
    return (
      <>
        <Header />
        <div className="text-center py-5 text-white bg-black min-vh-50 d-flex align-items-center justify-content-center">
          <div>
            <p className="fs-4 mb-3">Sản phẩm không tồn tại hoặc đã bị ẩn.</p>
            <a href="/shop" className="btn btn-primary btn-sm">Quay lại cửa hàng</a>
          </div>
        </div>
        <Footer />
      </>
    );
  }

  // Parse product specs
  let specs: Record<string, string> = {};
  try {
    specs = JSON.parse(product.description);
  } catch (e) {
    specs = { 'Mô tả': product.description };
  }

  const handleAddToCart = () => {
    if (product.stock <= 0) return;

    const storedCart = localStorage.getItem('cart');
    let cartItems = [];
    if (storedCart) {
      try {
        cartItems = JSON.parse(storedCart);
      } catch (err) {
        cartItems = [];
      }
    }

    const existingIndex = cartItems.findIndex((item: { productId: string }) => item.productId === product.id);
    if (existingIndex > -1) {
      cartItems[existingIndex].quantity += quantity;
      cartItems[existingIndex].price = finalPrice; // Keep it consistent
    } else {
      cartItems.push({
        productId: product.id,
        name: product.name,
        price: finalPrice, // Save finalPrice
        imageUrl: displayImage,
        quantity: quantity,
        maxStock: product.stock
      });
    }

    localStorage.setItem('cart', JSON.stringify(cartItems));
    window.dispatchEvent(new Event('cart-updated'));

    alert(`Đã thêm ${quantity} sản phẩm "${product.name}" vào giỏ hàng thành công!`);
  };

  // Submit Review
  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setReviewError('');
    setReviewSuccess('');

    const token = localStorage.getItem('token');
    if (!token) {
      setReviewError('Bạn vui lòng đăng nhập để đánh giá sản phẩm.');
      return;
    }

    try {
      const res = await fetch(`${BACKEND_URL}/api/reviews`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          productId: product.id,
          rating,
          comment: reviewComment
        })
      });

      const data = await res.json();
      if (res.ok) {
        setReviewSuccess('Đăng đánh giá thành công! Cảm ơn ý kiến của bạn.');
        setReviewComment('');
        fetchProductDetail(); // Reload review history
      } else {
        setReviewError(data.message || 'Không thể đăng đánh giá.');
      }
    } catch (err) {
      setReviewError('Lỗi kết nối máy chủ. Vui lòng thử lại sau.');
    }
  };

  // Submit Q&A
  const handleQnaSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setQnaError('');
    setQnaSuccess('');

    const token = localStorage.getItem('token');
    if (!token) {
      setQnaError('Bạn vui lòng đăng nhập để gửi câu hỏi.');
      return;
    }

    try {
      const res = await fetch(`${BACKEND_URL}/api/qnas`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          productId: product.id,
          question: questionText
        })
      });

      const data = await res.json();
      if (res.ok) {
        setQnaSuccess('Gửi câu hỏi thành công! Cửa hàng sẽ duyệt và phản hồi bạn sớm.');
        setQuestionText('');
        fetchProductDetail();
      } else {
        setQnaError(data.message || 'Không thể gửi câu hỏi.');
      }
    } catch (err) {
      setQnaError('Lỗi kết nối máy chủ. Vui lòng thử lại sau.');
    }
  };

  return (
    <>
      <Header />
      <div className="bg-black text-white py-5">
        <div className="container-fluid px-md-5">
          
          {/* Breadcrumbs */}
          <nav aria-label="breadcrumb" className="mb-4">
            <ol className="breadcrumb">
              <li className="breadcrumb-item"><Link href="/" className="text-secondary text-decoration-none">Trang chủ</Link></li>
              <li className="breadcrumb-item"><a href={`/shop?category=${product.category?.slug}`} className="text-secondary text-decoration-none">{product.category?.name}</a></li>
              <li className="breadcrumb-item active text-white" aria-current="page">{product.name}</li>
            </ol>
          </nav>

          {/* Product Basic Info Row */}
          <div className="row g-5 mb-5">
            {/* Image Box */}
            <div className="col-md-6">
              <div className="bg-dark p-4 rounded border border-secondary d-flex align-items-center justify-content-center overflow-hidden position-relative" style={{ minHeight: '400px' }}>
                {product.stock === 0 && (
                  product.status === 'HOT' ? (
                    <div className="hot-sold-out-overlay fs-5 py-2 px-3 bg-danger text-white">CHÁY HÀNG</div>
                  ) : (
                    <div className="sold-out-overlay fs-5 py-2 px-3" style={{ backgroundColor: '#555555' }}>HẾT HÀNG</div>
                  )
                )}
                <Image 
                  src={displayImage || 'https://placehold.co/600x600/1a1a1a/ffffff?text=TechStore'} 
                  alt={product.name || 'Ảnh chi tiết sản phẩm'} 
                  fill
                  sizes="(max-width: 768px) 100vw, 50vw"
                  style={{ objectFit: 'contain', padding: '16px' }}
                />
              </div>
            </div>

            {/* Info Box */}
            <div className="col-md-6">
              <span className="badge bg-primary text-uppercase mb-2">{product.brand}</span>
              <h2 className="fw-bold mb-2">{product.name}</h2>
              
              {/* Star Rating details */}
              <div className="d-flex align-items-center gap-2 mb-3">
                {product.ratingsCount === 0 ? (
                  <span className="text-secondary fs-7">Chưa có đánh giá</span>
                ) : (
                  <>
                    <span className="text-warning fs-5">
                      {'★'.repeat(Math.round(product.avgRating || 0)) + '☆'.repeat(5 - Math.round(product.avgRating || 0))}
                    </span>
                    <span className="text-secondary fs-7">
                      ({product.avgRating?.toFixed(1)}) • {product.ratingsCount} đánh giá
                    </span>
                  </>
                )}
                <span className="text-secondary">|</span>
                <span className={`fw-bold ${product.stock > 0 ? 'text-success' : 'text-danger'}`}>
                  {product.stock > 0 ? `Còn hàng (${product.stock} sản phẩm)` : 'Hết hàng'}
                </span>
              </div>

              {/* Price Row */}
              <div className="d-flex align-items-center gap-3 bg-dark p-3 rounded mb-4 border border-secondary">
                <h3 className="text-primary m-0 fw-bold">
                  {new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(finalPrice)}
                </h3>
                {product.originalPrice > product.salePrice && (
                  <>
                    <span className="text-decoration-line-through text-secondary fs-5">
                      {new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(product.originalPrice)}
                    </span>
                    <span className="badge bg-danger">
                      Tiết kiệm {discountPercent}%
                    </span>
                  </>
                )}
              </div>

              <p className="text-secondary mb-4">{specs.detail || 'Không có mô tả chi tiết thêm.'}</p>

              {/* Add to Cart Actions */}
              {product.stock > 0 && (
                <div className="d-flex gap-3 mb-4 flex-wrap align-items-center">
                  <div className="d-flex align-items-center border border-secondary rounded bg-dark">
                    <button 
                      onClick={() => setQuantity(prev => Math.max(1, prev - 1))}
                      className="btn text-white px-3 border-0 fs-5"
                    >-</button>
                    <span className="px-3 fw-bold">{quantity}</span>
                    <button 
                      onClick={() => setQuantity(prev => Math.min(product.stock, prev + 1))}
                      className="btn text-white px-3 border-0 fs-5"
                    >+</button>
                  </div>
                  <button onClick={handleAddToCart} className="btn btn-primary btn-lg px-5 rounded-pill">
                    Thêm vào giỏ hàng
                  </button>
                </div>
              )}

            </div>
          </div>

          <hr className="border-secondary my-5" />

          {/* Product Specifications & Tabs Row */}
          <div className="row g-5">
            {/* Specs Table */}
            <div className="col-lg-6">
              <h4 className="text-white text-uppercase fs-6 mb-4 border-start border-primary border-3 ps-2">Thông số kỹ thuật</h4>
              <div className="table-responsive rounded border border-secondary bg-dark">
                <table className="table table-dark table-striped table-hover m-0 fs-7">
                  <tbody>
                    {Object.keys(specs).filter(key => key !== 'detail').map((key, i) => (
                      <tr key={i}>
                        <td className="text-secondary fw-bold border-secondary py-3 ps-3" style={{ width: '150px' }}>{key}</td>
                        <td className="text-white border-secondary py-3">{specs[key]}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Q&A and Reviews Section */}
            <div className="col-lg-6">
              <nav className="mb-4">
                <div className="nav nav-tabs border-secondary" id="nav-tab" role="tablist">
                  <button className="nav-link active bg-black text-white border-secondary" id="nav-reviews-tab" data-bs-toggle="tab" data-bs-target="#nav-reviews" type="button" role="tab" aria-controls="nav-reviews" aria-selected="true">
                    Đánh giá ({product.reviews?.length || 0})
                  </button>
                  <button className="nav-link bg-black text-white border-secondary" id="nav-qnas-tab" data-bs-toggle="tab" data-bs-target="#nav-qnas" type="button" role="tab" aria-controls="nav-qnas" aria-selected="false">
                    Hỏi đáp ({product.qnas?.length || 0})
                  </button>
                </div>
              </nav>

              <div className="tab-content" id="nav-tabContent">
                
                {/* 1. REVIEWS TAB */}
                <div className="tab-pane fade show active" id="nav-reviews" role="tabpanel" aria-labelledby="nav-reviews-tab">
                  {/* Write Review Form */}
                  {!user ? (
                    <div className="bg-dark p-3 rounded border border-secondary mb-4 text-center fs-7 text-secondary">
                      Bạn vui lòng đăng nhập để đánh giá sản phẩm.
                    </div>
                  ) : canReview ? (
                    <div className="bg-dark p-4 rounded border border-secondary mb-4">
                      <h5 className="fs-7 text-white mb-3">Viết đánh giá của bạn</h5>
                      {reviewError && <div className="alert alert-danger py-2 fs-7">{reviewError}</div>}
                      {reviewSuccess && <div className="alert alert-success py-2 fs-7">{reviewSuccess}</div>}
                      
                      <form onSubmit={handleReviewSubmit}>
                        <div className="mb-3 d-flex align-items-center gap-2">
                          <span className="fs-7 text-secondary">Số sao:</span>
                          <div className="stars text-warning fs-5">
                            {[1, 2, 3, 4, 5].map((star) => (
                              <span 
                                key={star} 
                                onClick={() => setRating(star)} 
                                className="cursor-pointer mx-1"
                              >
                                {star <= rating ? '★' : '☆'}
                              </span>
                            ))}
                          </div>
                        </div>
                        <div className="mb-3">
                          <textarea 
                            className="form-control bg-black border-secondary text-white fs-7" 
                            rows={3}
                            required
                            value={reviewComment}
                            onChange={(e) => setReviewComment(e.target.value)}
                            placeholder="Chia sẻ nhận xét của bạn về sản phẩm này..."
                          ></textarea>
                        </div>
                        <button type="submit" className="btn btn-primary btn-sm">Gửi đánh giá</button>
                      </form>
                    </div>
                  ) : (
                    <div className="bg-dark p-3 rounded border border-secondary mb-4 text-center fs-7 text-secondary">
                      {reviewReason || 'Bạn phải mua sản phẩm này và đơn hàng đã giao mới được review.'}
                    </div>
                  )}

                  {/* Reviews List */}
                  <div className="d-flex flex-column gap-3">
                    {(!product.reviews || product.reviews.length === 0) && (
                      <p className="text-secondary fs-7 text-center">Chưa có đánh giá nào cho sản phẩm này.</p>
                    )}
                    {product.reviews?.map((rev, i) => (
                      <div key={i} className="border-bottom border-secondary pb-3">
                        <div className="d-flex justify-content-between mb-2">
                          <strong className="fs-7 text-white">{rev.user?.fullName}</strong>
                          <span className="text-warning fs-8">{'★'.repeat(rev.rating) + '☆'.repeat(5 - rev.rating)}</span>
                        </div>
                        <p className="fs-7 text-secondary m-0">{rev.comment}</p>
                        <small className="text-secondary" style={{ fontSize: '0.65rem' }}>{new Date(rev.createdAt).toLocaleDateString('vi-VN')}</small>
                      </div>
                    ))}
                  </div>

                </div>

                {/* 2. QNAs TAB */}
                <div className="tab-pane fade" id="nav-qnas" role="tabpanel" aria-labelledby="nav-qnas-tab">
                  {/* Send Q&A Form */}
                  <div className="bg-dark p-4 rounded border border-secondary mb-4">
                    <h5 className="fs-7 text-white mb-3">Đặt câu hỏi về sản phẩm</h5>
                    {qnaError && <div className="alert alert-danger py-2 fs-7">{qnaError}</div>}
                    {qnaSuccess && <div className="alert alert-success py-2 fs-7">{qnaSuccess}</div>}
                    
                    <form onSubmit={handleQnaSubmit}>
                      <div className="mb-3">
                        <input 
                          type="text" 
                          className="form-control bg-black border-secondary text-white fs-7" 
                          required
                          value={questionText}
                          onChange={(e) => setQuestionText(e.target.value)}
                          placeholder="Câu hỏi của bạn là gì? (Ví dụ: Sản phẩm có kèm sạc không?)"
                        />
                      </div>
                      <button type="submit" className="btn btn-primary btn-sm">Gửi câu hỏi</button>
                    </form>
                  </div>

                  {/* QnA List */}
                  <div className="d-flex flex-column gap-4">
                    {(!product.qnas || product.qnas.length === 0) && (
                      <p className="text-secondary fs-7 text-center">Chưa có câu hỏi nào cho sản phẩm này.</p>
                    )}
                    {product.qnas?.map((q, i) => (
                      <div key={i} className="bg-dark p-3 rounded border border-secondary">
                        <div className="mb-2">
                          <strong className="fs-7 text-white">❓ {q.user?.fullName}:</strong>
                          <p className="fs-7 text-secondary mt-1 mb-0 ps-3">{q.question}</p>
                        </div>
                        {q.answer ? (
                          <div className="bg-black p-2 rounded mt-2 border-start border-primary border-3">
                            <strong className="fs-7 text-primary">💡 Phản hồi từ Shop:</strong>
                            <p className="fs-7 text-white mt-1 mb-0 ps-2">{q.answer}</p>
                          </div>
                        ) : (
                          <span className="badge bg-secondary fs-8 mt-1">Chờ trả lời</span>
                        )}
                      </div>
                    ))}
                  </div>

                </div>

              </div>
            </div>

          </div>

        </div>
      </div>
      {relatedProducts.length > 0 && (
        <section className="py-5 bg-black border-top border-secondary">
          <div className="container-fluid px-md-5">
            <h4 className="text-uppercase m-0 text-white border-start border-primary border-4 ps-3 mb-4">🛒 SẢN PHẨM CÙNG DANH MỤC</h4>
            <div className="row g-3">
              {relatedProducts.map((p) => (
                <div key={p.id} className="col-6 col-md-3">
                  <a href={`/san-pham/${p.slug}`} className="text-decoration-none">
                    <div className="card bg-dark border-secondary h-100 hover-border-primary transition-all">
                      <div className="position-relative overflow-hidden" style={{ height: '160px' }}>
                        <Image 
                          src={p.imageUrl || 'https://placehold.co/600x600/1a1a1a/ffffff?text=TechStore'} 
                          alt={p.name || 'Sản phẩm liên quan'} 
                          fill
                          sizes="(max-width: 768px) 50vw, 25vw"
                          style={{ objectFit: 'contain', padding: '10px' }} 
                        />
                      </div>
                      <div className="card-body p-3">
                        <p className="text-white fs-7 fw-bold mb-1" style={{ minHeight: '2.4em' }}>{p.name}</p>
                        <p className="text-primary fw-bold fs-7 mb-0">
                          {new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(p.salePrice || p.originalPrice || 0)}
                        </p>
                      </div>
                    </div>
                  </a>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      <ChatWidget />
      <Footer />
    </>
  );
}
