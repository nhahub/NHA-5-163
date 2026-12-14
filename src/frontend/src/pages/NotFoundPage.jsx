import { FileQuestion } from 'lucide-react';
import { Link } from '../lib/router.jsx';
import { Button, EmptyState } from '../components/ui/index.js';
import { useT } from '../lib/i18n.jsx';

export function NotFoundPage() {
  const { t } = useT();
  return (
    <div className="py-10">
      <EmptyState
        icon={FileQuestion}
        title={t('Page not found')}
        description={t('The page you requested does not exist or may have moved.')}
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <Link to="/analyze">
              <Button variant="primary">{t('Start new analysis')}</Button>
            </Link>
            <Link to="/history">
              <Button variant="secondary">{t('View history')}</Button>
            </Link>
          </div>
        }
      />
    </div>
  );
}
