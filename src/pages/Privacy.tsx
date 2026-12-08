import { Link } from 'react-router-dom';
import { LegalPage } from '@/components/legal/LegalPage';

const Privacy = () => (
  <LegalPage
    title="Privacy Policy"
    lastUpdated="December 6, 2026"
    intro={
      <p>
        This policy explains what information SkillSphere collects when you use the site, why we
        collect it, and the choices you have. We only collect what we need to run your account and
        respond to you.
      </p>
    }
    sections={[
      {
        id: 'information-we-collect',
        title: 'Information we collect',
        body: (
          <>
            <p>
              <strong className="text-foreground">Account details.</strong> When you create an account we
              store your email address, name, and the optional profile details you choose to give us:
              job title, company, experience level and interests.
            </p>
            <p>
              <strong className="text-foreground">Messages you send us.</strong> When you use the contact
              form we store your name, email, company (if given), the subject and your message.
            </p>
            <p>
              <strong className="text-foreground">Sign-in through GitHub or Google.</strong> If you choose
              one of these, the provider shares your name and email address with us. We do not get your
              password for that provider.
            </p>
          </>
        ),
      },
      {
        id: 'how-we-use-it',
        title: 'How we use your information',
        body: (
          <ul className="list-disc pl-5 space-y-1">
            <li>To create and secure your account and keep you signed in.</li>
            <li>To personalise your dashboard, such as skill recommendations based on your interests.</li>
            <li>To reply to messages you send us.</li>
            <li>To send account emails you ask for, such as confirming your email or resetting your password.</li>
          </ul>
        ),
      },
      {
        id: 'sharing',
        title: 'Sharing and storage',
        body: (
          <p>
            We do not sell your information. Account data and messages are stored with our hosting and
            database provider, Supabase, which processes it on our behalf. We may disclose information if
            the law requires it.
          </p>
        ),
      },
      {
        id: 'cookies',
        title: 'Cookies and local storage',
        body: (
          <p>
            SkillSphere keeps your sign-in session in your browser's local storage so you stay signed in
            between visits. We do not use advertising or third-party tracking cookies. Signing out removes
            the session from your browser.
          </p>
        ),
      },
      {
        id: 'your-choices',
        title: 'Your choices',
        body: (
          <p>
            You can view and update your profile at any time from your{' '}
            <Link to="/profile" className="text-primary hover:underline">profile page</Link>. You can delete your
            account and its data yourself under Profile, Security, Delete account. If you can't sign in,{' '}
            <Link to="/contact?subject=support" className="text-primary hover:underline">contact us</Link> and we will remove it.
          </p>
        ),
      },
      {
        id: 'contact',
        title: 'Contact',
        body: (
          <p>
            Questions about this policy? Reach us through the{' '}
            <Link to="/contact" className="text-primary hover:underline">contact page</Link> or at{' '}
            <a href="mailto:hello@skillsphere.com" className="text-primary hover:underline">hello@skillsphere.com</a>.
          </p>
        ),
      },
    ]}
  />
);

export default Privacy;
