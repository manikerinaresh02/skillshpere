import { Link } from 'react-router-dom';
import { Logo } from './brand/Logo';

type FooterLink = { label: string; to: string };

const FOOTER_LINKS: Record<string, FooterLink[]> = {
  Product: [
    { label: 'Features', to: '/features' },
    { label: 'Pricing', to: '/pricing' },
    { label: 'Dashboard', to: '/dashboard' },
    { label: 'For teams', to: '/contact?subject=partnership' },
  ],
  Company: [
    { label: 'Contact', to: '/contact' },
    { label: 'Support', to: '/contact?subject=support' },
    { label: 'Partnerships', to: '/contact?subject=partnership' },
    { label: 'Feedback', to: '/contact?subject=feedback' },
  ],
  Legal: [
    { label: 'Privacy policy', to: '/privacy' },
    { label: 'Terms of service', to: '/terms' },
    { label: 'Cookies', to: '/privacy#cookies' },
  ],
};

export const Footer = () => (
  <footer className="border-t border-border bg-deep py-12">
    <div className="container mx-auto px-6">
      <div className="grid gap-10 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <Logo className="mb-4" />
          <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
            Live job-market insights, skill assessments and learning paths, with study groups to learn alongside others.
          </p>
        </div>

        {Object.entries(FOOTER_LINKS).map(([category, links]) => (
          <div key={category}>
            <h4 className="mb-3 text-sm text-foreground">{category}</h4>
            <ul className="space-y-2">
              {links.map(link => (
                <li key={link.label}>
                  <Link to={link.to} className="text-sm text-muted-foreground transition-colors duration-150 hover:text-foreground">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="mt-10 flex flex-col gap-2 border-t border-border pt-6 text-[13px] text-subtle sm:flex-row sm:justify-between">
        <p>© {new Date().getFullYear()} SkillSphere</p>
        <p>Job data from the Adzuna API</p>
      </div>
    </div>
  </footer>
);
