import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { UserRole } from '@prisma/client';
import * as argon2 from 'argon2';
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'crypto';
import { promisify } from 'util';

const scryptAsync = promisify(scrypt);
import { AuditService } from '../common/audit/audit.service';
import { PrismaService } from '../common/prisma/prisma.service';
import {
  ForgotPasswordDto,
  LoginDto,
  RegisterDto,
  ResetPasswordDto,
  VerifyEmailDto,
} from './dto/auth.dto';

export interface AuthResponsePayload {
  accessToken: string;
  user: ReturnType<AuthService['serializeUser']>;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly auditService: AuditService,
  ) {}

  private hashOpaqueToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  serializeUser(user: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    avatarUrl: string | null;
    role: UserRole;
    isEmailVerified: boolean;
    onboardingCompleted: boolean;
    sustainabilityPoints: number;
    currentStreak: number;
    longestStreak: number;
    timezone: string;
    userInstitutions?: Array<{
      institutionId: string;
      departmentId: string | null;
      institution: { name: string };
      department: { name: string } | null;
    }>;
  }) {
    const primary = user.userInstitutions?.[0];
    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      avatarUrl: user.avatarUrl,
      role: user.role,
      isEmailVerified: user.isEmailVerified,
      onboardingCompleted: user.onboardingCompleted,
      sustainabilityPoints: user.sustainabilityPoints,
      currentStreak: user.currentStreak,
      longestStreak: user.longestStreak,
      timezone: user.timezone,
      institutionId: primary?.institutionId ?? null,
      institutionName: primary?.institution.name ?? null,
      departmentId: primary?.departmentId ?? null,
      departmentName: primary?.department?.name ?? null,
    };
  }

  private async issueTokens(
    user: { id: string; email: string; role: UserRole },
    meta?: { userAgent?: string; ipAddress?: string },
  ) {
    const accessToken = await this.jwtService.signAsync({
      sub: user.id,
      email: user.email,
      role: user.role,
    });

    const rawRefreshToken = randomBytes(48).toString('hex');
    const tokenHash = this.hashOpaqueToken(rawRefreshToken);
    const refreshDays = Number(this.configService.get('JWT_REFRESH_EXPIRES_DAYS') ?? 7);
    const expiresAt = new Date(Date.now() + refreshDays * 24 * 60 * 60 * 1000);

    const refreshRecord = await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash,
        userAgent: meta?.userAgent ?? null,
        ipAddress: meta?.ipAddress ?? null,
        expiresAt,
      },
    });

    return { accessToken, rawRefreshToken, refreshTokenId: refreshRecord.id, expiresAt };
  }

  async register(dto: RegisterDto, meta?: { ipAddress?: string }) {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (existing) {
      throw new ConflictException('An account with this email already exists');
    }

    const passwordHash = await argon2.hash(dto.password, { type: argon2.argon2id });
    const rawVerificationToken = randomBytes(24).toString('hex');

    const user = await this.prisma.user.create({
      data: {
        email: normalizedEmail,
        passwordHash,
        firstName: dto.firstName.trim(),
        lastName: dto.lastName.trim(),
        role: UserRole.USER,
        isEmailVerified: false,
        emailVerificationToken: this.hashOpaqueToken(rawVerificationToken),
        timezone: dto.timezone ?? 'Asia/Kolkata',
        notificationPreference: { create: {} },
      },
      include: {
        userInstitutions: {
          where: { isPrimary: true },
          include: { institution: true, department: true },
        },
      },
    });

    await this.auditService.log({
      actorId: user.id,
      action: 'AUTH_REGISTER',
      entityType: 'User',
      entityId: user.id,
      ipAddress: meta?.ipAddress,
    });

    if (this.configService.get('NODE_ENV') !== 'production') {
      this.logger.log(`Email verification token for ${user.email}: ${rawVerificationToken}`);
    }

    return {
      message: 'Registration successful. Please verify your email to continue.',
      user: this.serializeUser(user),
      ...(this.configService.get('NODE_ENV') !== 'production'
        ? { devVerificationToken: rawVerificationToken }
        : {}),
    };
  }

  async verifyEmail(dto: VerifyEmailDto) {
    const tokenHash = this.hashOpaqueToken(dto.token.trim());
    const user = await this.prisma.user.findFirst({
      where: { emailVerificationToken: tokenHash, deletedAt: null },
    });

    if (!user) {
      throw new BadRequestException('Invalid or expired verification token');
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        isEmailVerified: true,
        emailVerificationToken: null,
      },
    });

    await this.auditService.log({
      actorId: user.id,
      action: 'AUTH_VERIFY_EMAIL',
      entityType: 'User',
      entityId: user.id,
    });

    return { message: 'Email verified successfully' };
  }

  async login(dto: LoginDto, meta?: { userAgent?: string; ipAddress?: string }) {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
      include: {
        userInstitutions: {
          where: { isPrimary: true },
          include: { institution: true, department: true },
        },
      },
    });

    if (!user || !user.isActive || user.deletedAt) {
      throw new UnauthorizedException('Invalid email or password');
    }

    let passwordValid = false;
    if (user.passwordHash.startsWith('scrypt$')) {
      const [, salt, hexKey] = user.passwordHash.split('$');
      if (salt && hexKey) {
        const derived = (await scryptAsync(dto.password, salt, 64)) as Buffer;
        const keyBuf = Buffer.from(hexKey, 'hex');
        passwordValid = derived.length === keyBuf.length && timingSafeEqual(derived, keyBuf);
      }
    } else {
      passwordValid = await argon2.verify(user.passwordHash, dto.password);
    }
    if (!passwordValid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const tokens = await this.issueTokens(user, meta);

    await this.auditService.log({
      actorId: user.id,
      institutionId: user.userInstitutions[0]?.institutionId,
      action: 'AUTH_LOGIN',
      entityType: 'User',
      entityId: user.id,
      ipAddress: meta?.ipAddress,
    });

    return {
      accessToken: tokens.accessToken,
      refreshToken: tokens.rawRefreshToken,
      refreshExpiresAt: tokens.expiresAt,
      user: this.serializeUser(user),
    };
  }

  async refresh(rawRefreshToken: string | undefined, meta?: { userAgent?: string; ipAddress?: string }) {
    if (!rawRefreshToken) {
      throw new UnauthorizedException('Refresh token is missing');
    }

    const tokenHash = this.hashOpaqueToken(rawRefreshToken);
    const existingToken = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: {
        user: {
          include: {
            userInstitutions: {
              where: { isPrimary: true },
              include: { institution: true, department: true },
            },
          },
        },
      },
    });

    if (!existingToken) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    // Reuse detection: if already revoked, revoke all active tokens for user
    if (existingToken.revokedAt) {
      await this.prisma.refreshToken.updateMany({
        where: { userId: existingToken.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await this.auditService.log({
        actorId: existingToken.userId,
        action: 'AUTH_REFRESH_REUSE_DETECTED',
        entityType: 'RefreshToken',
        entityId: existingToken.id,
        ipAddress: meta?.ipAddress,
      });
      throw new UnauthorizedException('Refresh token reuse detected; all sessions revoked');
    }

    if (existingToken.expiresAt < new Date() || !existingToken.user.isActive || existingToken.user.deletedAt) {
      throw new UnauthorizedException('Refresh session expired');
    }

    const newTokens = await this.issueTokens(existingToken.user, meta);
    await this.prisma.refreshToken.update({
      where: { id: existingToken.id },
      data: {
        revokedAt: new Date(),
        replacedByTokenId: newTokens.refreshTokenId,
      },
    });

    return {
      accessToken: newTokens.accessToken,
      refreshToken: newTokens.rawRefreshToken,
      refreshExpiresAt: newTokens.expiresAt,
      user: this.serializeUser(existingToken.user),
    };
  }

  async logout(rawRefreshToken: string | undefined, userId?: string) {
    if (rawRefreshToken) {
      const tokenHash = this.hashOpaqueToken(rawRefreshToken);
      await this.prisma.refreshToken.updateMany({
        where: { tokenHash, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    if (userId) {
      await this.auditService.log({
        actorId: userId,
        action: 'AUTH_LOGOUT',
        entityType: 'User',
        entityId: userId,
      });
    }
    return { message: 'Logged out successfully' };
  }

  async forgotPassword(dto: ForgotPasswordDto) {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({ where: { email: normalizedEmail } });

    if (!user || !user.isActive || user.deletedAt) {
      return { message: 'If an account matches this email, password reset instructions have been issued.' };
    }

    const rawResetToken = randomBytes(24).toString('hex');
    await this.prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash: this.hashOpaqueToken(rawResetToken),
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      },
    });

    if (this.configService.get('NODE_ENV') !== 'production') {
      this.logger.log(`Password reset token for ${user.email}: ${rawResetToken}`);
    }

    return {
      message: 'If an account matches this email, password reset instructions have been issued.',
      ...(this.configService.get('NODE_ENV') !== 'production'
        ? { devResetToken: rawResetToken }
        : {}),
    };
  }

  async resetPassword(dto: ResetPasswordDto) {
    const tokenHash = this.hashOpaqueToken(dto.token.trim());
    const resetRecord = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash },
    });

    if (!resetRecord || resetRecord.usedAt || resetRecord.expiresAt < new Date()) {
      throw new BadRequestException('Invalid or expired password reset token');
    }

    const passwordHash = await argon2.hash(dto.newPassword, { type: argon2.argon2id });

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: resetRecord.userId },
        data: { passwordHash },
      }),
      this.prisma.passwordResetToken.update({
        where: { id: resetRecord.id },
        data: { usedAt: new Date() },
      }),
      this.prisma.refreshToken.updateMany({
        where: { userId: resetRecord.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);

    await this.auditService.log({
      actorId: resetRecord.userId,
      action: 'AUTH_PASSWORD_RESET',
      entityType: 'User',
      entityId: resetRecord.userId,
    });

    return { message: 'Password updated successfully. Please sign in again.' };
  }

  async getMe(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        userInstitutions: {
          where: { isPrimary: true },
          include: { institution: true, department: true },
        },
      },
    });
    if (!user) {
      throw new UnauthorizedException('User not found');
    }
    return this.serializeUser(user);
  }

  async getSessions(userId: string) {
    return this.prisma.refreshToken.findMany({
      where: { userId, revokedAt: null, expiresAt: { gt: new Date() } },
      select: {
        id: true,
        userAgent: true,
        ipAddress: true,
        createdAt: true,
        expiresAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async revokeSession(userId: string, sessionId: string) {
    await this.prisma.refreshToken.updateMany({
      where: { id: sessionId, userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return { message: 'Session revoked' };
  }
}
