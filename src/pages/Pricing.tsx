import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Navigation } from '@/components/Navigation';
import { Footer } from '@/components/Footer';
import { PageHero } from '@/components/marketing/PageHero';
import { CtaBanner } from '@/components/marketing/CtaBanner';
import { Reveal } from '@/components/motion/Reveal';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Check, Star, Zap, Crown, Users} from 'lucide-react';

const Pricing = () => {
  const [isAnnual, setIsAnnual] = useState(true);

  const plans = [
    {
      name: 'Starter',
      description: 'Perfect for individuals starting their career journey',
      price: { monthly: 0, annual: 0 },
      features: [
        'Basic skill tracking',
        'Limited market insights',
        '5 skills per month',
        'Basic job recommendations',
        'Community access',
        'Email support',
      ],
      icon: Users,
      color: 'text-muted-foreground',
      bgColor: 'bg-muted/20',
      popular: false,
    },
    {
      name: 'Professional',
      description: 'Ideal for active professionals seeking career growth',
      price: { monthly: 29, annual: 290 },
      features: [
        'Advanced skill tracking',
        'Full market insights',
        'Unlimited skills',
        'AI-powered recommendations',
        'Learning path customization',
        'Priority support',
        'Advanced analytics',
        'Job application tracking',
      ],
      icon: Zap,
      color: 'text-primary',
      bgColor: 'bg-primary/10',
      popular: true,
    },
    {
      name: 'Enterprise',
      description: 'For teams and organizations with advanced needs',
      price: { monthly: 99, annual: 990 },
      features: [
        'Everything in Professional',
        'Team collaboration tools',
        'Custom learning paths',
        'Advanced reporting',
        'API access',
        'Dedicated support',
        'Custom integrations',
        'White-label options',
      ],
      icon: Crown,
      color: 'text-secondary',
      bgColor: 'bg-secondary/10',
      popular: false,
    },
  ];

  const getCurrentPrice = (plan: (typeof plans)[number]) => {
    return isAnnual ? plan.price.annual : plan.price.monthly;
  };

  return (
    <div className="min-h-screen">
      <Navigation />
      
      <PageHero
        eyebrow="Pricing"
        title={<>Simple plans, <span className="text-gradient">start free</span></>}
        description="Start free and upgrade as you grow. Every plan includes the core features."
      >
        <div className="mt-8 inline-flex items-center gap-3 rounded-full border border-border/60 bg-card/50 px-4 py-2">
          <span className={`text-sm ${!isAnnual ? 'text-foreground' : 'text-muted-foreground'}`}>Monthly</span>
          <Switch checked={isAnnual} onCheckedChange={setIsAnnual} aria-label="Bill annually" />
          <span className={`text-sm ${isAnnual ? 'text-foreground' : 'text-muted-foreground'}`}>Annual</span>
          <Badge variant="outline" className={`border-secondary/40 text-secondary transition-opacity ${isAnnual ? 'opacity-100' : 'opacity-0'}`}>
            Save up to 20%
          </Badge>
        </div>
      </PageHero>

      <div>
        {/* Pricing Cards */}
        <div className="container mx-auto px-6 py-12">
          <div className="grid md:grid-cols-3 gap-8 max-w-6xl mx-auto">
            {plans.map((plan, index) => (
              <Reveal key={plan.name} delay={index * 0.1} className="relative">
                {plan.popular && (
                  <div className="absolute -top-4 left-1/2 z-10 -translate-x-1/2">
                    <Badge className="bg-gradient-primary text-primary-foreground border-0 px-4 py-1 shadow-glow">
                      <Star className="w-3 h-3 mr-1" />
                      Most Popular
                    </Badge>
                  </div>
                )}
                
                <Card className={`glass-card card-hover h-full relative rounded-2xl ${
                  plan.popular ? 'border-primary/50 ring-1 ring-primary/30' : ''
                }`}>
                  <CardHeader className="text-center pb-6">
                    <div className={`w-12 h-12 ${plan.bgColor} ${plan.color} rounded-lg flex items-center justify-center mx-auto mb-4`}>
                      <plan.icon className="w-6 h-6" />
                    </div>
                    <CardTitle className="text-2xl font-poppins font-bold">
                      {plan.name}
                    </CardTitle>
                    <p className="text-muted-foreground">
                      {plan.description}
                    </p>
                  </CardHeader>
                  
                  <CardContent className="space-y-6">
                    {/* Pricing */}
                    <div className="text-center">
                      <div className="flex items-baseline justify-center space-x-1">
                        <span className="text-5xl font-poppins font-extrabold text-foreground tabular-nums">
                          ${getCurrentPrice(plan)}
                        </span>
                        {plan.price.monthly > 0 && (
                          <span className="text-muted-foreground">
                            /{isAnnual ? 'year' : 'month'}
                          </span>
                        )}
                      </div>
                      {plan.price.monthly > 0 && isAnnual && (
                        <p className="text-sm text-secondary mt-1">
                          Save ${plan.price.monthly * 12 - plan.price.annual}/year
                        </p>
                      )}
                    </div>

                    {/* Features */}
                    <div className="space-y-3">
                      {plan.features.map((feature) => (
                        <div key={feature} className="flex items-center space-x-3">
                          <Check className="w-4 h-4 text-primary flex-shrink-0" />
                          <span className="text-sm text-foreground">{feature}</span>
                        </div>
                      ))}
                    </div>

                    {/* CTA Button */}
                    <Button 
                      asChild
                      className={`w-full ${
                        plan.popular 
                          ? 'btn-primary' 
                          : 'bg-muted text-foreground hover:bg-muted/70'
                      }`}
                    >
                      <Link
                        to={
                          plan.name === 'Enterprise'
                            ? '/contact?subject=sales'
                            : `/register?plan=${plan.name.toLowerCase()}&billing=${isAnnual ? 'annual' : 'monthly'}`
                        }
                      >
                        {plan.price.monthly === 0
                          ? 'Get Started Free'
                          : plan.name === 'Enterprise'
                            ? 'Contact Sales'
                            : 'Choose Plan'}
                      </Link>
                    </Button>
                  </CardContent>
                </Card>
              </Reveal>
            ))}
          </div>
        </div>

        {/* FAQ Section */}
        <div className="container mx-auto px-6 py-16">
          <Reveal className="text-center mb-10">
            <h2 className="text-3xl sm:text-4xl font-extrabold">Frequently asked questions</h2>
          </Reveal>

          <div className="grid md:grid-cols-2 gap-8 max-w-4xl mx-auto">
            {[
              {
                question: 'Can I change my plan anytime?',
                answer: 'Yes, you can upgrade or downgrade your plan at any time. Changes take effect immediately.',
              },
              {
                question: 'Is there a free trial?',
                answer: 'Yes, you can start with our free plan and upgrade when you need more features.',
              },
              {
                question: 'What payment methods do you accept?',
                answer: 'We accept all major credit cards, PayPal, and bank transfers for annual plans.',
              },
              {
                question: 'Can I cancel my subscription?',
                answer: 'Yes, you can cancel your subscription at any time. No long-term contracts required.',
              },
              {
                question: 'Do you offer team discounts?',
                answer: 'Yes, we offer special pricing for teams of 5+ users. Contact us for details.',
              },
              {
                question: 'Is my data secure?',
                answer: 'Absolutely. We use enterprise-grade security and never share your personal data.',
              },
            ].map((faq, index) => (
              <Reveal key={faq.question} delay={(index % 2) * 0.08}>
                <Card className="glass-card h-full rounded-2xl">
                  <CardContent className="p-6">
                    <h3 className="font-semibold text-foreground mb-2">{faq.question}</h3>
                    <p className="text-sm text-muted-foreground">{faq.answer}</p>
                  </CardContent>
                </Card>
              </Reveal>
            ))}
          </div>
        </div>

      </div>

      <CtaBanner title="Ready to get started?" />
      <Footer />
    </div>
  );
};

export default Pricing; 