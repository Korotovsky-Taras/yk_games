import { useEffect, useState } from 'react';
import { Button } from '~/shared/ui/Button';
import { canUpdate, updateApp } from './updater';

export function UpdateButton() {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [status, setStatus] = useState('');

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Сообщение показывается 3 секунды, затем кнопка снова активна
  const showResult = (message: string) => {
    setStatus(message);
    setTimeout(() => setStatus(''), 3000);
  };

  const handleUpdate = async () => {
    setStatus('Абнаўленне ...');
    try {
      const { updated } = await updateApp();
      // При успешном обновлении страница перезагружается
      if (!updated) showResult('Апошняя версія');
    } catch (error) {
      console.error('Ошибка при обновлении:', error);
      showResult('Памылка абнаўлення');
    }
  };

  // Кнопка нужна только в десктоп-приложении и только при наличии интернета
  if (!canUpdate() || !isOnline) return null;

  const isBusy = status !== '';

  return (
    <Button
      size="small"
      className="fixed bottom-4 left-4 z-50"
      onClick={handleUpdate}
      disabled={isBusy}
      style={{
        opacity: isBusy ? 0.7 : 1,
        backgroundColor: isBusy ? '#2c5282' : undefined,
        cursor: isBusy ? 'not-allowed' : 'pointer',
        minWidth: '180px',
      }}
    >
      {status || 'Абнавіць дадатак'}
    </Button>
  );
}
