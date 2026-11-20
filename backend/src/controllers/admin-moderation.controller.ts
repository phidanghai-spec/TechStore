import { Request, Response } from 'express';
import prisma from '../services/prisma.service';

export class AdminModerationController {
  public static async getQnas(req: Request, res: Response) {
    try {
      const qnas = await prisma.productQna.findMany({
        include: {
          user: { select: { fullName: true, email: true } },
          product: { select: { name: true, imageUrl: true } },
        },
        orderBy: { createdAt: 'desc' },
      });
      return res.status(200).json(qnas);
    } catch {
      return res.status(500).json({ message: 'Không thể lấy danh sách hỏi đáp.' });
    }
  }

  public static async answerQna(req: Request, res: Response) {
    const { id } = req.params;
    const { answer } = req.body;

    if (!answer) {
      return res.status(400).json({ message: 'Nội dung trả lời không được để trống.' });
    }

    try {
      const qna = await prisma.productQna.update({
        where: { id },
        data: { answer, isApproved: true },
      });
      return res.status(200).json({ message: 'Trả lời câu hỏi thành công.', qna });
    } catch {
      return res.status(500).json({ message: 'Không thể cập nhật câu trả lời.' });
    }
  }

  public static async deleteQna(req: Request, res: Response) {
    const { id } = req.params;
    try {
      await prisma.productQna.delete({ where: { id } });
      return res.status(200).json({ message: 'Xóa câu hỏi thành công.' });
    } catch {
      return res.status(500).json({ message: 'Không thể xóa câu hỏi.' });
    }
  }

  public static async getReviews(req: Request, res: Response) {
    try {
      const reviews = await prisma.productReview.findMany({
        include: {
          user: { select: { fullName: true, email: true } },
          product: { select: { name: true, imageUrl: true } },
        },
        orderBy: { createdAt: 'desc' },
      });
      return res.status(200).json(reviews);
    } catch {
      return res.status(500).json({ message: 'Không thể tải danh sách đánh giá.' });
    }
  }

  public static async toggleReviewApproval(req: Request, res: Response) {
    const { id } = req.params;
    const { isApproved } = req.body;

    try {
      const review = await prisma.productReview.update({
        where: { id },
        data: { isApproved },
      });
      return res.status(200).json({ message: 'Đã cập nhật trạng thái hiển thị đánh giá.', review });
    } catch {
      return res.status(500).json({ message: 'Không thể cập nhật đánh giá.' });
    }
  }
}
