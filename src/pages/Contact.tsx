import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Navigation } from '@/components/Navigation';
import { Footer } from '@/components/Footer';
import { PageHero } from '@/components/marketing/PageHero';
import { Reveal } from '@/components/motion/Reveal';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CONTACT_SUBJECTS as SUBJECTS, CONTACT_SUBJECT_LABELS as SUBJECT_LABELS, type ContactSubject as Subject } from '@/lib/contact';
import { Bug, KeyRound, Lightbulb, Mail, MessageSquare, Send } from 'lucide-react';

const SENT_MESSAGE = "Message sent. We'll reply to the email address you gave.";

const emptyForm = {
  firstName: '',
  lastName: '',
  email: '',
  company: '',
  message: '',
};

const TIPS = [
  {
    icon: KeyRound,
    title: "Can't sign in?",
    text: (
      <>
        Try <Link to="/forgot-password" className="text-primary hover:underline">resetting your password</Link> first.
        If the reset email doesn't arrive, check your spam folder.
      </>
    ),
  },
  {
    icon: Bug,
    title: 'Found a bug?',
    text: 'Tell us what you clicked, what you expected and what happened instead. The page address helps too.',
  },
  {
    icon: Lightbulb,
    title: 'Have an idea?',
    text: 'Feature requests are welcome. Tell us what you are trying to do and we will see how SkillSphere can help.',
  },
];

const FAQ = [
  {
    question: 'How quickly will I hear back?',
    answer: 'SkillSphere is run by a small team. We read every message and reply by email, usually within a few days.',
  },
  {
    question: 'Is SkillSphere free?',
    answer: 'Yes. Everything you see in the dashboard today is free. Paid plans may come later; see the Pricing page.',
  },
  {
    question: 'How do I delete my account?',
    answer: 'Sign in, open your Profile, go to the Security tab and choose "Delete my account". If you can\'t sign in, message us from the email on your account and we will delete it.',
  },
  {
    question: 'Where does the job data come from?',
    answer: 'Job counts, salaries and job ads come from the Adzuna jobs API and are refreshed regularly.',
  },
];

const Contact = () => {
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSent, setIsSent] = useState(false);
  const [form, setForm] = useState(emptyForm);

  const requestedSubject = searchParams.get('subject');
  const [subject, setSubject] = useState<Subject>(
    SUBJECTS.includes(requestedSubject as Subject) ? (requestedSubject as Subject) : 'general'
  );

  // Pre-fill name and email for signed-in users.
  useEffect(() => {
    if (!user) return;
    const [first = '', ...rest] = user.name.split(' ');
    setForm(prev => ({
      ...prev,
      firstName: prev.firstName || first,
      lastName: prev.lastName || rest.join(' '),
      email: prev.email || user.email,
      company: prev.company || user.company || '',
    }));
  }, [user]);

  const updateField = (field: keyof typeof emptyForm) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm(prev => ({ ...prev, [field]: e.target.value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    const { error } = await supabase.from('contact_messages').insert({
      first_name: form.firstName.trim(),
      last_name: form.lastName.trim(),
      email: form.email.trim(),
      company: form.company.trim() || null,
      subject,
      message: form.message.trim(),
      user_id: user?.id ?? null,
    });
    setIsSubmitting(false);

    if (error) {
      console.error('Error sending contact message:', error);
      toast.error('Your message could not be sent. Please check your connection and try again.');
      return;
    }

    toast.success("Thanks! Your message has been sent.");
    setIsSent(true);
    setForm(emptyForm);
    setSubject('general');
  };

  return (
    <div className="min-h-screen">
      <Navigation />

      <PageHero
        eyebrow="Contact"
        title={<>Let's <span className="text-gradient">talk</span></>}
        description="Questions, feedback or a problem with your account? Send us a message and we'll reply by email."
      />

      <section className="container mx-auto px-6 pb-16">
        <div className="mx-auto grid max-w-6xl gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <Reveal>
            <Card className="glass-card rounded-2xl">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <MessageSquare className="h-5 w-5 text-primary" />
                  Send us a message
                </CardTitle>
              </CardHeader>
              <CardContent>
                {isSent && (
                  <div role="status" className="mb-4 rounded-lg border border-secondary/30 bg-secondary/10 p-4 text-sm">
                    {SENT_MESSAGE}
                  </div>
                )}
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="firstName">First Name</Label>
                      <Input id="firstName" required maxLength={100} value={form.firstName} onChange={updateField('firstName')} />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="lastName">Last Name</Label>
                      <Input id="lastName" required maxLength={100} value={form.lastName} onChange={updateField('lastName')} />
                    </div>
                  </div>

                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="email">Email</Label>
                      <Input id="email" type="email" required maxLength={320} value={form.email} onChange={updateField('email')} />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="company">Company <span className="text-muted-foreground">(optional)</span></Label>
                      <Input id="company" maxLength={200} value={form.company} onChange={updateField('company')} />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="subject">Subject</Label>
                    <Select value={subject} onValueChange={(value) => setSubject(value as Subject)}>
                      <SelectTrigger id="subject">
                        <SelectValue placeholder="Select a subject" />
                      </SelectTrigger>
                      <SelectContent>
                        {SUBJECTS.map(s => (
                          <SelectItem key={s} value={s}>{SUBJECT_LABELS[s]}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="message">Message</Label>
                    <Textarea
                      id="message"
                      rows={6}
                      placeholder="Tell us how we can help..."
                      required
                      maxLength={5000}
                      value={form.message}
                      onChange={updateField('message')}
                    />
                  </div>

                  <Button type="submit" className="btn-primary w-full" disabled={isSubmitting}>
                    <Send className={`mr-2 h-4 w-4 ${isSubmitting ? 'animate-pulse' : ''}`} />
                    {isSubmitting ? 'Sending...' : 'Send Message'}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </Reveal>

          <Reveal delay={0.1} className="space-y-4">
            <div className="rounded-2xl border border-border/60 bg-card/40 p-6">
              <Mail className="mb-3 h-5 w-5 text-secondary" />
              <h2 className="mb-1 text-lg font-semibold">How we reply</h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Every message goes straight to the SkillSphere team. We answer by email, usually within a few days.
              </p>
            </div>
            {TIPS.map(tip => (
              <div key={tip.title} className="flex gap-4 rounded-2xl border border-border/60 bg-card/40 p-5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <tip.icon className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="mb-1 font-semibold">{tip.title}</h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">{tip.text}</p>
                </div>
              </div>
            ))}
          </Reveal>
        </div>
      </section>

      <section className="container mx-auto px-6 pb-24">
        <Reveal className="mb-10 text-center">
          <h2 className="text-3xl font-extrabold sm:text-4xl">Frequently asked questions</h2>
        </Reveal>
        <div className="mx-auto grid max-w-4xl gap-5 md:grid-cols-2">
          {FAQ.map((faq, index) => (
            <Reveal key={faq.question} delay={(index % 2) * 0.08}>
              <Card className="glass-card h-full rounded-2xl">
                <CardContent className="p-6">
                  <h3 className="mb-2 font-semibold text-foreground">{faq.question}</h3>
                  <p className="text-sm text-muted-foreground">{faq.answer}</p>
                </CardContent>
              </Card>
            </Reveal>
          ))}
        </div>
      </section>

      <Footer />
    </div>
  );
};

export default Contact;
