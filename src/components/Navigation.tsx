import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '../contexts/AuthContext';
import { useIsAdmin } from '@/hooks/use-is-admin';
import { cn } from '@/lib/utils';
import { Logo } from './brand/Logo';

const NAV_ITEMS = [
  { label: 'Home', href: '/' },
  { label: 'Dashboard', href: '/dashboard' },
  { label: 'Features', href: '/features' },
  { label: 'Pricing', href: '/pricing' },
  { label: 'Contact', href: '/contact' },
];

const linkClass = (active: boolean) =>
  cn(
    'rounded-lg px-3 py-1.5 text-sm transition-colors duration-150',
    active ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
  );

export const Navigation = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { isAuthenticated, logout } = useAuth();
  const { isAdmin } = useIsAdmin();
  const [menuOpen, setMenuOpen] = useState(false);

  if (location.pathname === '/login' || location.pathname === '/register') return null;

  const handleLogout = async () => {
    setMenuOpen(false);
    await logout();
    navigate('/', { replace: true });
  };

  const accountLinks = isAuthenticated
    ? [
        ...(isAdmin ? [{ label: 'Inbox', href: '/admin/messages' }] : []),
        { label: 'Profile', href: '/profile' },
      ]
    : [];

  return (
    <nav className="fixed inset-x-0 top-0 z-50 border-b border-border bg-background/95">
      <div className="container mx-auto flex h-14 items-center justify-between px-6">
        <Logo />

        <div className="hidden items-center gap-1 md:flex">
          {NAV_ITEMS.map(item => {
            const active = location.pathname === item.href;
            return (
              <Link key={item.href} to={item.href} aria-current={active ? 'page' : undefined} className={linkClass(active)}>
                {item.label}
              </Link>
            );
          })}
        </div>

        <div className="hidden items-center gap-1 md:flex">
          {isAuthenticated ? (
            <>
              {accountLinks.map(item => (
                <Link key={item.href} to={item.href} className={linkClass(location.pathname === item.href)}>
                  {item.label}
                </Link>
              ))}
              <button type="button" onClick={handleLogout} className={linkClass(false)}>
                Sign out
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className={linkClass(false)}>Sign in</Link>
              <Button asChild size="sm" className="btn-primary ml-2 h-8 rounded-lg px-3">
                <Link to="/register">Get started</Link>
              </Button>
            </>
          )}
        </div>

        <Button
          variant="ghost"
          size="sm"
          onClick={() => setMenuOpen(open => !open)}
          className="h-9 w-9 p-0 md:hidden"
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={menuOpen}
        >
          {menuOpen ? <X className="h-[18px] w-[18px]" /> : <Menu className="h-[18px] w-[18px]" />}
        </Button>
      </div>

      {menuOpen && (
        <div className="border-t border-border bg-background px-6 pb-4 pt-2 md:hidden">
          <div className="flex flex-col">
            {[...NAV_ITEMS, ...accountLinks].map(item => (
              <Link
                key={item.href}
                to={item.href}
                onClick={() => setMenuOpen(false)}
                className={cn('rounded-lg px-3 py-2.5 text-[15px]', location.pathname === item.href ? 'bg-raised text-foreground' : 'text-muted-foreground')}
              >
                {item.label}
              </Link>
            ))}
          </div>
          <div className="mt-3 border-t border-border pt-3">
            {isAuthenticated ? (
              <button type="button" onClick={handleLogout} className="w-full rounded-lg px-3 py-2.5 text-left text-[15px] text-muted-foreground">
                Sign out
              </button>
            ) : (
              <div className="flex flex-col gap-2">
                <Link to="/login" onClick={() => setMenuOpen(false)} className="rounded-lg px-3 py-2.5 text-[15px] text-muted-foreground">Sign in</Link>
                <Button asChild className="btn-primary h-11 rounded-[10px]">
                  <Link to="/register" onClick={() => setMenuOpen(false)}>Get started</Link>
                </Button>
              </div>
            )}
          </div>
        </div>
      )}
    </nav>
  );
};
