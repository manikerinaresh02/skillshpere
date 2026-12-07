import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Inbox, LogOut, Menu, X } from 'lucide-react';
import { useIsAdmin } from '@/hooks/use-is-admin';
import { useEffect, useState } from 'react';
import { Logo } from './brand/Logo';

export const Navigation = () => {
  const location = useLocation();
  const { isAuthenticated, logout } = useAuth();
  const { isAdmin } = useIsAdmin();
  const navigate = useNavigate();
  const handleLogout = async () => {
    await logout();
    navigate('/', { replace: true });
  };
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const navItems = [
    { label: 'Home', href: '/', active: location.pathname === '/' },
    { label: 'Dashboard', href: '/dashboard', active: location.pathname === '/dashboard' },
    { label: 'Features', href: '/features', active: location.pathname === '/features' },
    { label: 'Pricing', href: '/pricing', active: location.pathname === '/pricing' },
    { label: 'Contact', href: '/contact', active: location.pathname === '/contact' },
  ];

  const isAuthPage = location.pathname === '/login' || location.pathname === '/register';

  if (isAuthPage) {
    return null; // Don't show navigation on auth pages
  }

  return (
    <motion.nav
      initial={{ y: -20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.5 }}
      className={`fixed top-0 left-0 right-0 z-50 transition-[background-color,border-color,backdrop-filter] duration-300 border-b ${
        scrolled || isMobileMenuOpen
          ? 'bg-background/80 backdrop-blur-xl border-border/60'
          : 'bg-transparent border-transparent'
      }`}
    >
      <div className="container mx-auto px-6 py-3">
        <div className="flex items-center justify-between">
          <Logo size={34} />

          {/* Desktop Navigation Items */}
          <div className="hidden md:flex items-center gap-1 rounded-full border border-border/60 bg-card/40 p-1">
            {navItems.map(item => (
              <Link
                key={item.label}
                to={item.href}
                aria-current={item.active ? 'page' : undefined}
                className={`relative rounded-full px-4 py-1.5 text-sm font-medium transition-colors duration-200 ${
                  item.active ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {item.active && (
                  <motion.span
                    layoutId="nav-pill"
                    className="absolute inset-0 rounded-full bg-muted"
                    transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                  />
                )}
                <span className="relative">{item.label}</span>
              </Link>
            ))}
          </div>

          {/* Desktop CTA Buttons */}
          <div className="hidden md:flex items-center gap-2">
            {isAuthenticated ? (
              <>
                {isAdmin && (
                  <Button asChild variant="ghost" className="text-muted-foreground hover:text-foreground">
                    <Link to="/admin/messages">
                      <Inbox className="w-4 h-4 mr-2" />
                      Inbox
                    </Link>
                  </Button>
                )}
                <Button asChild variant="ghost" className="text-muted-foreground hover:text-foreground">
                  <Link to="/profile">
                    Profile
                  </Link>
                </Button>
                <Button 
                  variant="ghost" 
                  className="text-muted-foreground hover:text-destructive"
                  onClick={handleLogout}
                >
                  <LogOut className="w-4 h-4 mr-2" />
                  Logout
                </Button>
              </>
            ) : (
              <>
                <Button asChild variant="ghost" className="text-muted-foreground hover:text-foreground">
                  <Link to="/login">
                    Sign In
                  </Link>
                </Button>
                <Button asChild className="btn-primary">
                  <Link to="/register">
                    Get Started
                  </Link>
                </Button>
              </>
            )}
          </div>

          {/* Mobile Menu Button */}
          <div className="md:hidden">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="bg-card/60"
              aria-label={isMobileMenuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={isMobileMenuOpen}
            >
              {isMobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </Button>
          </div>
        </div>

        {/* Mobile Menu */}
        {isMobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="md:hidden mt-3 pt-3 pb-2 border-t border-border/60"
          >
            {/* Mobile Navigation Items */}
            <div className="space-y-2 mb-4">
              {navItems.map((item) => (
                <Link
                  key={item.label}
                  to={item.href}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className={`block py-2 px-3 rounded-lg font-medium transition-colors duration-200 ${
                    item.active
                      ? 'bg-muted text-foreground'
                      : 'text-muted-foreground hover:text-foreground hover:bg-muted/60'
                  }`}
                >
                  {item.label}
                </Link>
              ))}
            </div>

            {/* Mobile CTA Buttons */}
            <div className="space-y-2">
              {isAuthenticated ? (
                <>
                  {isAdmin && (
                    <Button asChild variant="outline" className="w-full">
                      <Link to="/admin/messages" onClick={() => setIsMobileMenuOpen(false)}>
                        <Inbox className="w-4 h-4 mr-2" />
                        Inbox
                      </Link>
                    </Button>
                  )}
                  <Button asChild variant="outline" className="w-full">
                    <Link to="/profile" onClick={() => setIsMobileMenuOpen(false)}>
                      Profile
                    </Link>
                  </Button>
                  <Button 
                    variant="outline" 
                    className="text-destructive hover:text-destructive w-full"
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      handleLogout();
                    }}
                  >
                    <LogOut className="w-4 h-4 mr-2" />
                    Logout
                  </Button>
                </>
              ) : (
                <>
                  <Button asChild variant="outline" className="w-full">
                    <Link to="/login" onClick={() => setIsMobileMenuOpen(false)}>
                      Sign In
                    </Link>
                  </Button>
                  <Button asChild className="btn-primary w-full">
                    <Link to="/register" onClick={() => setIsMobileMenuOpen(false)}>
                      Get Started
                    </Link>
                  </Button>
                </>
              )}
            </div>
          </motion.div>
        )}
      </div>
    </motion.nav>
  );
};