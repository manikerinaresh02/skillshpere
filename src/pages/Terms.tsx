import { Link } from 'react-router-dom';
import { LegalPage } from '@/components/legal/LegalPage';

const Terms = () => (
  <LegalPage
    title="Terms of Service"
    lastUpdated="December 6, 2026"
    intro={
      <p>
        These terms apply to your use of SkillSphere. By creating an account or using the site you agree
        to them. If you do not agree, please do not use the service.
      </p>
    }
    sections={[
      {
        id: 'your-account',
        title: 'Your account',
        body: (
          <p>
            You must give accurate information when you sign up and keep your password secure. You are
            responsible for activity on your account. Tell us straight away if you think someone else has
            accessed it.
          </p>
        ),
      },
      {
        id: 'acceptable-use',
        title: 'Acceptable use',
        body: (
          <ul className="list-disc pl-5 space-y-1">
            <li>Do not use SkillSphere for anything unlawful, or to harass or harm others.</li>
            <li>Do not post content in study groups or live sessions that you do not have the right to share.</li>
            <li>Do not try to disrupt the service, access other people's accounts, or scrape it at scale.</li>
          </ul>
        ),
      },
      {
        id: 'content',
        title: 'Content and insights',
        body: (
          <p>
            Market insights, salary figures and recommendations are provided for general guidance only.
            They are not a guarantee of job offers, salaries or outcomes, and you should use your own
            judgement when making career decisions.
          </p>
        ),
      },
      {
        id: 'plans',
        title: 'Plans and billing',
        body: (
          <p>
            Paid plans are described on the <Link to="/pricing" className="text-primary hover:underline">pricing page</Link>.
            Any fees, renewal terms and cancellation options will be shown to you before you are charged.
          </p>
        ),
      },
      {
        id: 'termination',
        title: 'Ending your use',
        body: (
          <p>
            You can stop using SkillSphere at any time and ask us to delete your account. We may suspend
            accounts that break these terms.
          </p>
        ),
      },
      {
        id: 'liability',
        title: 'Disclaimer',
        body: (
          <p>
            SkillSphere is provided "as is". To the extent the law allows, we are not liable for indirect
            losses arising from your use of the service.
          </p>
        ),
      },
      {
        id: 'changes',
        title: 'Changes to these terms',
        body: (
          <p>
            We may update these terms. When we make significant changes we will update the date at the top
            of this page. Questions? <Link to="/contact" className="text-primary hover:underline">Contact us</Link>.
          </p>
        ),
      },
    ]}
  />
);

export default Terms;
