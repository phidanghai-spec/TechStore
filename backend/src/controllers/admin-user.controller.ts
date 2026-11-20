import { Request, Response } from 'express';
import bcrypt from 'bcrypt';
import { Prisma } from '@prisma/client';
import prisma from '../services/prisma.service';

export class AdminUserController {
  public static async getAllUsers(req: Request, res: Response) {
    try {
      const users = await prisma.user.findMany({
        select: {
          id: true,
          email: true,
          fullName: true,
          phone: true,
          address: true,
          dob: true,
          role: true,
          loyaltyPoints: true,
          rank: true,
          isLocked: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'desc' },
      });
      return res.status(200).json(users);
    } catch (error) {
      console.error('Get users error:', error);
      return res.status(500).json({ message: 'Không thể lấy danh sách người dùng.' });
    }
  }

  public static async toggleLockUser(req: Request, res: Response) {
    const { id } = req.params;
    const { isLocked } = req.body;

    if (isLocked === undefined) {
      return res.status(400).json({ message: 'Vui lòng cung cấp trạng thái khóa (isLocked).' });
    }

    try {
      const user = await prisma.user.findUnique({ where: { id } });
      if (!user) {
        return res.status(404).json({ message: 'Người dùng không tồn tại.' });
      }
      if (user.role === 'ADMIN') {
        return res.status(400).json({ message: 'Không thể khóa tài khoản của Quản trị viên.' });
      }

      const updatedUser = await prisma.user.update({
        where: { id },
        data: { isLocked },
        select: { id: true, email: true, fullName: true, isLocked: true },
      });

      return res.status(200).json({
        message: isLocked ? 'Đã khóa tài khoản thành công.' : 'Đã mở khóa tài khoản.',
        user: updatedUser,
      });
    } catch (error) {
      console.error('Toggle lock user error:', error);
      return res.status(500).json({ message: 'Lỗi hệ thống khi cập nhật trạng thái tài khoản.' });
    }
  }

  public static async createUser(req: Request, res: Response) {
    const { email, password, fullName, phone, address, address2, bankAccount, dob, role, loyaltyPoints, rank, deposit } = req.body;

    if (!email || !password || !fullName || !phone || !address || !dob) {
      return res.status(400).json({ message: 'Vui lòng điền đầy đủ các trường bắt buộc: Email, mật khẩu, họ tên, số điện thoại, địa chỉ 1, ngày sinh.' });
    }

    try {
      const existingUser = await prisma.user.findUnique({ where: { email } });
      if (existingUser) {
        return res.status(400).json({ message: 'Email này đã được sử dụng.' });
      }

      const hashedPassword = await bcrypt.hash(password, 10);
      const user = await prisma.user.create({
        data: {
          email,
          password: hashedPassword,
          fullName,
          phone,
          address,
          address2: address2 || null,
          bankAccount: bankAccount || null,
          dob: new Date(dob),
          role: role || 'CUSTOMER',
          loyaltyPoints: parseInt(loyaltyPoints || 0),
          rank: rank || 'SILVER',
          deposit: parseFloat(deposit || 0),
        },
      });

      const { password: _pwd, ...userWithoutPassword } = user;
      void _pwd;
      return res.status(201).json({ message: 'Tạo tài khoản người dùng mới thành công.', user: userWithoutPassword });
    } catch (error) {
      console.error('Admin create user error:', error);
      return res.status(500).json({ message: 'Lỗi hệ thống khi tạo người dùng.' });
    }
  }

  public static async updateUser(req: Request, res: Response) {
    const { id } = req.params;
    const { fullName, phone, address, address2, bankAccount, dob, role, loyaltyPoints, rank, deposit } = req.body;

    try {
      const dataToUpdate: Prisma.UserUpdateInput = {};
      if (fullName !== undefined) dataToUpdate.fullName = fullName;
      if (phone !== undefined) dataToUpdate.phone = phone;
      if (address !== undefined) dataToUpdate.address = address;
      if (address2 !== undefined) dataToUpdate.address2 = address2 || null;
      if (bankAccount !== undefined) dataToUpdate.bankAccount = bankAccount || null;
      if (dob !== undefined) dataToUpdate.dob = new Date(dob);
      if (role !== undefined) dataToUpdate.role = role;
      if (loyaltyPoints !== undefined) dataToUpdate.loyaltyPoints = parseInt(loyaltyPoints);
      if (rank !== undefined) dataToUpdate.rank = rank;
      if (deposit !== undefined) dataToUpdate.deposit = parseFloat(deposit);

      const user = await prisma.user.update({
        where: { id },
        data: dataToUpdate,
      });

      const { password: _pwd, ...userWithoutPassword } = user;
      void _pwd;
      return res.status(200).json({ message: 'Cập nhật thông tin người dùng thành công.', user: userWithoutPassword });
    } catch (error) {
      console.error('Admin update user error:', error);
      return res.status(500).json({ message: 'Lỗi hệ thống khi cập nhật người dùng.' });
    }
  }

  public static async resetUserPassword(req: Request, res: Response) {
    const { id } = req.params;
    const { newPassword } = req.body;

    if (!newPassword) {
      return res.status(400).json({ message: 'Vui lòng cung cấp mật khẩu mới.' });
    }

    try {
      const hashedPassword = await bcrypt.hash(newPassword, 10);
      await prisma.user.update({
        where: { id },
        data: { password: hashedPassword },
      });

      return res.status(200).json({ message: 'Đặt lại mật khẩu người dùng thành công.' });
    } catch (error) {
      console.error('Admin reset user password error:', error);
      return res.status(500).json({ message: 'Lỗi hệ thống khi đặt lại mật khẩu.' });
    }
  }
}
