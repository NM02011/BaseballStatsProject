import { Tab } from '../App';

interface NavBarProps {
  activeTab: Tab;
  onTabChange: (tab: Tab) => void;
}

const TABS: { id: Tab; label: string }[] = [
  { id: 'home',          label: 'Home' },
  { id: 'search',        label: 'Search' },
  { id: 'what-to-watch', label: 'What to Watch' },
  { id: 'watchlist',     label: 'Watchlist' },
];

/**
 * Baseball diamond logo: red diamond shape with a white batter mid-swing silhouette.
 * Diamond is oriented point-down (rotated square), like an MLB infield viewed from above.
 */
function BatterLogo() {
  return (
    <svg
      className="navbar-logo-svg"
      viewBox="0 0 44 44"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Baseball diamond logo"
      focusable="false"
    >
      <defs>
        <clipPath id="logo-diamond-clip">
          <polygon points="22,1 43,22 22,43 1,22" />
        </clipPath>
      </defs>

      {/* Diamond background */}
      <polygon points="22,1 43,22 22,43 1,22" fill="#D50032" />
      {/* Subtle white border */}
      <polygon points="22,1 43,22 22,43 1,22" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="1.5" />

      {/* Batter silhouette — clipped to diamond boundary */}
      <g fill="white" clipPath="url(#logo-diamond-clip)">
        {/* Head */}
        <circle cx="19" cy="10.5" r="4.2" />
        {/* Helmet brim — extends forward (right) */}
        <path d="M21 13 Q27 11.5 30.5 12.5 L30.5 14.5 Q27.5 14 21.5 14.5 Z" />
        {/* Neck */}
        <rect x="17.5" y="14.5" width="4" height="2.5" rx="1" />
        {/* Torso — slightly tapered */}
        <path d="M15.5 17 C14.5 20.5 14 24 15.5 28 L24.5 28 C26 24 25.5 20.5 24.5 17 Z" />
        {/* Upper arms extending toward bat handle */}
        <path d="M23.5 19.5 Q29 21 34.5 23.5 L33 26.5 Q28 24.5 22.5 22.5 Z" />
        {/* Bat — thin polygon from hands to right diamond edge */}
        <polygon points="33,22.5 43,17 44,19 34.5,25.5" />
        {/* Front leg — angled forward */}
        <path d="M20.5 28 Q21.5 33 22 38.5 L25.5 38.5 Q25 33 24 28 Z" />
        {/* Back leg — angled back */}
        <path d="M16.5 28 Q16 33 15.5 38.5 L19 38.5 Q19.5 33 19.5 28 Z" />
        {/* Front foot */}
        <ellipse cx="24" cy="39.5" rx="4" ry="1.8" />
        {/* Back foot */}
        <ellipse cx="17" cy="39.5" rx="3.5" ry="1.6" />
      </g>
    </svg>
  );
}

export function NavBar({ activeTab, onTabChange }: NavBarProps) {
  return (
    <nav className="navbar">
      <div className="navbar-inner">
        <div className="navbar-brand">
          <BatterLogo />
        </div>

        <div className="navbar-tabs">
          {TABS.map(tab => (
            <button
              key={tab.id}
              className={`navbar-tab${activeTab === tab.id ? ' navbar-tab--active' : ''}`}
              onClick={() => onTabChange(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>
    </nav>
  );
}
