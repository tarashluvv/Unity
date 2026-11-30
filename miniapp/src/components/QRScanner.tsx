'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { X, Camera, ScanLine, AlertCircle } from 'lucide-react';
import { getTelegramWebApp, hapticFeedback } from '@/lib/telegram-auth';

interface QRScannerProps {
  isOpen: boolean;
  onClose: () => void;
  onScan: (data: string) => void;
}

declare const BarcodeDetector: any;

// ─── Telegram-native QR scanner ────────────────────────────────────────────

// FIX: was a plain synchronous function — Telegram SDK may not be ready yet at
// render time (script loads async). Use useState + useEffect instead and expose
// a `checked` flag so we never flash the fallback before we know TG is absent.
function useTelegramQR(): { ready: boolean; checked: boolean } {
  const [ready, setReady] = useState(false);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    const check = () => {
      const webApp = getTelegramWebApp();
      const supported =
        !!webApp && typeof webApp.showScanQrPopup === 'function' && webApp.isVersionAtLeast('6.4');
      setReady(supported);
      setChecked(true);
    };

    check(); // immediate check
    // Re-check after 600 ms — Telegram SDK sometimes finishes loading after first paint
    const timer = setTimeout(check, 600);
    return () => clearTimeout(timer);
  }, []);

  return { ready, checked };
}

function openTelegramQR(
  text: string,
  onResult: (value: string) => void,
  onClose: () => void
): void {
  const webApp = getTelegramWebApp();
  if (!webApp) return;

  webApp.showScanQrPopup({ text }, (scannedText: string) => {
    if (scannedText) {
      hapticFeedback('success');
      webApp.closeScanQrPopup();
      onResult(scannedText);
      return true; // returning true closes the popup
    }
    return false;
  });

  // Listen for the popup being closed without a scan
  const onPopupClosed = () => {
    webApp.offEvent('scanQrPopupClosed', onPopupClosed);
    onClose();
  };
  webApp.onEvent('scanQrPopupClosed', onPopupClosed);
}

// ─── Fallback: camera + BarcodeDetector ─────────────────────────────────────

interface FallbackScannerProps {
  onScan: (data: string) => void;
  onClose: () => void;
}

function FallbackScanner({ onScan, onClose }: FallbackScannerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const detectorRef = useRef<any>(null);

  const [error, setError] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [detected, setDetected] = useState(false);
  const [unsupported, setUnsupported] = useState(false);

  const stopCamera = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setScanning(false);
  }, []);

  const startScanning = useCallback(() => {
    if (!detectorRef.current || !videoRef.current || !canvasRef.current) return;
    const detector = detectorRef.current;
    const video = videoRef.current;
    const canvas = canvasRef.current;

    intervalRef.current = setInterval(async () => {
      if (video.readyState < 2 || detected) return;
      try {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(video, 0, 0);
        const codes = await detector.detect(canvas);
        if (codes.length > 0) {
          setDetected(true);
          stopCamera();
          onScan(codes[0].rawValue);
          onClose();
        }
      } catch {
        // silently ignore decode errors
      }
    }, 300);
  }, [detected, stopCamera, onScan, onClose]);

  const startCamera = useCallback(async () => {
    try {
      setError(null);
      setDetected(false);

      if (typeof BarcodeDetector === 'undefined') {
        setUnsupported(true);
        return;
      }

      const supportedFormats = await BarcodeDetector.getSupportedFormats();
      if (!supportedFormats.includes('qr_code')) {
        setUnsupported(true);
        return;
      }

      detectorRef.current = new BarcodeDetector({ formats: ['qr_code'] });

      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.onloadedmetadata = () => startScanning();
      }
      setScanning(true);
    } catch (err: any) {
      console.error('Camera error:', err);
      if (err?.name === 'NotAllowedError') {
        setError('Нет доступа к камере. Разрешите использование камеры в настройках браузера.');
      } else {
        setError('Не удалось запустить камеру.');
      }
    }
  }, [startScanning]);

  useEffect(() => {
    startCamera();
    return () => stopCamera();
  }, [startCamera, stopCamera]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (typeof BarcodeDetector === 'undefined') {
      setError('Распознавание QR недоступно в этом браузере.');
      return;
    }
    try {
      const detector = new BarcodeDetector({ formats: ['qr_code'] });
      const img = new Image();
      img.src = URL.createObjectURL(file);
      img.onload = async () => {
        try {
          const codes = await detector.detect(img);
          if (codes.length > 0) {
            onScan(codes[0].rawValue);
            onClose();
          } else {
            setError('QR-код не найден на изображении.');
          }
        } catch {
          setError('Не удалось прочитать QR-код.');
        }
      };
    } catch {
      setError('Ошибка обработки изображения.');
    }
  };

  return (
    <>
      <div className="fixed inset-0 bg-black/90 z-50" />
      <div className="fixed inset-0 z-50 flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 bg-black/60 backdrop-blur-md">
          <h2 className="text-lg font-semibold text-white">Сканировать QR-код</h2>
          <button
            onClick={onClose}
            className="w-10 h-10 flex items-center justify-center rounded-full bg-white/10 text-white"
          >
            <X size={20} />
          </button>
        </div>

        {/* Camera view */}
        <div className="flex-1 relative overflow-hidden bg-black">
          {scanning && (
            <>
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="absolute inset-0 w-full h-full object-cover"
              />
              {/* Scan frame overlay */}
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="relative w-64 h-64">
                  <span className="absolute top-0 left-0 w-10 h-10 border-t-4 border-l-4 border-white/80 rounded-tl-lg" />
                  <span className="absolute top-0 right-0 w-10 h-10 border-t-4 border-r-4 border-white/80 rounded-tr-lg" />
                  <span className="absolute bottom-0 left-0 w-10 h-10 border-b-4 border-l-4 border-white/80 rounded-bl-lg" />
                  <span className="absolute bottom-0 right-0 w-10 h-10 border-b-4 border-r-4 border-white/80 rounded-br-lg" />
                  <div
                    className="absolute left-2 right-2 h-0.5 bg-green-400/80"
                    style={{ animation: 'qrscan 2s ease-in-out infinite' }}
                  />
                </div>
              </div>
              <p className="absolute bottom-6 left-0 right-0 text-center text-white/60 text-sm">
                Наведите камеру на QR-код файла
              </p>
            </>
          )}

          {!scanning && !error && !unsupported && (
            <div className="flex items-center justify-center h-full">
              <div className="text-center">
                <Camera size={48} className="mx-auto text-gray-400 mb-4" />
                <p className="text-white">Запуск камеры…</p>
              </div>
            </div>
          )}

          {error && (
            <div className="flex items-center justify-center h-full px-8">
              <div className="text-center">
                <AlertCircle size={40} className="mx-auto text-red-400 mb-3" />
                <p className="text-red-300 text-sm">{error}</p>
              </div>
            </div>
          )}

          {unsupported && (
            <div className="flex items-center justify-center h-full px-8">
              <div className="text-center">
                <ScanLine size={40} className="mx-auto text-yellow-400 mb-3" />
                <p className="text-yellow-300 text-sm">
                  Сканирование QR недоступно в этом браузере. Используйте Chrome или откройте
                  приложение в Telegram.
                </p>
              </div>
            </div>
          )}

          <canvas ref={canvasRef} className="hidden" />
        </div>

        {/* Footer — upload fallback */}
        <div className="p-4 bg-black/60 backdrop-blur-md space-y-3">
          <label className="block w-full py-3 bg-white/10 border border-white/20 rounded-2xl text-white text-center font-medium cursor-pointer active:opacity-70">
            <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
            Загрузить изображение QR-кода
          </label>
          <p className="text-xs text-gray-500 text-center">
            Или выберите фото с QR-кодом из галереи
          </p>
        </div>
      </div>

      <style jsx global>{`
        @keyframes qrscan {
          0% {
            top: 8px;
            opacity: 1;
          }
          50% {
            top: calc(100% - 8px);
            opacity: 1;
          }
          100% {
            top: 8px;
            opacity: 1;
          }
        }
      `}</style>
    </>
  );
}

// ─── Public component ─────────────────────────────────────────────────────

export default function QRScanner({ isOpen, onClose, onScan }: QRScannerProps) {
  const { ready: hasTelegramQR, checked } = useTelegramQR();
  const [showFallback, setShowFallback] = useState(false);
  const tgOpenedRef = useRef(false);
  const onScanRef = useRef(onScan);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onScanRef.current = onScan;
  }, [onScan]);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) {
      setShowFallback(false);
      tgOpenedRef.current = false;
      return;
    }

    // Still waiting for SDK detection — don't commit yet
    if (!checked) return;

    if (hasTelegramQR && !tgOpenedRef.current) {
      // SDK confirmed present — open native Telegram QR popup
      tgOpenedRef.current = true;
      openTelegramQR(
        'Наведите камеру на QR-код файла',
        (value) => {
          onScanRef.current(value);
          onCloseRef.current();
        },
        () => {
          onCloseRef.current();
        }
      );
    } else if (!hasTelegramQR) {
      // SDK confirmed absent — fall back to camera / file upload
      setShowFallback(true);
    }
  }, [isOpen, hasTelegramQR, checked]);

  if (!isOpen) return null;

  // Telegram popup is modal — nothing to render on our side
  if (hasTelegramQR) return null;

  // Still detecting SDK — render nothing (avoid flash of fallback)
  if (!checked) return null;

  if (showFallback) {
    if (typeof BarcodeDetector === 'undefined') {
      return (
        <>
          <div className="fixed inset-0 bg-black/90 z-50" />
          <div className="fixed inset-0 z-50 flex flex-col">
            <div className="flex items-center justify-between p-4 bg-black/60 backdrop-blur-md">
              <h2 className="text-lg font-semibold text-white">Сканировать QR-код</h2>
              <button
                onClick={onClose}
                className="w-10 h-10 flex items-center justify-center rounded-full bg-white/10 text-white"
              >
                <X size={20} />
              </button>
            </div>
            <div className="flex-1 flex items-center justify-center px-8">
              <div className="text-center">
                <ScanLine size={48} className="mx-auto text-yellow-400 mb-4" />
                <p className="text-white font-medium mb-2">Сканирование недоступно в этом браузере</p>
                <p className="text-gray-400 text-sm">
                  Для сканирования QR откройте приложение в Telegram или используйте браузер с
                  поддержкой распознавания QR-кодов.
                </p>
              </div>
            </div>
            <div className="p-4 bg-black/60 backdrop-blur-md">
              <button
                onClick={onClose}
                className="w-full py-3 bg-white/10 border border-white/20 rounded-2xl text-white text-center font-medium"
              >
                Закрыть
              </button>
            </div>
          </div>
        </>
      );
    }

    return <FallbackScanner onScan={onScan} onClose={onClose} />;
  }

  return null;
}
