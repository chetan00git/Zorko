import { useCallback, useEffect, useRef, useState } from 'react';
import { getSupabaseClient } from '@/services';
import type { AdminOrder } from '@/types/admin';

const BELL_STORAGE_KEY = 'hof_admin_order_bell_v1';
const BELL_AUDIO_SRC = '/bell.mp3';
const MAX_TRACKED_ORDER_IDS = 200;

export type BellRealtimeStatus = 'connecting' | 'connected' | 'error';

export interface AdminOrderBellAlert {
  id: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string | null;
  orderType: AdminOrder['orderType'];
  totalAmount: number;
  createdAt: string;
}

interface UseAdminOrderBellResult {
  bellEnabled: boolean;
  audioBlocked: boolean;
  realtimeStatus: BellRealtimeStatus;
  latestAlert: AdminOrderBellAlert | null;
  unreadCount: number;
  toggleBellEnabled: () => void;
  testBell: () => Promise<void>;
  dismissAlert: () => void;
}

function readStoredBellPreference(): boolean {
  try {
    return window.localStorage.getItem(BELL_STORAGE_KEY) !== 'muted';
  } catch {
    return true;
  }
}

function persistBellPreference(enabled: boolean): void {
  try {
    window.localStorage.setItem(BELL_STORAGE_KEY, enabled ? 'enabled' : 'muted');
  } catch {
    // Ignore storage write failures in restricted browser modes
  }
}

function parseOrderType(value: unknown): AdminOrder['orderType'] {
  if (value === 'dine_in' || value === 'takeaway' || value === 'home_delivery') {
    return value;
  }
  return 'home_delivery';
}

function parseNewOrderPayload(payloadNew: unknown): AdminOrderBellAlert | null {
  if (!payloadNew || typeof payloadNew !== 'object') {
    return null;
  }

  const row = payloadNew as Record<string, unknown>;
  const id = typeof row.id === 'string' ? row.id : '';
  if (!id) {
    return null;
  }

  const orderNumber =
    typeof row.order_number === 'string' && row.order_number.trim()
      ? row.order_number.trim()
      : 'New Order';
  const customerName =
    typeof row.customer_name === 'string' && row.customer_name.trim()
      ? row.customer_name.trim()
      : 'Guest';
  const customerPhone =
    typeof row.customer_phone === 'string' && row.customer_phone.trim()
      ? row.customer_phone.trim()
      : null;
  const parsedAmount = Number(row.total_amount);

  return {
    id,
    orderNumber,
    customerName,
    customerPhone,
    orderType: parseOrderType(row.order_type),
    totalAmount: Number.isFinite(parsedAmount) ? parsedAmount : 0,
    createdAt:
      typeof row.created_at === 'string' && row.created_at
        ? row.created_at
        : new Date().toISOString(),
  };
}

/**
 * Global Admin Portal listener that subscribes to new Supabase orders
 * (Dine-in, Takeaway, Home Delivery) and rings `/bell.mp3`.
 */
export function useAdminOrderBell(enabled: boolean): UseAdminOrderBellResult {
  const [bellEnabled, setBellEnabled] = useState<boolean>(readStoredBellPreference);
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [realtimeStatus, setRealtimeStatus] = useState<BellRealtimeStatus>('connecting');
  const [latestAlert, setLatestAlert] = useState<AdminOrderBellAlert | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUnlockedRef = useRef(false);
  const bellEnabledRef = useRef(bellEnabled);
  const seenOrderIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    bellEnabledRef.current = bellEnabled;
  }, [bellEnabled]);

  const getOrCreateAudio = useCallback((): HTMLAudioElement | null => {
    if (typeof Audio === 'undefined') {
      return null;
    }
    if (!audioRef.current) {
      const audio = new Audio(BELL_AUDIO_SRC);
      audio.preload = 'auto';
      audioRef.current = audio;
    }
    return audioRef.current;
  }, []);

  const ringAudio = useCallback(async (): Promise<boolean> => {
    const audio = getOrCreateAudio();
    if (!audio) {
      return false;
    }

    try {
      audio.muted = false;
      audio.pause();
      audio.currentTime = 0;
      await audio.play();
      audioUnlockedRef.current = true;
      setAudioBlocked(false);
      return true;
    } catch {
      setAudioBlocked(true);
      return false;
    }
  }, [getOrCreateAudio]);

  // Prime browser audio on the first staff click/keypress so live Realtime orders ring cleanly.
  useEffect(() => {
    if (!enabled) {
      return;
    }

    const primeAudioOnGesture = () => {
      if (audioUnlockedRef.current || !bellEnabledRef.current) {
        return;
      }

      const audio = getOrCreateAudio();
      if (!audio) {
        return;
      }

      audio.muted = true;
      void audio
        .play()
        .then(() => {
          audio.pause();
          audio.currentTime = 0;
          audio.muted = false;
          audioUnlockedRef.current = true;
          setAudioBlocked(false);
        })
        .catch(() => {
          audio.muted = false;
        });
    };

    document.addEventListener('pointerdown', primeAudioOnGesture, { passive: true });
    document.addEventListener('keydown', primeAudioOnGesture, { passive: true });

    return () => {
      document.removeEventListener('pointerdown', primeAudioOnGesture);
      document.removeEventListener('keydown', primeAudioOnGesture);
    };
  }, [enabled, getOrCreateAudio]);

  // Subscribe globally across Admin routes to new order insertions.
  useEffect(() => {
    if (!enabled) {
      return;
    }

    const client = getSupabaseClient();
    const channel = client
      .channel('admin-global-order-bell')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'orders',
        },
        (payload) => {
          const parsedOrder = parseNewOrderPayload(payload.new);
          if (!parsedOrder) {
            return;
          }

          if (seenOrderIdsRef.current.has(parsedOrder.id)) {
            return;
          }

          seenOrderIdsRef.current.add(parsedOrder.id);
          if (seenOrderIdsRef.current.size > MAX_TRACKED_ORDER_IDS) {
            const oldestId = seenOrderIdsRef.current.values().next().value;
            if (oldestId) {
              seenOrderIdsRef.current.delete(oldestId);
            }
          }

          setLatestAlert(parsedOrder);
          setUnreadCount((prev) => prev + 1);

          if (bellEnabledRef.current) {
            void ringAudio();
          }
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          setRealtimeStatus('connected');
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          setRealtimeStatus('error');
        } else {
          setRealtimeStatus('connecting');
        }
      });

    return () => {
      void client.removeChannel(channel);
      if (audioRef.current) {
        audioRef.current.pause();
      }
    };
  }, [enabled, ringAudio]);

  const testBell = useCallback(async () => {
    if (!bellEnabledRef.current) {
      setBellEnabled(true);
      bellEnabledRef.current = true;
      persistBellPreference(true);
    }
    await ringAudio();
  }, [ringAudio]);

  const toggleBellEnabled = useCallback(() => {
    setBellEnabled((prev) => {
      const next = !prev;
      bellEnabledRef.current = next;
      persistBellPreference(next);
      if (next) {
        void ringAudio();
      } else {
        setAudioBlocked(false);
        if (audioRef.current) {
          audioRef.current.pause();
          audioRef.current.currentTime = 0;
        }
      }
      return next;
    });
  }, [ringAudio]);

  const dismissAlert = useCallback(() => {
    setLatestAlert(null);
    setUnreadCount(0);
  }, []);

  return {
    bellEnabled,
    audioBlocked,
    realtimeStatus,
    latestAlert,
    unreadCount,
    toggleBellEnabled,
    testBell,
    dismissAlert,
  };
}
