// The first visit asks for both devices together. Never keep an idle camera or
// microphone running merely to remember browser permissions.
export const video = { facingMode: 'user', width: { ideal: 960 }, height: { ideal: 720 } };
const key = 'lantern-device-access-v1';
async function requestAccess() {
  if (!navigator.mediaDevices?.getUserMedia) return;
  try {
    if (localStorage.getItem(key) === 'granted') return;
  } catch {}
  try {
    const devices = await navigator.mediaDevices.getUserMedia({ video, audio: true });
    devices.getTracks().forEach((track) => track.stop());
    try {
      localStorage.setItem(key, 'granted');
    } catch {}
  } catch {
    // Keep the demo available. Either device may still work on its own.
  }
}
export const initialAccess = requestAccess();
let audio;
export function audioContext() {
  if (!audio || audio.state === 'closed')
    audio = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
  return audio;
}
// Mobile browsers can require a tap to activate the audio graph.
export function activateAudio() {
  try {
    audioContext()
      .resume()
      .catch(() => {});
  } catch {}
}
