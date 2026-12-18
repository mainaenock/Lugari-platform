'use client';

import { useEffect, useRef, useState } from 'react';
import { Square, Volume2 } from 'lucide-react';
import { useSimulation } from '@/services/local';
import { translate } from '@/lib/strings';
import { Translate } from './preferences';

export function ReadAloud({ paragraphs }: { paragraphs: string[] }) {
  const { language } = useSimulation().preferences;
  const [status, setStatus] = useState<'idle' | 'speaking' | 'unavailable'>('idle');
  const active = useRef<SpeechSynthesisUtterance | null>(null);

  useEffect(() => {
    function stop() {
      if (!active.current) return;
      active.current = null;
      window.speechSynthesis.cancel();
      setStatus('idle');
    }
    window.addEventListener('lugari-stop-reading', stop);
    return () => {
      window.removeEventListener('lugari-stop-reading', stop);
      stop();
    };
  }, [language]);

  function toggle() {
    const reading = !!active.current;
    window.dispatchEvent(new Event('lugari-stop-reading'));
    if (reading) return;
    if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
      setStatus('unavailable');
      return;
    }

    const lines = paragraphs.map(line => translate(language, line));
    const spokenLanguage = lines[0] === paragraphs[0] ? 'en-KE' : 'sw-KE';
    const sentences = lines.flatMap(line => line.split(/(?<=[.!?])\s+/));
    function speakNext() {
      const sentence = sentences.shift();
      if (!sentence) {
        active.current = null;
        setStatus('idle');
        return;
      }
      const speech = new SpeechSynthesisUtterance(sentence);
      active.current = speech;
      speech.lang = spokenLanguage;
      speech.rate = 0.92;
      speech.onend = () => {
        if (active.current === speech) speakNext();
      };
      speech.onerror = () => {
        if (active.current !== speech) return;
        active.current = null;
        setStatus('unavailable');
      };
      window.speechSynthesis.speak(speech);
    }
    setStatus('speaking');
    speakNext();
  }

  return <>
    <button className="quiet-button no-print" type="button" onClick={toggle}>
      {status === 'speaking' ? <Square size={18} /> : <Volume2 size={21} />}
      <Translate>{status === 'speaking' ? 'Stop reading' : 'Read aloud'}</Translate>
    </button>
    {status === 'unavailable' && <p role="status"><Translate>Voice playback is unavailable on this device.</Translate></p>}
  </>;
}
