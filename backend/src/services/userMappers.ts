import { AccountStatus, Prisma, UserRole } from '@prisma/client';
import type {
  AdminStaffMember,
  AdminStaffRole,
  AdminStaffStatus,
} from '../db/seed-data/types/admin.ts';
import type { PublicUserRecord } from '../db/store.ts';
import type { ServerUserRole } from '../utils/auth.ts';

export const prismaUserAuthInclude = {
  riderProfile: {
    select: {
      id: true,
      branch: {
        select: {
          name: true,
        },
      },
    },
  },
} satisfies Prisma.UserInclude;

export type PrismaUserWithAuthRelations = Prisma.UserGetPayload<{
  include: typeof prismaUserAuthInclude;
}>;

export function formatStaffLastActiveLabel(date: Date | null | undefined): string {
  if (!date) return 'Never';
  const day = String(date.getDate()).padStart(2, '0');
  const month = date.toLocaleString('en-US', { month: 'short' });
  const year = date.getFullYear();
  let hours = date.getHours();
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const period = hours >= 12 ? 'pm' : 'am';
  hours = hours % 12 || 12;
  return `${day}-${month}-${year}, ${hours}:${minutes} ${period}`;
}

export function mapPrismaRoleToServerRole(role: UserRole): ServerUserRole {
  return role;
}

export function mapPrismaRoleToStaffRole(role: UserRole): AdminStaffRole {
  if (role === UserRole.ADMIN) return 'Admin';
  if (role === UserRole.RIDER) return 'Rider';
  return 'Staff';
}

export function mapStaffRoleToPrismaRole(role: AdminStaffRole): UserRole {
  if (role === 'Admin') return UserRole.ADMIN;
  if (role === 'Rider') return UserRole.RIDER;
  return UserRole.STAFF;
}

export function mapPrismaStatusToFrontendStatus(status: AccountStatus): AdminStaffStatus {
  return status === AccountStatus.ACTIVE ? 'Active' : 'Inactive';
}

export function mapFrontendStatusToPrismaStatus(status: AdminStaffStatus): AccountStatus {
  return status === 'Active' ? AccountStatus.ACTIVE : AccountStatus.INACTIVE;
}

export function toPrismaPublicUser(user: PrismaUserWithAuthRelations): PublicUserRecord {
  return {
    id: user.id,
    name: user.name,
    email: user.email ?? '',
    phone: user.phone,
    role: mapPrismaRoleToServerRole(user.role),
    status: mapPrismaStatusToFrontendStatus(user.status),
    branchName: user.riderProfile?.branch?.name ?? '',
    riderId: user.riderProfile?.id,
    hasPassword: Boolean(user.passwordHash),
    lastActiveAt: user.updatedAt.toISOString(),
    createdAt: user.createdAt.toISOString(),
  };
}

export function toPrismaStaffMemberView(user: PrismaUserWithAuthRelations): AdminStaffMember {
  return {
    id: user.id,
    name: user.name,
    email: user.email ?? '',
    phone: user.phone,
    role: mapPrismaRoleToStaffRole(user.role),
    status: mapPrismaStatusToFrontendStatus(user.status),
    branchName: user.riderProfile?.branch?.name ?? '',
    lastActiveLabel: formatStaffLastActiveLabel(user.updatedAt),
  };
}

export function getPrismaUniqueConflictField(err: Prisma.PrismaClientKnownRequestError): string | null {
  const target = err.meta?.target;
  if (Array.isArray(target)) {
    const joined = target.map(String).join(',').toLowerCase();
    if (joined.includes('email')) return 'email';
    if (joined.includes('phone')) return 'phone';
  }
  if (typeof target === 'string') {
    const lower = target.toLowerCase();
    if (lower.includes('email')) return 'email';
    if (lower.includes('phone')) return 'phone';
  }
  return null;
}
