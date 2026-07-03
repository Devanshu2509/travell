import { useCallback, useEffect, useState } from 'react';

/** Simple seconds countdown used for the OTP resend timer. */
export function useCountdown(initialSeconds: number) {
  const [seconds, setSeconds] = useState(initialSeconds);

  useEffect(() => {
    if (seconds <= 0) {
      return;
    }
    const timer = setTimeout(() => setSeconds((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);

  const restart = useCallback(() => setSeconds(initialSeconds), [initialSeconds]);

  return { seconds, isActive: seconds > 0, restart };
}
