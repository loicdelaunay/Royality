/**
 * Minuteur régulier même quand l'onglet est caché : les navigateurs espacent `setInterval` jusqu'à une minute dans une
 * page en arrière-plan, mais pas dans un Worker. L'hôte continue ainsi de cadencer la partie pour les autres.
 */
export interface Ticker { setInterval(ms: number): void; stop(): void }

const SOURCE = 'let t=0;onmessage=(e)=>{clearInterval(t);if(e.data>0)t=setInterval(()=>postMessage(0),e.data)}';

export function createTicker(cb: () => void, ms: number): Ticker {
  let worker: Worker | null = null;
  let timer: ReturnType<typeof setInterval> | null = null;
  let every = ms;
  let stopped = false;
  const local = (): void => {
    if (timer) clearInterval(timer);
    timer = stopped ? null : setInterval(cb, every);
  };
  try {
    if (typeof Worker === 'function' && typeof document !== 'undefined') {
      const url = URL.createObjectURL(new Blob([SOURCE], { type: 'text/javascript' }));
      worker = new Worker(url);
      worker.onmessage = () => { if (!stopped) cb(); };
      worker.onerror = () => { worker?.terminate(); worker = null; local(); };
      worker.postMessage(every);
      // Révoquer tout de suite empêcherait certains navigateurs de charger le script.
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    }
  } catch { worker = null; }
  if (!worker) local();
  return {
    setInterval(next) {
      if (next === every || stopped) return;
      every = next;
      if (worker) worker.postMessage(every); else local();
    },
    stop() {
      stopped = true;
      worker?.terminate(); worker = null;
      if (timer) clearInterval(timer);
      timer = null;
    },
  };
}
