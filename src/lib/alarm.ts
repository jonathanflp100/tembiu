/**
 * Restaurant panel sound alarm (Web Audio API looping chime),
 * Screen Wake Lock manager, and Browser Notification helper.
 */

class PanelAlarmEngine {
  private audioCtx: AudioContext | null = null;
  private loopTimer: number | null = null;
  private isLooping = false;

  /**
   * Must be called inside a user gesture ("Iniciar turno") to unlock Web Audio.
   */
  public async unlockAudio(): Promise<boolean> {
    if (typeof window === 'undefined') return false;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return false;

    if (!this.audioCtx) {
      this.audioCtx = new AudioCtx();
    }
    if (this.audioCtx.state === 'suspended') {
      await this.audioCtx.resume();
    }

    // Play a short subtle confirmation chime so staff know audio is unlocked
    this.playConfirmationBeep();
    return this.audioCtx.state === 'running';
  }

  private playConfirmationBeep() {
    if (!this.audioCtx || this.audioCtx.state !== 'running') return;
    const now = this.audioCtx.currentTime;
    const osc = this.audioCtx.createOscillator();
    const gain = this.audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.setValueAtTime(880, now + 0.09);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.14, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain);
    gain.connect(this.audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  /**
   * Plays a distinctive two-tone kitchen/order bell chime via Web Audio API.
   */
  public playOrderChime() {
    if (!this.audioCtx || this.audioCtx.state !== 'running') return;

    const now = this.audioCtx.currentTime;
    const notes = [
      { freq: 880, start: 0, dur: 0.16 },
      { freq: 1174.66, start: 0.18, dur: 0.16 },
      { freq: 1318.51, start: 0.36, dur: 0.28 },
    ];

    for (const n of notes) {
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(n.freq, now + n.start);

      gain.gain.setValueAtTime(0.001, now + n.start);
      gain.gain.exponentialRampToValueAtTime(0.26, now + n.start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + n.start + n.dur);

      osc.connect(gain);
      gain.connect(this.audioCtx.destination);
      osc.start(now + n.start);
      osc.stop(now + n.start + n.dur + 0.02);
    }
  }

  public startLoop() {
    if (this.isLooping) return;
    this.isLooping = true;
    this.playOrderChime();
    this.loopTimer = window.setInterval(() => {
      if (this.isLooping) {
        this.playOrderChime();
      }
    }, 2400);
  }

  public stopLoop() {
    this.isLooping = false;
    if (this.loopTimer !== null) {
      window.clearInterval(this.loopTimer);
      this.loopTimer = null;
    }
  }

  public getIsUnlocked(): boolean {
    return Boolean(this.audioCtx && this.audioCtx.state === 'running');
  }
}

export const panelAlarm = new PanelAlarmEngine();

export interface WakeLockController {
  active: boolean;
  supported: boolean;
  release: () => Promise<void>;
}

/**
 * Requests Screen Wake Lock API so tablet/phone screen stays awake during restaurant shift.
 */
export async function requestScreenWakeLock(): Promise<WakeLockController> {
  if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) {
    return { active: false, supported: false, release: async () => {} };
  }

  try {
    const sentinel = await navigator.wakeLock.request('screen');
    return {
      active: true,
      supported: true,
      release: async () => {
        try {
          await sentinel.release();
        } catch {
          // ignore already released
        }
      },
    };
  } catch {
    return { active: false, supported: true, release: async () => {} };
  }
}

export async function requestBrowserNotifications(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  if (Notification.permission === 'granted') return 'granted';
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export function showNewOrderNotification(orderNumber: string, customerName: string, totalText: string) {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;
  try {
    new Notification(`Nuevo pedido ${orderNumber}`, {
      body: `${customerName} · ${totalText}`,
      icon: '/pwa-192x192.png',
      tag: `tembiu-order-${orderNumber}`,
    });
  } catch {
    // Notification blocked in iframe sandbox
  }
}
