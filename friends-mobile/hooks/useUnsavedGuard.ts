import { useRef, useState } from 'react';
import { usePreventRemove } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { fzAlert } from '@/lib/utils/confirm';

/**
 * Asks before leaving with unsaved changes, whichever way out (app bar, Android back, iOS swipe).
 * Call the returned function after saving, right before navigating away.
 */
export function useUnsavedGuard(dirty: boolean): () => void {
  const { t } = useTranslation();
  const [off, setOff] = useState(false);
  const released = useRef(false);

  usePreventRemove(dirty && !off, ({ repeat }) => {
    // Released in this same tick; the hook has not re-rendered yet.
    if (released.current) return repeat();
    fzAlert(t('common.unsavedTitle'), t('common.unsavedMessage'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('addStory.discard'),
        style: 'destructive',
        onPress: () => {
          setOff(true);
          repeat();
        },
      },
    ]);
  });

  return () => {
    released.current = true;
    setOff(true);
  };
}
