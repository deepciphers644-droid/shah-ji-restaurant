import { AccountStatus, Prisma, UserRole } from '@prisma/client';
import { prisma } from '../config/prisma.ts';
import { hashPassword } from '../utils/auth.ts';
import { logger } from '../utils/logger.ts';

export const INITIAL_SUPER_ADMIN_NAME = 'Usman Shah';
export const INITIAL_SUPER_ADMIN_EMAIL = 'admin@shahji.pk';
export const DEFAULT_INITIAL_ADMIN_PHONE = '0300-0000000';
export const MIN_ADMIN_INITIAL_PASSWORD_LENGTH = 8;

export type ProvisionAdminResult =
  | { status: 'created'; userId: string; email: string }
  | { status: 'password_initialized'; userId: string; email: string }
  | { status: 'already_provisioned'; userId: string; email: string }
  | { status: 'skipped_no_env'; email: string };

export interface ProvisionAdminOptions {
  /** If true, throw when ADMIN_INITIAL_PASSWORD is missing instead of skipping. */
  failOnMissingEnv?: boolean;
  /** If true, rethrow DB connectivity errors instead of warning and continuing startup. */
  failOnDbUnavailable?: boolean;
}

function isDatabaseUnavailableError(err: unknown): boolean {
  if (err instanceof Prisma.PrismaClientInitializationError) {
    return true;
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    return err.code === 'P1001' || err.code === 'P1002';
  }
  return false;
}

/**
 * Idempotent, transactional one-time provisioning for the initial Super Admin account.
 *
 * Guarantees:
 * - Only runs when ADMIN_INITIAL_PASSWORD is explicitly provided.
 * - Hashes the password with the application's scrypt password hashing utility.
 * - Never overwrites an existing admin user's stored password hash.
 * - Never claims or modifies another user's phone number on conflict.
 */
export async function ensureInitialSuperAdmin(
  options: ProvisionAdminOptions = {},
): Promise<ProvisionAdminResult> {
  const { failOnMissingEnv = false, failOnDbUnavailable = false } = options;

  const rawPassword = process.env.ADMIN_INITIAL_PASSWORD ?? '';
  if (!rawPassword || rawPassword.trim().length === 0) {
    if (failOnMissingEnv) {
      throw new Error(
        'ADMIN_INITIAL_PASSWORD is required to provision the initial Super Admin account.',
      );
    }
    return { status: 'skipped_no_env', email: INITIAL_SUPER_ADMIN_EMAIL };
  }

  if (rawPassword.length < MIN_ADMIN_INITIAL_PASSWORD_LENGTH) {
    throw new Error(
      `ADMIN_INITIAL_PASSWORD must be at least ${MIN_ADMIN_INITIAL_PASSWORD_LENGTH} characters long.`,
    );
  }

  const configuredPhone =
    process.env.ADMIN_INITIAL_PHONE?.trim() || DEFAULT_INITIAL_ADMIN_PHONE;

  try {
    const result = await prisma.$transaction(async (tx) => {
      const existingByEmail = await tx.user.findUnique({
        where: { email: INITIAL_SUPER_ADMIN_EMAIL },
        select: {
          id: true,
          email: true,
          role: true,
          status: true,
          passwordHash: true,
        },
      });

      if (existingByEmail) {
        if (existingByEmail.passwordHash) {
          return {
            status: 'already_provisioned' as const,
            userId: existingByEmail.id,
            email: INITIAL_SUPER_ADMIN_EMAIL,
          };
        }

        const updated = await tx.user.update({
          where: { id: existingByEmail.id },
          data: {
            name: INITIAL_SUPER_ADMIN_NAME,
            role: UserRole.ADMIN,
            status: AccountStatus.ACTIVE,
            passwordHash: hashPassword(rawPassword),
          },
          select: { id: true },
        });

        return {
          status: 'password_initialized' as const,
          userId: updated.id,
          email: INITIAL_SUPER_ADMIN_EMAIL,
        };
      }

      const existingByPhone = await tx.user.findUnique({
        where: { phone: configuredPhone },
        select: { id: true, email: true },
      });

      if (existingByPhone) {
        throw new Error(
          `Cannot provision initial Super Admin: phone "${configuredPhone}" is already assigned to another user. Set ADMIN_INITIAL_PHONE to a unique phone number.`,
        );
      }

      const created = await tx.user.create({
        data: {
          name: INITIAL_SUPER_ADMIN_NAME,
          email: INITIAL_SUPER_ADMIN_EMAIL,
          phone: configuredPhone,
          passwordHash: hashPassword(rawPassword),
          role: UserRole.ADMIN,
          status: AccountStatus.ACTIVE,
        },
        select: { id: true },
      });

      return {
        status: 'created' as const,
        userId: created.id,
        email: INITIAL_SUPER_ADMIN_EMAIL,
      };
    });

    if (result.status === 'created') {
      logger.info(`Initial Super Admin created (${result.email}).`);
    } else if (result.status === 'password_initialized') {
      logger.info(`Initial Super Admin password initialized (${result.email}).`);
    } else {
      logger.info(
        `Initial Super Admin already provisioned (${result.email}); existing password preserved.`,
      );
    }

    return result;
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      throw new Error(
        'Initial Super Admin provisioning encountered a duplicate email or phone conflict (P2002). Verify ADMIN_INITIAL_PHONE is unique and re-run.',
      );
    }

    if (!failOnDbUnavailable && isDatabaseUnavailableError(err)) {
      logger.warn(
        'Database is currently unavailable; skipping initial Super Admin provisioning during startup.',
      );
      return { status: 'skipped_no_env', email: INITIAL_SUPER_ADMIN_EMAIL };
    }

    throw err;
  }
}
