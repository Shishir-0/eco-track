import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { RequestUser } from '../common/decorators/current-user.decorator';
import { PrismaService } from '../common/prisma/prisma.service';

export interface JwtPayload {
  sub: string;
  email: string;
  role: string;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    const isProd = configService.get<string>('NODE_ENV') === 'production';
    const secret =
      configService.get<string>('JWT_ACCESS_SECRET') ||
      configService.get<string>('AUTH_SECRET') ||
      (isProd ? '' : 'dev_secret_change_me');
    if (!secret || secret.startsWith('replace_with_')) {
      throw new Error('JWT_ACCESS_SECRET or AUTH_SECRET must be configured in production');
    }
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: secret,
    });
  }

  async validate(payload: JwtPayload): Promise<RequestUser> {
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      include: {
        userInstitutions: {
          where: { isPrimary: true },
          take: 1,
        },
      },
    });

    if (!user || !user.isActive || user.deletedAt) {
      throw new UnauthorizedException('User account is inactive or unavailable');
    }

    const membership = user.userInstitutions[0];
    return {
      id: user.id,
      email: user.email,
      role: user.role,
      institutionId: membership?.institutionId ?? null,
      departmentId: membership?.departmentId ?? null,
    };
  }
}
