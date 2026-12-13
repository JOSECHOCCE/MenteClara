import { useEffect, useRef, useState } from 'react';

export function Camera({ onRead }: { onRead: (token: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [failed, setFailed] = useState(false);
  const read = useRef(onRead);
  useEffect(() => {
    read.current = onRead;
  }, [onRead]);

  useEffect(() => {
    const player = video.current!;
    let stream: MediaStream | undefined;
    let timer: number | undefined;
    let closed = false;
    function stop() {
      closed = true;
      window.clearTimeout(timer);
      stream?.getTracks().forEach((track) => track.stop());
      player.srcObject = null;
    }
    function unavailable() {
      if (!closed) setFailed(true);
      stop();
    }
    async function start() {
      const { default: decode } = await import('jsqr');
      if (closed) return;
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      if (closed) return stop();
      player.srcObject = stream;
      await player.play();
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return unavailable();
      function scan() {
        if (closed) return;
        try {
          if (player.readyState >= 2 && player.videoWidth) {
            const width = (canvas.width = Math.min(800, player.videoWidth));
            const height = (canvas.height = Math.round(
              (width * player.videoHeight) / player.videoWidth,
            ));
            ctx!.drawImage(player, 0, 0, width, height);
            const result = decode(ctx!.getImageData(0, 0, width, height).data, width, height);
            if (result?.data) {
              stop();
              read.current(result.data);
              return;
            }
          }
          timer = window.setTimeout(scan, 220);
        } catch {
          unavailable();
        }
      }
      scan();
    }
    void start().catch(unavailable);
    document.addEventListener('visibilitychange', unavailable);
    return () => {
      document.removeEventListener('visibilitychange', unavailable);
      stop();
    };
  }, []);
  return failed ? (
    <p role="alert">
      Cámara no disponible. Comprueba el permiso y la conexión segura o ingresa el código.
    </p>
  ) : (
    <video muted playsInline ref={video} aria-label="Lector de pase QR" />
  );
}
