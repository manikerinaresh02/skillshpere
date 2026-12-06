import { ReactNode, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { Navigation } from '@/components/Navigation';
import { Footer } from '@/components/Footer';
import { Card, CardContent } from '@/components/ui/card';

interface LegalSection {
  id: string;
  title: string;
  body: ReactNode;
}

interface LegalPageProps {
  title: string;
  lastUpdated: string;
  intro: ReactNode;
  sections: LegalSection[];
}

export const LegalPage = ({ title, lastUpdated, intro, sections }: LegalPageProps) => {
  const { hash } = useLocation();

  // Jump to a section when the URL has a hash (e.g. /privacy#cookies).
  useEffect(() => {
    if (hash) {
      document.getElementById(hash.slice(1))?.scrollIntoView();
    } else {
      window.scrollTo(0, 0);
    }
  }, [hash]);

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      <main className="pt-28 pb-16">
        <div className="container mx-auto px-6 max-w-3xl">
          <h1 className="text-4xl font-poppins font-black mb-2">{title}</h1>
          <p className="text-sm text-muted-foreground mb-8">Last updated: {lastUpdated}</p>

          <Card className="glass-card">
            <CardContent className="p-8 space-y-8 leading-relaxed">
              <div className="text-muted-foreground">{intro}</div>

              <nav aria-label="Sections" className="text-sm">
                <ul className="list-disc pl-5 space-y-1">
                  {sections.map((section) => (
                    <li key={section.id}>
                      <a href={`#${section.id}`} className="text-primary hover:underline">
                        {section.title}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>

              {sections.map((section) => (
                <section key={section.id} id={section.id} className="scroll-mt-28 space-y-3">
                  <h2 className="text-xl font-poppins font-bold text-foreground">{section.title}</h2>
                  <div className="text-muted-foreground space-y-3">{section.body}</div>
                </section>
              ))}
            </CardContent>
          </Card>
        </div>
      </main>
      <Footer />
    </div>
  );
};
