import { useEffect, useState } from 'react';

export const defaults = {
  avatar: 0,
  dark: false,
  reduced: false,
  sound: false,
  reminder: false,
  time: '20:00',
};
export type Preferences = typeof defaults;

export function usePreferences(id?: string) {
  const [prefs, setPrefs] = useState(defaults);
  const [warning, setWarning] = useState('');
  const [remind, setRemind] = useState(false);
  const key = 'menteclara.settings.' + id;
  useEffect(() => {
    if (!id) return;
    try {
      const raw = JSON.parse(localStorage.getItem(key) ?? '{}');
      setPrefs({
        avatar: [0, 1, 2, 3].includes(raw.avatar) ? raw.avatar : 0,
        dark: raw.dark === true,
        reduced: raw.reduced === true,
        sound: raw.sound === true,
        reminder: raw.reminder === true,
        time: ['08:00', '13:00', '20:00'].includes(raw.time) ? raw.time : defaults.time,
      });
    } catch {
      setWarning('No se pudieron leer las preferencias de este navegador.');
    }
  }, [id, key]);

  useEffect(() => {
    if (!id || !prefs.reminder) {
      setRemind(false);
      return;
    }
    function tick() {
      const stamp = new Date().toLocaleString('sv-SE', { timeZone: 'America/Lima', hour12: false });
      if (stamp.slice(11, 16) !== prefs.time || document.hidden) return;
      try {
        if (localStorage.getItem(key + '.last') === stamp.slice(0, 10)) return;
        localStorage.setItem(key + '.last', stamp.slice(0, 10));
        setRemind(true);
      } catch {
        setWarning('Activa el almacenamiento del navegador para recibir avisos.');
      }
    }
    tick();
    const timer = window.setInterval(tick, 15000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [id, key, prefs.reminder, prefs.time]);

  function update(changes: Partial<Preferences>) {
    const next = { ...prefs, ...changes };
    setPrefs(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
      setWarning('');
    } catch {
      setWarning('Las preferencias solo se aplicarán hasta que salgas de la página.');
    }
  }
  return { prefs, update, warning, remind, dismiss: () => setRemind(false) };
}
