import { useEffect, useState } from 'react';

import { MARCUS } from '@/components/onboarding/marcus';

/** Marcus's head and shoulders, blinking now and then. */
export function Bust() {
  const [shut, setShut] = useState(false);
  useEffect(() => {
    let open: ReturnType<typeof setTimeout>;
    const blink = setInterval(() => {
      setShut(true);
      open = setTimeout(() => setShut(false), 140);
    }, 3800);
    return () => {
      clearInterval(blink);
      clearTimeout(open);
    };
  }, []);
  return (
    <span className="lp-bust" aria-hidden="true">
      <span dangerouslySetInnerHTML={{ __html: MARCUS.glad }} />
      <span style={{ opacity: shut ? 1 : 0 }} dangerouslySetInnerHTML={{ __html: MARCUS.shut }} />
    </span>
  );
}
