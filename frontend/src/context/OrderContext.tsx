import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import {
  placeOrder,
  updateDemoOrderStatus,
  type CreateOrderInput,
} from '../services/orderService';
import type { Order, OrderStatus } from '../types';
import { orderNumbersMatch } from '../utils/orderNumber';
import { safeReadStorage } from '../utils/validators';

const ORDERS_STORAGE_KEY = 'shag_demo_orders_v1';

function isValidOrdersArray(value: unknown): value is Order[] {
  return (
    Array.isArray(value) &&
    value.every(
      (item) =>
        item &&
        typeof item === 'object' &&
        typeof (item as Order).id === 'string' &&
        Array.isArray((item as Order).items) &&
        typeof (item as Order).status === 'string',
    )
  );
}

interface OrderContextValue {
  orders: Order[];
  latestOrder: Order | null;
  placeDemoOrder: (input: CreateOrderInput) => Promise<Order>;
  findOrderById: (id: string) => Order | null;
  setDemoOrderStatus: (id: string, status: OrderStatus) => Promise<Order | null>;
}

const OrderContext = createContext<OrderContextValue | undefined>(undefined);

export function OrderProvider({ children }: { children: ReactNode }) {
  const [orders, setOrders] = useState<Order[]>(() =>
    safeReadStorage<Order[]>(ORDERS_STORAGE_KEY, [], isValidOrdersArray),
  );

  const placeDemoOrder = useCallback(async (input: CreateOrderInput): Promise<Order> => {
    const created = await placeOrder(input);
    setOrders((prev) => [created, ...prev]);
    return created;
  }, []);

  const findOrderById = useCallback(
    (id: string): Order | null => {
      return orders.find((order) => orderNumbersMatch(order.id, id)) ?? null;
    },
    [orders],
  );

  const setDemoOrderStatus = useCallback(
    async (id: string, status: OrderStatus): Promise<Order | null> => {
      const updated = await updateDemoOrderStatus(id, status);
      if (updated) {
        setOrders((prev) => prev.map((order) => (order.id === id ? updated : order)));
      }
      return updated;
    },
    [],
  );

  const value = useMemo<OrderContextValue>(
    () => ({
      orders,
      latestOrder: orders[0] ?? null,
      placeDemoOrder,
      findOrderById,
      setDemoOrderStatus,
    }),
    [orders, placeDemoOrder, findOrderById, setDemoOrderStatus],
  );

  return <OrderContext.Provider value={value}>{children}</OrderContext.Provider>;
}

export function useOrderContext(): OrderContextValue {
  const ctx = useContext(OrderContext);
  if (!ctx) {
    throw new Error('useOrderContext must be used within OrderProvider');
  }
  return ctx;
}
