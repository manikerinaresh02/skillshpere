import { Link, useLocation } from 'react-router-dom';
import { Button } from '@/components/ui/button';

const NotFound = () => {
  const { pathname } = useLocation();

  return (
    <main className="min-h-screen flex items-center justify-center bg-background px-4">
      <div className="text-center space-y-4">
        <h1 className="text-5xl font-medium text-primary">404</h1>
        <p className="text-xl text-foreground">Page not found</p>
        <p className="text-muted-foreground break-all">There's nothing at <code>{pathname}</code>.</p>
        <div className="flex gap-3 justify-center pt-2">
          <Button asChild>
            <Link to="/">Go to home</Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/dashboard">Open dashboard</Link>
          </Button>
        </div>
      </div>
    </main>
  );
};

export default NotFound;
