'use client';

import { useState, useEffect, useCallback } from 'react';
import { AdminQna, AdminReview } from '@/types/admin';
import { BACKEND_URL, getAdminHeaders } from './adminUtils';

export default function AdminCskhTab() {
  const [reviews, setReviews] = useState<AdminReview[]>([]);
  const [qnas, setQnas] = useState<AdminQna[]>([]);
  const [qnaAnswerText, setQnaAnswerText] = useState('');
  const [answeringQnaId, setAnsweringQnaId] = useState<string | null>(null);

  const fetchAdminReviews = useCallback(async () => {
    try {
      const res = await fetch(`${BACKEND_URL}/api/admin/reviews`, { headers: getAdminHeaders() });
      if (res.ok) setReviews(await res.json());
    } catch (e) {
      console.error(e);
    }
  }, []);

  const fetchAdminQnas = useCallback(async () => {
    try {
      const res = await fetch(`${BACKEND_URL}/api/admin/qnas`, { headers: getAdminHeaders() });
      if (res.ok) setQnas(await res.json());
    } catch (e) {
      console.error(e);
    }
  }, []);

  useEffect(() => {
    const load = async () => {
      await Promise.all([fetchAdminReviews(), fetchAdminQnas()]);
    };
    load();
  }, [fetchAdminReviews, fetchAdminQnas]);

  const handleToggleReview = async (reviewId: string, currentApproval: boolean) => {
    try {
      const res = await fetch(`${BACKEND_URL}/api/admin/reviews/${reviewId}/toggle`, {
        method: 'PUT',
        headers: getAdminHeaders(),
        body: JSON.stringify({ isApproved: !currentApproval }),
      });
      if (res.ok) fetchAdminReviews();
    } catch (err) {
      console.error(err);
    }
  };

  const handleAnswerQnaSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!qnaAnswerText.trim() || !answeringQnaId) return;
    try {
      const res = await fetch(`${BACKEND_URL}/api/admin/qnas/${answeringQnaId}/answer`, {
        method: 'PUT',
        headers: getAdminHeaders(),
        body: JSON.stringify({ answer: qnaAnswerText }),
      });
      if (res.ok) {
        setAnsweringQnaId(null);
        setQnaAnswerText('');
        fetchAdminQnas();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteQna = async (id: string) => {
    if (!confirm('Xóa câu hỏi này?')) return;
    try {
      const res = await fetch(`${BACKEND_URL}/api/admin/qnas/${id}`, {
        method: 'DELETE',
        headers: getAdminHeaders(),
      });
      if (res.ok) fetchAdminQnas();
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div>
      <h4 className="text-white text-uppercase fs-6 mb-4 pb-2 border-bottom border-secondary">
        Duyệt Đánh giá & Hỏi đáp câu hỏi khách hàng
      </h4>

      {answeringQnaId && (
        <div className="bg-black p-3 rounded border border-primary mb-4">
          <h6 className="text-primary mb-2">Trả lời hỏi đáp của khách hàng</h6>
          <form onSubmit={handleAnswerQnaSubmit}>
            <div className="mb-3">
              <input
                type="text"
                className="form-control bg-dark border-secondary text-white fs-7"
                required
                value={qnaAnswerText}
                onChange={(e) => setQnaAnswerText(e.target.value)}
                placeholder="Nhập câu trả lời giải đáp thắc mắc..."
              />
            </div>
            <div className="d-flex gap-2">
              <button type="submit" className="btn btn-primary btn-sm px-3">
                Gửi câu trả lời
              </button>
              <button type="button" onClick={() => setAnsweringQnaId(null)} className="btn btn-outline-secondary btn-sm">
                Hủy
              </button>
            </div>
          </form>
        </div>
      )}

      <nav className="mb-4">
        <div className="nav nav-tabs border-secondary" id="admin-tab" role="tablist">
          <button
            className="nav-link active bg-transparent text-white border-secondary"
            id="admin-qna-tab"
            data-bs-toggle="tab"
            data-bs-target="#admin-qna"
            type="button"
            role="tab"
          >
            Hỏi đáp
          </button>
          <button
            className="nav-link bg-transparent text-white border-secondary"
            id="admin-review-tab"
            data-bs-toggle="tab"
            data-bs-target="#admin-review"
            type="button"
            role="tab"
          >
            Đánh giá sản phẩm
          </button>
        </div>
      </nav>

      <div className="tab-content" id="admin-tabContent">
        <div className="tab-pane fade show active" id="admin-qna" role="tabpanel">
          <div className="d-flex flex-column gap-3">
            {qnas.length === 0 && <p className="text-secondary fs-7 text-center py-4">Chưa có câu hỏi nào.</p>}
            {qnas.map((q) => (
              <div key={q.id} className="bg-black p-3 rounded border border-secondary">
                <div className="d-flex justify-content-between align-items-center">
                  <span className="fs-8 text-secondary">
                    Khách hàng: <strong>{q.user?.fullName}</strong> | Sản phẩm: <strong>{q.product?.name}</strong>
                  </span>
                  <button onClick={() => handleDeleteQna(q.id)} className="btn btn-link text-danger btn-sm p-0">
                    Xóa
                  </button>
                </div>
                <p className="fs-7 text-white fw-bold mt-2 mb-1">❓ {q.question}</p>
                {q.answer ? (
                  <p className="fs-7 text-success mt-1 mb-0 ps-3">💡 {q.answer}</p>
                ) : (
                  <button
                    onClick={() => {
                      setAnsweringQnaId(q.id);
                      setQnaAnswerText('');
                    }}
                    className="btn btn-primary btn-xs mt-2"
                  >
                    Trả lời ngay
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="tab-pane fade" id="admin-review" role="tabpanel">
          <div className="table-responsive rounded border border-secondary bg-black">
            <table className="table table-dark table-striped align-middle fs-7 m-0">
              <thead>
                <tr>
                  <th className="ps-3">Người dùng</th>
                  <th>Sản phẩm</th>
                  <th>Đánh giá sao</th>
                  <th>Nội dung bình luận</th>
                  <th>Hiển thị Web</th>
                  <th>Xóa</th>
                </tr>
              </thead>
              <tbody>
                {reviews.map((r) => (
                  <tr key={r.id}>
                    <td className="ps-3">{r.user?.fullName}</td>
                    <td className="text-truncate" style={{ maxWidth: '150px' }}>
                      {r.product?.name}
                    </td>
                    <td className="text-warning">{'★'.repeat(r.rating) + '☆'.repeat(5 - r.rating)}</td>
                    <td>{r.comment}</td>
                    <td>
                      <div className="form-check form-switch">
                        <input
                          className="form-check-input"
                          type="checkbox"
                          checked={r.isApproved}
                          onChange={() => handleToggleReview(r.id, r.isApproved)}
                        />
                      </div>
                    </td>
                    <td>
                      <button
                        onClick={() => handleToggleReview(r.id, true)}
                        className="btn btn-link text-danger btn-sm p-0"
                      >
                        Xóa
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
