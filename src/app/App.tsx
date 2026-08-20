import React, { useEffect, useState } from 'react';
import { Navbar } from './components/Navbar';
import { DashboardPage } from './pages/DashboardPage';
import { EditorPage } from './pages/EditorPage';
import { PlayerPage } from './pages/PlayerPage';
import { getGuide } from '../lib/db';

export const App: React.FC = () => {
  const [currentHash, setCurrentHash] = useState(window.location.hash || '#/dashboard');
  const [activeGuideTitle, setActiveGuideTitle] = useState<string>('');

  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash || '#/dashboard';
      setCurrentHash(hash);

      if (hash.startsWith('#/editor/') || hash.startsWith('#/player/')) {
        const id = hash.split('/')[2];
        if (id) {
          getGuide(id).then(g => {
            if (g) setActiveGuideTitle(g.title);
          });
        }
      } else {
        setActiveGuideTitle('');
      }
    };

    handleHashChange();
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const renderCurrentPage = () => {
    if (currentHash.startsWith('#/editor/')) {
      const guideId = currentHash.split('/')[2];
      return <EditorPage guideId={guideId} />;
    }

    if (currentHash.startsWith('#/player/')) {
      const guideId = currentHash.split('/')[2];
      return <PlayerPage guideId={guideId} />;
    }

    return <DashboardPage />;
  };

  return (
    <div className="app-container">
      <Navbar
        currentPath={currentHash}
        guideTitle={activeGuideTitle}
      />
      <div className="main-content">
        {renderCurrentPage()}
      </div>
    </div>
  );
};
