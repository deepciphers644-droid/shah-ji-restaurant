import {
  AlertCircle,
  Bike,
  CheckCircle2,
  LocateFixed,
  LogOut,
  MapPin,
  Navigation,
  PackageCheck,
  Phone,
  RefreshCw,
  Store,
  User,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AdminBrandLogo, AdminCard, AdminStatusBadge } from '../../components/admin';
import { LiveDeliveryMap } from '../../components/map/LiveDeliveryMap';
import { Button } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../hooks';
import { apiRequest } from '../../lib/apiClient';
import { getSocket } from '../../lib/socketClient';
import type { AdminManagedOrder } from '../../types/admin';
import { formatPKR } from '../../utils/formatPKR';

interface RiderOrderRecord extends AdminManagedOrder {
  pickupLat?: number;
  pickupLng?: number;
  deliveryLat?: number;
  deliveryLng?: number;
  riderLastLat?: number;
  riderLastLng?: number;
  riderAcceptedAt?: string;
  pickedUpAt?: string;
  deliveredAt?: string;
  etaMinutes?: number;
  distanceKm?: number;
  riderDeliveryStatus?: string;
}

export function RiderAppPage() {
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [orders, setOrders] = useState<RiderOrderRecord[]>([]);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionBusy, setActionBusy] = useState(false);

  const [gpsActive, setGpsActive] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [currentCoords, setCurrentCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [routeEta, setRouteEta] = useState<{ distanceKm: number; etaMinutes: number } | null>(null);
  const watchIdRef = useRef<number | null>(null);

  const loadAssignments = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest<RiderOrderRecord[]>('/api/rider/assignments');
      setOrders(data);
      setSelectedOrderId((prev) => {
        if (prev && data.some((o) => o.id === prev)) return prev;
        const activeFirst = data.find(
          (o) => o.status !== 'Completed' && o.status !== 'Cancelled',
        );
        return activeFirst?.id ?? data[0]?.id ?? null;
      });
    } catch {
      showToast('Could not load assigned deliveries.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    document.title = 'Rider App | Sha G Fast Food';
    void loadAssignments();

    const socket = getSocket();
    const handleOrderUpdate = (updated: RiderOrderRecord) => {
      setOrders((prev) => {
        const exists = prev.some((o) => o.id === updated.id);
        return exists
          ? prev.map((o) => (o.id === updated.id ? { ...o, ...updated } : o))
          : [updated, ...prev];
      });
      setSelectedOrderId((prev) => prev ?? updated.id);
    };

    socket.on('rider:order-updated', handleOrderUpdate);
    return () => {
      socket.off('rider:order-updated', handleOrderUpdate);
    };
  }, [loadAssignments]);

  const activeOrder = orders.find((o) => o.id === selectedOrderId) ?? null;

  const stopGpsWatch = useCallback(() => {
    if (watchIdRef.current !== null && 'geolocation' in navigator) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setGpsActive(false);
  }, []);

  useEffect(() => {
    return () => {
      stopGpsWatch();
    };
  }, [stopGpsWatch]);

  const sendLocation = useCallback(
    async (orderId: string, coords: { lat: number; lng: number; accuracyM?: number; heading?: number; speedMps?: number }) => {
      setCurrentCoords({ lat: coords.lat, lng: coords.lng });
      try {
        const res = await apiRequest<{
          lat: number;
          lng: number;
          etaMinutes: number | null;
          distanceKm: number | null;
        }>(`/api/rider/assignments/${orderId}/location`, {
          method: 'POST',
          body: JSON.stringify(coords),
        });
        setOrders((prev) =>
          prev.map((o) =>
            o.id === orderId
              ? {
                  ...o,
                  riderLastLat: res.lat,
                  riderLastLng: res.lng,
                  etaMinutes: res.etaMinutes ?? o.etaMinutes,
                  distanceKm: res.distanceKm ?? o.distanceKm,
                }
              : o,
          ),
        );
      } catch {
        // Ignore transient network hiccups while moving
      }
    },
    [],
  );

  const startLiveGps = useCallback(() => {
    if (!activeOrder) return;
    if (!('geolocation' in navigator)) {
      setGpsError('GPS is not supported on this browser or device.');
      return;
    }
    setGpsError(null);
    stopGpsWatch();

    const targetOrderId = activeOrder.id;
    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        setGpsActive(true);
        setGpsError(null);
        void sendLocation(targetOrderId, {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          accuracyM: position.coords.accuracy,
          heading:
            typeof position.coords.heading === 'number' &&
            Number.isFinite(position.coords.heading)
              ? position.coords.heading
              : undefined,
          speedMps:
            typeof position.coords.speed === 'number' &&
            Number.isFinite(position.coords.speed)
              ? position.coords.speed
              : undefined,
        });
      },
      (error) => {
        setGpsActive(false);
        if (error.code === error.PERMISSION_DENIED) {
          setGpsError('Location permission denied. Enable GPS in your browser settings to share live tracking.');
        } else if (error.code === error.POSITION_UNAVAILABLE) {
          setGpsError('GPS signal unavailable right now. Move outdoors or check device location services.');
        } else {
          setGpsError('Timed out waiting for GPS fix. Tap Start Live GPS to retry.');
        }
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 5000 },
    );
    watchIdRef.current = watchId;
  }, [activeOrder, sendLocation, stopGpsWatch]);

  const handleWorkflowAction = async (action: 'accept' | 'pickup' | 'deliver') => {
    if (!activeOrder) return;
    setActionBusy(true);
    try {
      const updated = await apiRequest<RiderOrderRecord>(
        `/api/rider/assignments/${activeOrder.id}/${action}`,
        { method: 'POST' },
      );
      setOrders((prev) =>
        prev.map((o) => (o.id === updated.id ? { ...o, ...updated } : o)),
      );
      if (action === 'accept') {
        showToast(`Accepted ${updated.orderNumber}. Start GPS when ready to head to pickup.`, 'success');
      } else if (action === 'pickup') {
        showToast(`Marked ${updated.orderNumber} as Picked Up! Now heading to customer.`, 'success');
      } else {
        stopGpsWatch();
        showToast(`Order ${updated.orderNumber} delivered & marked Paid!`, 'success');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Action failed.', 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const handleLogout = async () => {
    stopGpsWatch();
    await logout();
    navigate('/admin/login', { replace: true });
  };

  const isCompleted = activeOrder?.status === 'Completed' || activeOrder?.status === 'Cancelled';
  const riderLat = currentCoords?.lat ?? activeOrder?.riderLastLat;
  const riderLng = currentCoords?.lng ?? activeOrder?.riderLastLng;

  return (
    <div className="min-h-screen bg-cream text-body flex flex-col">
      <header className="sticky top-0 z-20 bg-surface border-b border-border px-4 py-3 shadow-sm">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <AdminBrandLogo size="sm" />
            <div className="min-w-0">
              <p className="font-display text-lg text-ink uppercase leading-none">
                Rider Delivery App
              </p>
              <p className="text-xs text-muted truncate">
                {user?.name || 'Assigned Rider'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
              onClick={() => void loadAssignments()}
            >
              Refresh
            </Button>
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<LogOut className="w-3.5 h-3.5" />}
              onClick={() => void handleLogout()}
            >
              Sign Out
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-6 space-y-5">
        {loading ? (
          <AdminCard padding="lg" className="text-center text-sm text-muted">
            Loading your assigned deliveries...
          </AdminCard>
        ) : orders.length === 0 ? (
          <AdminCard padding="lg" className="text-center space-y-3">
            <Bike className="w-10 h-10 text-primary mx-auto" />
            <h1 className="font-display text-2xl text-ink uppercase">
              No Assigned Deliveries
            </h1>
            <p className="text-sm text-muted max-w-md mx-auto">
              You are online and ready. As soon as an Admin assigns a delivery to you, it will
              appear here automatically with route details.
            </p>
          </AdminCard>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Assigned Orders List */}
            <div className="lg:col-span-4 space-y-3">
              <h2 className="font-display text-lg text-ink uppercase tracking-tight">
                Your Assignments ({orders.length})
              </h2>
              {orders.map((ord) => {
                const selected = ord.id === activeOrder?.id;
                return (
                  <button
                    key={ord.id}
                    type="button"
                    onClick={() => setSelectedOrderId(ord.id)}
                    className={`w-full text-left p-4 rounded-card border transition-all cursor-pointer ${
                      selected
                        ? 'bg-surface border-primary shadow-card ring-1 ring-primary/20'
                        : 'bg-surface/90 border-border hover:border-primary/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="font-display text-lg text-ink">{ord.orderNumber}</span>
                      <AdminStatusBadge status={ord.status} />
                    </div>
                    <p className="text-sm font-bold text-ink truncate">{ord.customerName}</p>
                    <p className="text-xs text-muted truncate mt-0.5">
                      {ord.deliveryAddress || ord.branchName}
                    </p>
                    <p className="text-xs font-bold text-primary tabular-nums mt-2">
                      {formatPKR(ord.totalPkr)} · {ord.paymentMethod}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Active Delivery Detail & Live GPS Map */}
            {activeOrder && (
              <div className="lg:col-span-8 space-y-4">
                <AdminCard padding="md" className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
                    <div>
                      <p className="text-xs font-semibold text-muted uppercase">
                        Assigned Delivery
                      </p>
                      <h1 className="font-display text-3xl text-ink">
                        {activeOrder.orderNumber}
                      </h1>
                    </div>
                    <AdminStatusBadge status={activeOrder.status} />
                  </div>

                  {/* Live GPS Control Strip */}
                  <div className="rounded-input bg-cream/80 border border-border p-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 text-xs">
                      <LocateFixed
                        className={`w-4 h-4 shrink-0 ${gpsActive ? 'text-success' : 'text-primary'}`}
                      />
                      <div>
                        <p className="font-bold text-ink">
                          {gpsActive
                            ? 'Live GPS Broadcasting'
                            : 'Live GPS Inactive'}
                        </p>
                        <p className="text-muted tabular-nums">
                          {typeof riderLat === 'number' && typeof riderLng === 'number'
                            ? `${riderLat.toFixed(5)}, ${riderLng.toFixed(5)}`
                            : 'Tap Start Live GPS to stream position to Admin & Customer.'}
                        </p>
                      </div>
                    </div>

                    {!isCompleted && (
                      <Button
                        variant={gpsActive ? 'secondary' : 'primary'}
                        size="sm"
                        leftIcon={<Navigation className="w-3.5 h-3.5" />}
                        onClick={gpsActive ? stopGpsWatch : startLiveGps}
                      >
                        {gpsActive ? 'Pause GPS' : 'Start Live GPS'}
                      </Button>
                    )}
                  </div>

                  {gpsError && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-input bg-primary-soft border border-primary/25 p-3 text-xs text-primary-dark"
                    >
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{gpsError}</span>
                    </div>
                  )}

                  {/* Workflow Buttons */}
                  {!isCompleted && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <Button
                        variant={activeOrder.riderAcceptedAt ? 'secondary' : 'primary'}
                        size="md"
                        loading={actionBusy}
                        disabled={Boolean(activeOrder.riderAcceptedAt)}
                        leftIcon={<CheckCircle2 className="w-4 h-4" />}
                        onClick={() => void handleWorkflowAction('accept')}
                      >
                        {activeOrder.riderAcceptedAt ? 'Accepted' : 'Accept Delivery'}
                      </Button>
                      <Button
                        variant={
                          activeOrder.riderAcceptedAt && !activeOrder.pickedUpAt
                            ? 'primary'
                            : 'secondary'
                        }
                        size="md"
                        loading={actionBusy}
                        disabled={Boolean(activeOrder.pickedUpAt)}
                        leftIcon={<Store className="w-4 h-4" />}
                        onClick={() => void handleWorkflowAction('pickup')}
                      >
                        {activeOrder.pickedUpAt ? 'Picked Up' : 'Mark Picked Up'}
                      </Button>
                      <Button
                        variant={activeOrder.pickedUpAt ? 'primary' : 'secondary'}
                        size="md"
                        loading={actionBusy}
                        disabled={!activeOrder.pickedUpAt}
                        leftIcon={<PackageCheck className="w-4 h-4" />}
                        onClick={() => void handleWorkflowAction('deliver')}
                      >
                        Mark Delivered
                      </Button>
                    </div>
                  )}

                  {/* Interactive Leaflet Route Map: Rider -> Pickup -> Customer */}
                  <div className="rounded-card border border-border overflow-hidden">
                    <div className="px-4 py-2.5 bg-cream/60 border-b border-border flex items-center justify-between text-xs">
                      <span className="font-bold text-ink">
                        Route: Rider → Pickup → Customer
                      </span>
                      <span className="font-semibold text-primary tabular-nums">
                        {routeEta
                          ? `${routeEta.distanceKm.toFixed(1)} km · ~${routeEta.etaMinutes} min`
                          : activeOrder.etaMinutes
                            ? `~${activeOrder.etaMinutes} min ETA`
                            : 'Route ready'}
                      </span>
                    </div>
                    <LiveDeliveryMap
                      rider={
                        typeof riderLat === 'number' && typeof riderLng === 'number'
                          ? { lat: riderLat, lng: riderLng, label: 'You (Rider)' }
                          : null
                      }
                      pickup={
                        typeof activeOrder.pickupLat === 'number' &&
                        typeof activeOrder.pickupLng === 'number'
                          ? {
                              lat: activeOrder.pickupLat,
                              lng: activeOrder.pickupLng,
                              label: activeOrder.branchName || 'Pickup Branch',
                            }
                          : null
                      }
                      destination={
                        typeof activeOrder.deliveryLat === 'number' &&
                        typeof activeOrder.deliveryLng === 'number'
                          ? {
                              lat: activeOrder.deliveryLat,
                              lng: activeOrder.deliveryLng,
                              label: activeOrder.deliveryAddress || 'Customer Destination',
                            }
                          : null
                      }
                      heightClassName="h-64"
                      onRouteComputed={(info) =>
                        setRouteEta({ distanceKm: info.distanceKm, etaMinutes: info.etaMinutes })
                      }
                    />
                  </div>

                  {/* Customer & Delivery Info */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                    <div className="rounded-input bg-cream/60 border border-border p-3.5 space-y-1.5 text-sm">
                      <p className="text-xs font-bold uppercase text-muted">Customer</p>
                      <p className="font-bold text-ink flex items-center gap-1.5">
                        <User className="w-4 h-4 text-primary" />
                        {activeOrder.customerName}
                      </p>
                      <p className="text-body flex items-center gap-1.5 tabular-nums">
                        <Phone className="w-4 h-4 text-primary" />
                        <a href={`tel:${activeOrder.customerPhone}`} className="hover:underline">
                          {activeOrder.customerPhone}
                        </a>
                      </p>
                    </div>

                    <div className="rounded-input bg-cream/60 border border-border p-3.5 space-y-1.5 text-sm">
                      <p className="text-xs font-bold uppercase text-muted">Delivery Address</p>
                      <p className="text-ink flex items-start gap-1.5">
                        <MapPin className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                        <span>{activeOrder.deliveryAddress || 'Branch pickup'}</span>
                      </p>
                      <p className="text-xs text-muted">
                        Pickup: {activeOrder.branchName || 'Shah Ji Branch'}
                      </p>
                    </div>
                  </div>

                  {/* Order Items */}
                  <div className="border-t border-border pt-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <h3 className="font-display text-lg text-ink uppercase">Order Items</h3>
                      <span className="text-sm font-bold text-primary tabular-nums">
                        Collect: {formatPKR(activeOrder.totalPkr)} ({activeOrder.paymentStatus})
                      </span>
                    </div>
                    <ul className="divide-y divide-border/70 text-sm">
                      {activeOrder.items.map((item) => (
                        <li key={item.id} className="py-2 flex justify-between gap-3">
                          <span>
                            <span className="font-bold text-primary mr-1.5">{item.quantity}x</span>
                            {item.productName}
                            {item.optionsSummary ? (
                              <span className="block text-xs text-muted">{item.optionsSummary}</span>
                            ) : null}
                          </span>
                          <span className="font-semibold text-ink tabular-nums">
                            {formatPKR(item.unitPricePkr * item.quantity)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </AdminCard>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
