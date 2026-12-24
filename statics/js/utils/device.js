/** Cài đặt liên quan tới thiết bị: âm báo và giữ màn hình sáng */
import { getAppearance } from './appearance.js';

let audio = null;

export function beep() {
    try {
        audio ??= new AudioContext();
        audio.resume();
        [0, 0.22].forEach(delay => {
            const tone = audio.createOscillator();
            const volume = audio.createGain();
            const start = audio.currentTime + delay;
            tone.frequency.value = 880;
            volume.gain.setValueAtTime(0.2, start);
            volume.gain.exponentialRampToValueAtTime(0.001, start + 0.18);
            tone.connect(volume).connect(audio.destination);
            tone.start(start);
            tone.stop(start + 0.18);
        });
    } catch { /* trình duyệt không phát được thì thôi */ }
}

export const canStayAwake = () => 'wakeLock' in navigator;

let lock = null;
let requesting = false;

// trình duyệt tự nhả khoá khi ẩn tab nên phải xin lại khi hiện ra
export async function syncWakeLock() {
    if (!canStayAwake() || requesting) return;
    requesting = true;
    try {
        if (!getAppearance().awake) {
            await lock?.release();
            lock = null;
        } else if ((!lock || lock.released) && !document.hidden) {
            lock = await navigator.wakeLock.request('screen');
        }
    } catch { /* pin yếu hoặc bị từ chối */ }
    requesting = false;
}

document.addEventListener('visibilitychange', syncWakeLock);
addEventListener('storage', syncWakeLock);
syncWakeLock();
