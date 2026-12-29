// Realistic TypeScript & JSON camouflage code for Boss Mode and Split View
(function () {
  const FILES = {
    'auth.service.ts': `import { Injectable, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { createHash, timingSafeEqual } from 'crypto';
import type { SessionPayload, TokenPair, AuditContext } from '../types/auth.types';

const REFRESH_WINDOW_MS = 1000 * 60 * 15;
const MAX_RETRY_ATTEMPTS = 5;

/**
 * Handles stateless JWT issuance, rotation, and session revocation.
 * Verified against RFC-7519 clock skew constraints.
 */
@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly revocationCache = new Map<string, number>();

  constructor(
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
  ) {}

  async issueTokenPair(payload: SessionPayload, ctx: AuditContext): Promise<TokenPair> {
    const issuedAt = Math.floor(Date.now() / 1000);
    const jti = this.computeSessionDigest(payload.userId, ctx.traceId, issuedAt);

    const accessToken = await this.jwtService.signAsync(
      { sub: payload.userId, role: payload.role, scope: payload.scopes, jti },
      { expiresIn: this.config.get<string>('JWT_ACCESS_TTL', '15m') },
    );

    const refreshToken = await this.jwtService.signAsync(
      { sub: payload.userId, jti, type: 'refresh' },
      { expiresIn: this.config.get<string>('JWT_REFRESH_TTL', '7d') },
    );

    this.logger.debug(\`Issued session pair jti=\${jti.slice(0, 8)} trace=\${ctx.traceId}\`);
    return { accessToken, refreshToken, expiresAt: issuedAt + 900 };
  }

  async verifyAccessToken(rawToken: string): Promise<SessionPayload | null> {
    if (!rawToken || !rawToken.startsWith('Bearer ')) {
      return null;
    }

    const token = rawToken.slice(7).trim();
    try {
      const decoded = await this.jwtService.verifyAsync<SessionPayload & { jti: string }>(token);
      if (this.isSessionRevoked(decoded.jti)) {
        this.logger.warn(\`Rejected revoked session jti=\${decoded.jti.slice(0, 8)}\`);
        return null;
      }
      return decoded;
    } catch (err) {
      this.logger.verbose(\`Token verification failed: \${(err as Error).message}\`);
      return null;
    }
  }

  validateSignatureDigest(expectedHex: string, actualHex: string): boolean {
    const a = Buffer.from(expectedHex, 'hex');
    const b = Buffer.from(actualHex, 'hex');
    if (a.length !== b.length) return false;
    return timingSafeEqual(a, b);
  }

  pruneExpiredRevocations(now = Date.now()): number {
    let removed = 0;
    for (const [jti, expiresAt] of this.revocationCache.entries()) {
      if (expiresAt + REFRESH_WINDOW_MS < now) {
        this.revocationCache.delete(jti);
        removed += 1;
      }
    }
    return removed;
  }

  private isSessionRevoked(jti: string): boolean {
    return this.revocationCache.has(jti);
  }

  private computeSessionDigest(userId: string, traceId: string, ts: number): string {
    return createHash('sha256')
      .update(\`\${userId}:\${traceId}:\${ts}:\${MAX_RETRY_ATTEMPTS}\`)
      .digest('hex');
  }
}`,

    'token.guard.ts': `import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthService } from './auth.service';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';

@Injectable()
export class TokenGuard implements CanActivate {
  constructor(
    private readonly authService: AuthService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const authHeader: string | undefined = request.headers['authorization'];
    const session = await this.authService.verifyAccessToken(authHeader ?? '');

    if (!session) {
      throw new UnauthorizedException({
        code: 'AUTH_SESSION_INVALID',
        message: 'Access token is missing, expired, or revoked.',
        timestamp: new Date().toISOString(),
      });
    }

    request.user = session;
    return true;
  }
}`,

    'tsconfig.json': `{
  "compilerOptions": {
    "target": "ES2022",
    "module": "commonjs",
    "lib": ["ES2022"],
    "declaration": true,
    "strict": true,
    "noImplicitAny": true,
    "strictNullChecks": true,
    "noUnusedLocals": true,
    "experimentalDecorators": true,
    "emitDecoratorMetadata": true,
    "sourceMap": true,
    "outDir": "./dist",
    "baseUrl": "./",
    "incremental": true,
    "skipLibCheck": true,
    "paths": {
      "@core/*": ["src/core/*"],
      "@services/*": ["src/services/*"]
    }
  },
  "include": ["src/**/*.ts"],
  "exclude": ["node_modules", "dist"]
}`
  };

  function escapeHtml(str) {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function highlightLine(line, isJson) {
    const escaped = escapeHtml(line);
    if (isJson) {
      return escaped
        .replace(/(&quot;|")([^"]+)(")\s*:/g, '<span class="tok-prop">"$2"</span>:')
        .replace(/:\s*("[^"]*")/g, ': <span class="tok-str">$1</span>')
        .replace(/\b(true|false|null)\b/g, '<span class="tok-kw">$1</span>')
        .replace(/\b(\d+)\b/g, '<span class="tok-num">$1</span>');
    }

    // Comments
    if (/^\s*(\/\/|\/\*|\*)/.test(line)) {
      return `<span class="tok-comment">${escaped}</span>`;
    }

    // Protect strings first using placeholders
    const strings = [];
    let tokenized = escaped.replace(/('[^']*'|`[^`]*`|"[^"]*")/g, (m) => {
      const idx = strings.length;
      strings.push(`<span class="tok-str">${m}</span>`);
      return `__STR_${idx}__`;
    });

    // Keywords & control flow
    tokenized = tokenized
      .replace(/\b(import|export|from|class|const|let|private|readonly|async|new|this|type|true|false|null|undefined|boolean|string|number|void)\b/g, '<span class="tok-kw">$1</span>')
      .replace(/\b(return|if|else|for|try|catch|await|throw)\b/g, '<span class="tok-ctrl">$1</span>')
      .replace(/\b([A-Z][A-Za-z0-9_]*)\b/g, '<span class="tok-type">$1</span>')
      .replace(/\b(\d+)\b/g, '<span class="tok-num">$1</span>')
      .replace(/@([A-Za-z0-9_]+)/g, '<span class="tok-fn">@$1</span>');

    return tokenized.replace(/__STR_(\d+)__/g, (_, i) => strings[Number(i)]);
  }

  function renderFakeFile(filename, containerEl, breadcrumbEl) {
    const src = FILES[filename] || FILES['auth.service.ts'];
    const isJson = filename.endsWith('.json');
    const lines = src.split('\n');

    containerEl.innerHTML = lines
      .map((line, i) => {
        return `<div class="code-line"><span class="line-num">${i + 1}</span><span class="line-code">${highlightLine(line, isJson) || ' '}</span></div>`;
      })
      .join('');

    if (breadcrumbEl) {
      breadcrumbEl.textContent = filename;
    }
  }

  const FAKE_BOOT_LOGS = [
    { cls: 'term-dim', text: 'PS C:\\Users\\dev\\dev-workspace> npm run test:watch' },
    { cls: 'term-dim', text: '> dev-workspace@1.0.0 test:watch' },
    { cls: 'term-dim', text: '> vitest --run --reporter=verbose' },
    { cls: 'term-ok', text: ' ✓ src/services/auth.service.spec.ts (6 tests) 42ms' },
    { cls: 'term-ok', text: ' ✓ src/guards/token.guard.spec.ts (4 tests) 18ms' },
    { cls: 'term-ok', text: ' Test Files  2 passed (2) | Tests  10 passed (10)' },
    { cls: 'term-dim', text: ' Watching for file changes... press R to rerun matrix suite.' },
  ];

  window.FakeCode = {
    files: Object.keys(FILES),
    renderFakeFile,
    FAKE_BOOT_LOGS,
  };
})();
