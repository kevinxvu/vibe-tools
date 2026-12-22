import React from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Loader2 } from 'lucide-react';
import { Button } from './UI';

export const PageLoading: React.FC = () => (
  <div className="flex-1 flex items-center justify-center p-12" role="status">
    <Loader2 className="animate-spin text-indigo-500" size={32} />
  </div>
);

const LoadError: React.FC = () => {
  const { t } = useTranslation();
  return (
    <div className="flex-1 flex flex-col items-center justify-center gap-4 p-12 text-center" role="alert">
      <p className="text-slate-600 dark:text-slate-300">{t('common.loadFailed')}</p>
      <Button onClick={() => window.location.reload()}>{t('common.reload')}</Button>
    </div>
  );
};

class Boundary extends React.Component<{ children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? <LoadError /> : this.props.children;
  }
}

/** Offers a reload if a page fails, e.g. because a deployment replaced the files of an open tab. */
export const PageBoundary: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  // The key clears the error when the user moves to another page
  <Boundary key={useLocation().pathname}>{children}</Boundary>
);
