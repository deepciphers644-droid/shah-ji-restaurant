import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getSocket } from '../lib/socketClient';
import {
  fetchLiveOrderTracking,
  type LiveOrderTracking,
} from '../services/orderService';
import { normalizeOrderNumber, orderNumbersMatch } from '../utils/orderNumber';
import { getOrderStatusInfo } from '../utils/orderStatus';

const POLL_INTERVAL_MS = 15_000;

export interface UseOrderStatusOptions {
  /** Skip the initial unverified HTTP fetch when the caller already fetched/verified this order. */
  skipInitialFetch?: boolean;
}

export interface UseOrderStatusResult {
  tracking: LiveOrderTracking | null;
  isLoading: boolean;
  isConnected: boolean;
  isTerminal: boolean;
  setTracking: (next: LiveOrderTracking | null) => void;
}

function isTerminalTracking(tracking: LiveOrderTracking | null): boolean {
  if (!tracking) return false;
  const info = getOrderStatusInfo(tracking.status, tracking.orderType);
  return info.isDelivered || info.isCancelled;
}

export function useOrderStatus(
  orderNumber: string | null | undefined,
  options?: UseOrderStatusOptions,
): UseOrderStatusResult {
  const skipInitialFetch = Boolean(options?.skipInitialFetch);
  const normalizedOrder = useMemo(
    () => (orderNumber ? normalizeOrderNumber(orderNumber) : ''),
    [orderNumber],
  );

  const [tracking, setTrackingState] = useState<LiveOrderTracking | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(
    Boolean(normalizedOrder) && !skipInitialFetch,
  );
  const [isConnected, setIsConnected] = useState<boolean>(() => {
    if (!normalizedOrder) return false;
    return getSocket().connected;
  });

  const skipInitialFetchRef = useRef(skipInitialFetch);
  skipInitialFetchRef.current = skipInitialFetch;

  const setTracking = useCallback((next: LiveOrderTracking | null) => {
    setTrackingState(next);
    if (next) {
      setIsLoading(false);
    }
  }, []);

  const isTerminal = useMemo(() => isTerminalTracking(tracking), [tracking]);
  const isTerminalRef = useRef(isTerminal);
  isTerminalRef.current = isTerminal;

  // Initial fetch + Socket.IO subscription (shared by TrackOrderPage and OrderConfirmedPage)
  useEffect(() => {
    if (!normalizedOrder) {
      setTrackingState(null);
      setIsLoading(false);
      return;
    }

    let active = true;
    const socket = getSocket();

    setTrackingState((prev) =>
      prev && orderNumbersMatch(prev.orderNumber, normalizedOrder) ? prev : null,
    );
    setIsConnected(socket.connected);

    const fetchLatest = async (markLoaded: boolean) => {
      try {
        const result = await fetchLiveOrderTracking(normalizedOrder);
        if (!active || !result) return;
        if (orderNumbersMatch(result.orderNumber, normalizedOrder)) {
          setTrackingState(result);
        }
      } finally {
        if (active && markLoaded) {
          setIsLoading(false);
        }
      }
    };

    if (skipInitialFetchRef.current) {
      setIsLoading(false);
    } else {
      setIsLoading(true);
      void fetchLatest(true);
    }

    const subscribeToOrder = () => {
      socket.emit('order:subscribe', normalizedOrder);
    };

    const handleConnect = () => {
      if (!active) return;
      setIsConnected(true);
      subscribeToOrder();
      if (!isTerminalRef.current) {
        void fetchLatest(false);
      }
    };

    const handleDisconnect = () => {
      if (!active) return;
      setIsConnected(false);
    };

    const handleConnectError = () => {
      if (!active) return;
      setIsConnected(false);
    };

    const handleTrackingUpdate = (updated: LiveOrderTracking) => {
      if (!active) return;
      if (orderNumbersMatch(updated.orderNumber, normalizedOrder)) {
        setTrackingState(updated);
        setIsLoading(false);
      }
    };

    subscribeToOrder();
    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('connect_error', handleConnectError);
    socket.on('order:tracking', handleTrackingUpdate);

    return () => {
      active = false;
      socket.emit('order:unsubscribe', normalizedOrder);
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('connect_error', handleConnectError);
      socket.off('order:tracking', handleTrackingUpdate);
    };
  }, [normalizedOrder]);

  // Fallback polling every 15s while socket is disconnected; stops when Delivered or Cancelled
  useEffect(() => {
    if (!normalizedOrder || isConnected || isTerminal) {
      return;
    }

    let active = true;
    const intervalId = window.setInterval(() => {
      if (!active || isTerminalRef.current) return;
      void fetchLiveOrderTracking(normalizedOrder).then((result) => {
        if (!active || !result) return;
        if (orderNumbersMatch(result.orderNumber, normalizedOrder)) {
          setTrackingState(result);
          setIsLoading(false);
        }
      });
    }, POLL_INTERVAL_MS);

    return () => {
      active = false;
      window.clearInterval(intervalId);
    };
  }, [normalizedOrder, isConnected, isTerminal]);

  return {
    tracking,
    isLoading,
    isConnected,
    isTerminal,
    setTracking,
  };
}
