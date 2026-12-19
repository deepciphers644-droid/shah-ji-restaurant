import { Router } from 'express';
import {
  claimInitialAdminSetup,
  findUserByEmail,
  findUserById,
  getPrimaryAdminEmail,
  isAdminSetupNeeded,
  toPublicUser,
  touchUserLastActive,
} from '../db/store.ts';
import { requireAuth } from '../middleware/auth.ts';
import { ApiError } from '../utils/apiError.ts';
import {
  signAuthToken,
  verifyAdminEnvPassword,
  verifyPassword,
} from '../utils/auth.ts';
import { loginSchema, setupAdminSchema } from '../validators/apiSchemas.ts';

const authRoutes = Router();

authRoutes.get('/status', (_req, res) => {
  res.json({
    success: true,
    data: {
      needsAdminSetup: isAdminSetupNeeded(),
      adminEmailHint: getPrimaryAdminEmail(),
    },
  });
});

authRoutes.post('/setup-admin', (req, res, next) => {
  const parsed = setupAdminSchema.safeParse(req.body);
  if (!parsed.success) {
    next(ApiError.badRequest(parsed.error.issues[0]?.message ?? 'Invalid setup input', 'VALIDATION_ERROR'));
    return;
  }

  try {
    const admin = claimInitialAdminSetup(parsed.data);
    const token = signAuthToken({
      sub: admin.id,
      email: admin.email,
      name: admin.name,
      role: admin.role,
      riderId: admin.riderId,
    });

    res.status(201).json({
      success: true,
      message: 'Admin account configured successfully.',
      data: {
        token,
        user: toPublicUser(admin),
      },
    });
  } catch (err) {
    if (err instanceof Error && err.message === 'ADMIN_ALREADY_CONFIGURED') {
      next(ApiError.conflict('Admin account is already configured. Please sign in.', 'ADMIN_ALREADY_CONFIGURED'));
      return;
    }
    next(err);
  }
});

authRoutes.post('/login', (req, res, next) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    next(ApiError.badRequest(parsed.error.issues[0]?.message ?? 'Invalid login credentials.', 'VALIDATION_ERROR'));
    return;
  }

  const { email, password } = parsed.data;
  const user = findUserByEmail(email);

  if (!user || user.status !== 'Active') {
    next(ApiError.unauthorized('Invalid email or password.', 'INVALID_CREDENTIALS'));
    return;
  }

  // Env-configured ADMIN_INITIAL_PASSWORD overrides stored claim hash for ADMIN accounts
  const envAdminMatch = user.role === 'ADMIN' && verifyAdminEnvPassword(password);
  const storedMatch = verifyPassword(password, user.passwordHash);

  if (!envAdminMatch && !storedMatch) {
    next(ApiError.unauthorized('Invalid email or password.', 'INVALID_CREDENTIALS'));
    return;
  }

  touchUserLastActive(user.id);

  const token = signAuthToken({
    sub: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    riderId: user.riderId,
  });

  res.json({
    success: true,
    message: 'Signed in successfully.',
    data: {
      token,
      user: toPublicUser(user),
    },
  });
});

authRoutes.get('/me', requireAuth, (req, res, next) => {
  const user = findUserById(req.auth!.sub);
  if (!user || user.status !== 'Active') {
    next(ApiError.unauthorized('Account is no longer active.', 'AUTH_INVALID'));
    return;
  }
  res.json({
    success: true,
    data: {
      user: toPublicUser(user),
    },
  });
});

authRoutes.post('/logout', (_req, res) => {
  // Stateless Bearer token cleared from client memory
  res.json({
    success: true,
    message: 'Signed out.',
  });
});

export { authRoutes };
