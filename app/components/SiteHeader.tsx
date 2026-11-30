import { Link, NavLink } from 'react-router';
import type { Theme } from '~/lib/cookies.server';
import { LogoMark } from './icons';
import { ThemeSwitch } from './ThemeSwitch';

export function SiteHeader({ theme, hasNotebook }: { theme: Theme; hasNotebook: boolean }) {
  return (
    <header className="site-header">
      <div className="site-header__inner">
        <Link to="/" className="brand" aria-label="Writr home">
          <LogoMark />
          <span className="brand__name" aria-hidden="true">
            Writr
          </span>
        </Link>
        <nav aria-label="Main" className="site-nav">
          <ul>
            {hasNotebook ? (
              <li>
                <NavLink to="/notes" className="site-nav__link">
                  Notes
                </NavLink>
              </li>
            ) : null}
            <li>
              <NavLink to="/sync" className="site-nav__link">
                Sync
              </NavLink>
            </li>
          </ul>
        </nav>
        <ThemeSwitch theme={theme} />
      </div>
    </header>
  );
}
