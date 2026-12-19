import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { safeReadStorage, safeWriteStorage } from '../utils/validators';

const CUSTOMER_STORAGE_KEY = 'shag_customer_v1';

export interface CustomerInfo {
  name: string;
  phone: string;
}

function isValidCustomerInfo(value: unknown): value is CustomerInfo | null {
  if (value === null) return true;
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.name === 'string' &&
    candidate.name.trim().length > 0 &&
    typeof candidate.phone === 'string' &&
    candidate.phone.trim().length > 0
  );
}

interface CustomerContextValue {
  customer: CustomerInfo | null;
  saveCustomer: (info: CustomerInfo) => void;
  clearCustomer: () => void;
}

const CustomerContext = createContext<CustomerContextValue | undefined>(undefined);

export function CustomerProvider({ children }: { children: ReactNode }) {
  const [customer, setCustomer] = useState<CustomerInfo | null>(() =>
    safeReadStorage<CustomerInfo | null>(CUSTOMER_STORAGE_KEY, null, isValidCustomerInfo),
  );

  const saveCustomer = useCallback((info: CustomerInfo) => {
    const normalized: CustomerInfo = {
      name: info.name.trim(),
      phone: info.phone.trim(),
    };
    setCustomer(normalized);
    safeWriteStorage(CUSTOMER_STORAGE_KEY, normalized);
  }, []);

  const clearCustomer = useCallback(() => {
    setCustomer(null);
    try {
      localStorage.removeItem(CUSTOMER_STORAGE_KEY);
    } catch {
      // Ignore storage failures
    }
  }, []);

  const value = useMemo<CustomerContextValue>(
    () => ({
      customer,
      saveCustomer,
      clearCustomer,
    }),
    [customer, saveCustomer, clearCustomer],
  );

  return <CustomerContext.Provider value={value}>{children}</CustomerContext.Provider>;
}

export function useCustomerContext(): CustomerContextValue {
  const ctx = useContext(CustomerContext);
  if (!ctx) {
    throw new Error('useCustomerContext must be used within CustomerProvider');
  }
  return ctx;
}
