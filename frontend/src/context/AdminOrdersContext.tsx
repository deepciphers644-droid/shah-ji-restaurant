import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { INITIAL_ADMIN_ORDERS } from '../data/adminOperations';
import { INITIAL_ADMIN_RIDERS } from '../data/adminRestaurantOps';
import { apiRequest } from '../lib/apiClient';
import { getSocket } from '../lib/socketClient';
import type {
  AdminManagedOrder,
  AdminOrderStatus,
  AdminRider,
} from '../types/admin';
import { useAuth } from './AuthContext';
import { useToast } from '../hooks';

interface AdminOrdersContextValue {
  orders: AdminManagedOrder[];
  riders: AdminRider[];
  newOrdersCount: number;
  isLiveConnected: boolean;
  updateOrderStatus: (
    orderId: string,
    nextStatus: AdminOrderStatus,
    note: string,
  ) => AdminManagedOrder | undefined;
  assignRider: (
    orderId: string,
    riderId: string,
  ) => { order?: AdminManagedOrder; riderName?: string };
  addRider: (rider: AdminRider & { email?: string; password?: string }) => void;
  updateRider: (
    riderId: string,
    patch: Partial<AdminRider> & { email?: string; password?: string },
  ) => void;
  removeRider: (riderId: string) => void;
  refreshLiveData: () => Promise<void>;
}

const AdminOrdersContext = createContext<AdminOrdersContextValue | null>(null);

function formatNowTime(): string {
  return new Date().toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function AdminOrdersProvider({ children }: { children: ReactNode }) {
  const { user, isAuthenticated } = useAuth();
  const { showToast } = useToast();
  const [orders, setOrders] = useState<AdminManagedOrder[]>(INITIAL_ADMIN_ORDERS);
  const [riders, setRiders] = useState<AdminRider[]>(INITIAL_ADMIN_RIDERS);
  const [isLiveConnected, setIsLiveConnected] = useState(false);

  const canAccessAdminApi =
    isAuthenticated && (user?.role === 'ADMIN' || user?.role === 'STAFF');

  const refreshLiveData = useCallback(async () => {
    if (!canAccessAdminApi) return;
    try {
      const [liveOrders, liveRiders] = await Promise.all([
        apiRequest<AdminManagedOrder[]>('/api/admin/orders'),
        apiRequest<AdminRider[]>('/api/admin/riders'),
      ]);
      if (Array.isArray(liveOrders)) setOrders(liveOrders);
      if (Array.isArray(liveRiders)) setRiders(liveRiders);
      setIsLiveConnected(true);
    } catch {
      // Keep current state if momentarily unreachable
    }
  }, [canAccessAdminApi]);

  useEffect(() => {
    if (!canAccessAdminApi) {
      setIsLiveConnected(false);
      return;
    }

    void refreshLiveData();
    const socket = getSocket();

    const handleNewOrder = (newOrder: AdminManagedOrder) => {
      setOrders((prev) => {
        if (prev.some((o) => o.id === newOrder.id)) return prev;
        return [newOrder, ...prev];
      });
      showToast(
        `New Order ${newOrder.orderNumber} received from ${newOrder.customerName}!`,
        'success',
      );
    };

    const handleOrderUpdated = (updated: AdminManagedOrder) => {
      setOrders((prev) =>
        prev.map((o) => (o.id === updated.id ? { ...o, ...updated } : o)),
      );
    };

    const handleRiderUpdated = (updated: AdminRider) => {
      setRiders((prev) => {
        const exists = prev.some((r) => r.id === updated.id);
        return exists
          ? prev.map((r) => (r.id === updated.id ? { ...r, ...updated } : r))
          : [updated, ...prev];
      });
    };

    const handleRiderLocation = (payload: {
      orderId: string;
      riderId: string;
      lat: number;
      lng: number;
      etaMinutes?: number | null;
      distanceKm?: number | null;
      recordedAt: string;
    }) => {
      setRiders((prev) =>
        prev.map((r) =>
          r.id === payload.riderId
            ? {
                ...r,
                activeLat: payload.lat,
                activeLng: payload.lng,
                ...({ lastKnownLat: payload.lat, lastKnownLng: payload.lng, lastLocationAt: payload.recordedAt } as Partial<AdminRider>),
              }
            : r,
        ),
      );
      setOrders((prev) =>
        prev.map((o) =>
          o.id === payload.orderId
            ? ({
                ...o,
                riderLastLat: payload.lat,
                riderLastLng: payload.lng,
                riderLastLocationAt: payload.recordedAt,
                etaMinutes: payload.etaMinutes ?? (o as { etaMinutes?: number }).etaMinutes,
                distanceKm: payload.distanceKm ?? (o as { distanceKm?: number }).distanceKm,
              } as AdminManagedOrder)
            : o,
        ),
      );
    };

    const handleDeliveryCompleted = (payload: {
      orderNumber: string;
      riderName: string;
    }) => {
      showToast(
        `Order ${payload.orderNumber} delivered by ${payload.riderName}!`,
        'success',
      );
    };

    socket.on('order:new', handleNewOrder);
    socket.on('order:updated', handleOrderUpdated);
    socket.on('rider:updated', handleRiderUpdated);
    socket.on('rider:location', handleRiderLocation);
    socket.on('delivery:completed', handleDeliveryCompleted);

    return () => {
      socket.off('order:new', handleNewOrder);
      socket.off('order:updated', handleOrderUpdated);
      socket.off('rider:updated', handleRiderUpdated);
      socket.off('rider:location', handleRiderLocation);
      socket.off('delivery:completed', handleDeliveryCompleted);
    };
  }, [canAccessAdminApi, refreshLiveData, showToast]);

  const newOrdersCount = useMemo(
    () => orders.filter((order) => order.status === 'New').length,
    [orders],
  );

  const updateOrderStatus = useCallback(
    (orderId: string, nextStatus: AdminOrderStatus, note: string) => {
      const target = orders.find((o) => o.id === orderId);
      if (!target) return undefined;

      setOrders((prev) =>
        prev.map((order) => {
          if (order.id !== orderId) return order;
          const nextPaymentStatus =
            nextStatus === 'Completed'
              ? 'Paid'
              : nextStatus === 'Cancelled' && order.paymentMethod === 'Online Transfer'
                ? 'Refunded'
                : order.paymentStatus;

          return {
            ...order,
            status: nextStatus,
            paymentStatus: nextPaymentStatus,
            timeline: [
              ...order.timeline,
              {
                id: `tl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                status: nextStatus,
                timestamp: formatNowTime(),
                note,
              },
            ],
          };
        }),
      );

      if (canAccessAdminApi) {
        void apiRequest<AdminManagedOrder>(`/api/admin/orders/${orderId}/status`, {
          method: 'PATCH',
          body: JSON.stringify({ status: nextStatus, note }),
        })
          .then((updated) => {
            setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
          })
          .catch(() => {
            showToast('Could not sync status update to server.', 'error');
          });
      }

      return target;
    },
    [orders, canAccessAdminApi, showToast],
  );

  const assignRider = useCallback(
    (orderId: string, riderId: string) => {
      const target = orders.find((o) => o.id === orderId);
      if (!target) return {};

      if (!riderId) {
        const prevOrders = orders;
        const prevRiders = riders;
        const prevRiderId = target.assignedRiderId;

        setOrders((prev) =>
          prev.map((order) =>
            order.id === orderId
              ? {
                  ...order,
                  assignedRiderId: undefined,
                  assignedRiderName: undefined,
                  assignedRiderPhone: undefined,
                }
              : order,
          ),
        );
        if (prevRiderId) {
          setRiders((prev) =>
            prev.map((rider) => {
              if (rider.id !== prevRiderId) return rider;
              const nextAssigned = rider.assignedOrderNumbers.filter(
                (num) => num !== target.orderNumber,
              );
              return nextAssigned.length === 0
                ? {
                    ...rider,
                    assignedOrderNumbers: nextAssigned,
                    availability: 'Available',
                    deliveryStatus: 'Idle',
                  }
                : { ...rider, assignedOrderNumbers: nextAssigned };
            }),
          );
        }

        if (canAccessAdminApi) {
          void apiRequest<{ order: AdminManagedOrder; rider: AdminRider | null }>(
            `/api/admin/orders/${orderId}/unassign-rider`,
            {
              method: 'POST',
              body: JSON.stringify({}),
            },
          )
            .then((result) => {
              setOrders((prev) =>
                prev.map((o) => (o.id === result.order.id ? result.order : o)),
              );
              if (result.rider) {
                const updatedRider = result.rider;
                setRiders((prev) =>
                  prev.map((r) => (r.id === updatedRider.id ? updatedRider : r)),
                );
              }
            })
            .catch((err: unknown) => {
              setOrders(prevOrders);
              setRiders(prevRiders);
              const message =
                err instanceof Error && err.message.trim()
                  ? err.message
                  : 'Could not unassign rider on server.';
              showToast(message, 'error');
            });
        }

        return { order: target };
      }

      const rider = riders.find((r) => r.id === riderId);
      if (!rider) return { order: target };

      setOrders((prev) =>
        prev.map((order) =>
          order.id === orderId
            ? {
                ...order,
                assignedRiderId: rider.id,
                assignedRiderName: rider.name,
                assignedRiderPhone: rider.phone,
                timeline: [
                  ...order.timeline,
                  {
                    id: `tl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                    status: order.status,
                    timestamp: formatNowTime(),
                    note: `Delivery assigned to rider ${rider.name} (${rider.phone}).`,
                  },
                ],
              }
            : order,
        ),
      );

      if (canAccessAdminApi) {
        void apiRequest<{ order: AdminManagedOrder; rider: AdminRider }>(
          `/api/admin/orders/${orderId}/assign-rider`,
          {
            method: 'POST',
            body: JSON.stringify({ riderId }),
          },
        )
          .then((result) => {
            setOrders((prev) =>
              prev.map((o) => (o.id === result.order.id ? result.order : o)),
            );
            setRiders((prev) =>
              prev.map((r) => (r.id === result.rider.id ? result.rider : r)),
            );
          })
          .catch(() => {
            showToast('Could not assign rider on server.', 'error');
          });
      }

      return { order: target, riderName: rider.name };
    },
    [orders, riders, canAccessAdminApi, showToast],
  );

  const addRider = useCallback(
    (rider: AdminRider & { email?: string; password?: string }) => {
      if (canAccessAdminApi) {
        void apiRequest<AdminRider>('/api/admin/riders', {
          method: 'POST',
          body: JSON.stringify({
            name: rider.name,
            phone: rider.phone,
            vehicleLabel: rider.vehicleLabel,
            branchName: rider.branchName,
            availability: rider.availability,
            email: rider.email || undefined,
            password: rider.password || undefined,
          }),
        })
          .then((created) => {
            setRiders((prev) => [created, ...prev.filter((r) => r.id !== created.id)]);
          })
          .catch(() => {
            showToast('Failed to save rider on server.', 'error');
          });
      } else {
        setRiders((prev) => [rider, ...prev]);
      }
    },
    [canAccessAdminApi, showToast],
  );

  const updateRider = useCallback(
    (
      riderId: string,
      patch: Partial<AdminRider> & { email?: string; password?: string },
    ) => {
      setRiders((prev) =>
        prev.map((rider) => (rider.id === riderId ? { ...rider, ...patch } : rider)),
      );
      if (canAccessAdminApi) {
        void apiRequest<AdminRider>(`/api/admin/riders/${riderId}`, {
          method: 'PATCH',
          body: JSON.stringify(patch),
        })
          .then((updated) => {
            setRiders((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
          })
          .catch(() => {
            showToast('Failed to update rider on server.', 'error');
          });
      }
    },
    [canAccessAdminApi, showToast],
  );

  const removeRider = useCallback(
    (riderId: string) => {
      setRiders((prev) => prev.filter((rider) => rider.id !== riderId));
      if (canAccessAdminApi) {
        void apiRequest(`/api/admin/riders/${riderId}`, { method: 'DELETE' }).catch(() => {
          showToast('Failed to remove rider on server.', 'error');
        });
      }
    },
    [canAccessAdminApi, showToast],
  );

  const value = useMemo(
    () => ({
      orders,
      riders,
      newOrdersCount,
      isLiveConnected,
      updateOrderStatus,
      assignRider,
      addRider,
      updateRider,
      removeRider,
      refreshLiveData,
    }),
    [
      orders,
      riders,
      newOrdersCount,
      isLiveConnected,
      updateOrderStatus,
      assignRider,
      addRider,
      updateRider,
      removeRider,
      refreshLiveData,
    ],
  );

  return (
    <AdminOrdersContext.Provider value={value}>
      {children}
    </AdminOrdersContext.Provider>
  );
}

export function useAdminOrders(): AdminOrdersContextValue {
  const ctx = useContext(AdminOrdersContext);
  if (!ctx) {
    throw new Error('useAdminOrders must be used within an AdminOrdersProvider');
  }
  return ctx;
}
