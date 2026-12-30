import {
  CanActivate, ExecutionContext, ForbiddenException, Injectable, SetMetadata, UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Role } from '@prisma/client';
import { PrismaService } from '../prisma.service';

const IS_PUBLIC = 'isPublic';
const ROLES = 'roles';

/** Mark a route as reachable without logging in. Everything else requires a valid token. */
export const Public = () => SetMetadata(IS_PUBLIC, true);

/** Restrict a route to the given roles (on top of being logged in). */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES, roles);

export interface AuthUser { sub: string; email: string; role: Role }

/**
 * Global guard: every route requires a valid Bearer token unless marked @Public(),
 * and routes marked @Roles(...) additionally require one of those roles.
 * The account is re-checked on every request, so a deactivated or re-roled account loses access immediately.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private reflector: Reflector, private jwt: JwtService, private p: PrismaService) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const targets = [ctx.getHandler(), ctx.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets)) return true;

    const req = ctx.switchToHttp().getRequest();
    const [scheme, token] = (req.headers.authorization || '').split(' ');
    if (scheme !== 'Bearer' || !token) throw new UnauthorizedException('LOGIN_REQUIRED');

    let claims: AuthUser;
    try {
      claims = this.jwt.verify<AuthUser>(token);
    } catch {
      throw new UnauthorizedException('SESSION_EXPIRED');
    }

    const user = await this.p.user.findUnique({ where: { id: claims.sub }, select: { id: true, email: true, role: true, active: true } });
    if (!user || !user.active) throw new UnauthorizedException('SESSION_EXPIRED');
    req.user = { sub: user.id, email: user.email, role: user.role } satisfies AuthUser;

    const roles = this.reflector.getAllAndOverride<Role[]>(ROLES, targets);
    if (roles?.length && !roles.includes(user.role)) throw new ForbiddenException('NOT_ALLOWED');
    return true;
  }
}
