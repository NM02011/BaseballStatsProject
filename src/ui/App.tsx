import { useState } from 'react';
import { NavBar } from './components/NavBar';
import { HomePage } from './components/HomePage';
import { SearchPage } from './components/SearchPage';
import { WhatToWatchPage } from './components/WhatToWatchPage';
import { TeamDetailPage } from './components/TeamDetailPage';
import { WatchlistPage } from './components/WatchlistPage';
import { Team } from '../models/Team';

export type Tab = 'home' | 'search' | 'what-to-watch' | 'watchlist';

function loadWatchlist(): Set<string> {
  try {
    const raw = localStorage.getItem('watchlist');
    return raw ? new Set(JSON.parse(raw) as string[]) : new Set();
  } catch {
    return new Set();
  }
}

function saveWatchlist(wl: Set<string>): void {
  try {
    localStorage.setItem('watchlist', JSON.stringify([...wl]));
  } catch { /* storage unavailable */ }
}

export function App() {
  const [activeTab, setActiveTab]       = useState<Tab>('home');
  const [selectedTeam, setSelectedTeam] = useState<Team | null>(null);
  const [watchlist, setWatchlist]       = useState<Set<string>>(loadWatchlist);

  function handleWatchlistToggle(key: string) {
    setWatchlist(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key); else next.add(key);
      saveWatchlist(next);
      return next;
    });
  }

  function handleTabChange(tab: Tab) {
    setActiveTab(tab);
    setSelectedTeam(null);
  }

  // Team detail can be reached from any tab — it overlays the current tab content.
  if (selectedTeam) {
    return (
      <div className="app">
        <NavBar activeTab={activeTab} onTabChange={handleTabChange} />
        <main className="main-content">
          <TeamDetailPage
            team={selectedTeam}
            onBack={() => setSelectedTeam(null)}
            watchlist={watchlist}
            onWatchlistToggle={handleWatchlistToggle}
          />
        </main>
      </div>
    );
  }

  return (
    <div className="app">
      <NavBar activeTab={activeTab} onTabChange={handleTabChange} />
      <main className="main-content">

        {activeTab === 'home' && (
          <HomePage onTeamSelect={setSelectedTeam} />
        )}

        {activeTab === 'search' && (
          <SearchPage
            onTeamSelect={setSelectedTeam}
            watchlist={watchlist}
            onWatchlistToggle={handleWatchlistToggle}
          />
        )}

        {activeTab === 'what-to-watch' && (
          <WhatToWatchPage
            watchlist={watchlist}
            onWatchlistToggle={handleWatchlistToggle}
            onTeamSelect={setSelectedTeam}
          />
        )}

        {activeTab === 'watchlist' && (
          <WatchlistPage
            watchlist={watchlist}
            onWatchlistToggle={handleWatchlistToggle}
            onTeamSelect={setSelectedTeam}
          />
        )}

      </main>
    </div>
  );
}
