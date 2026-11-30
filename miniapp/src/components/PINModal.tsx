'use client';

import { useState, useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { hapticFeedback } from '@/lib/telegram-auth';

interface PINModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (pin: string) => Promise<boolean>;
  title: string;
  description?: string;
  mode: 'setup' | 'verify';
}

export default function PINModal({
  isOpen,
  onClose,
  onSubmit,
  title,
  description,
  mode,
}: PINModalProps) {
  const [pin, setPin] = useState(['', '', '', '']);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Declare each ref at the top level — never inside useMemo/useEffect
  const ref0 = useRef<HTMLInputElement>(null);
  const ref1 = useRef<HTMLInputElement>(null);
  const ref2 = useRef<HTMLInputElement>(null);
  const ref3 = useRef<HTMLInputElement>(null);

  // Stable array — refs themselves never change between renders
  const inputRefs = [ref0, ref1, ref2, ref3];

  useEffect(() => {
    if (isOpen) {
      setPin(['', '', '', '']);
      setError('');
      setTimeout(() => ref0.current?.focus(), 100);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const handleChange = (index: number, value: string) => {
    if (!/^\d*$/.test(value)) return;

    const newPin = [...pin];
    newPin[index] = value.slice(-1);
    setPin(newPin);
    setError('');

    hapticFeedback('light');

    if (value && index < 3) {
      inputRefs[index + 1].current?.focus();
    }

    // Auto-submit when all 4 digits are entered
    if (newPin.every((d) => d !== '') && index === 3) {
      handleSubmit(newPin.join(''));
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent) => {
    if (e.key === 'Backspace' && !pin[index] && index > 0) {
      inputRefs[index - 1].current?.focus();
    }
  };

  const handleSubmit = async (pinValue: string) => {
    setIsSubmitting(true);
    const success = await onSubmit(pinValue);
    setIsSubmitting(false);

    if (success) {
      setPin(['', '', '', '']);
      onClose();
    } else {
      setError(mode === 'verify' ? 'Неверный PIN-код' : 'Не удалось установить PIN');
      setPin(['', '', '', '']);
      setTimeout(() => ref0.current?.focus(), 100);
    }
  };

  const handleManualSubmit = () => {
    const pinValue = pin.join('');
    if (pinValue.length === 4) {
      handleSubmit(pinValue);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl max-w-sm w-full p-6">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-semibold text-gray-900">{title}</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition-colors">
            <X size={24} />
          </button>
        </div>

        {description && <p className="text-sm text-gray-500 mb-6">{description}</p>}

        <div className="flex gap-3 justify-center mb-6">
          {pin.map((digit, index) => (
            <input
              key={index}
              ref={inputRefs[index]}
              type="tel"
              inputMode="numeric"
              maxLength={1}
              value={digit}
              onChange={(e) => handleChange(index, e.target.value)}
              onKeyDown={(e) => handleKeyDown(index, e)}
              className="w-14 h-14 text-center text-2xl font-semibold border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-transparent"
              disabled={isSubmitting}
            />
          ))}
        </div>

        {error && <p className="text-sm text-red-600 text-center mb-4">{error}</p>}

        <button
          onClick={handleManualSubmit}
          disabled={pin.some((d) => d === '') || isSubmitting}
          className="w-full bg-blue-600 text-white py-3 rounded-lg font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {isSubmitting ? 'Проверка...' : mode === 'setup' ? 'Установить PIN' : 'Подтвердить'}
        </button>
      </div>
    </div>
  );
}
