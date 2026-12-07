export const CONTACT_SUBJECTS = ['general', 'sales', 'support', 'partnership', 'feedback', 'meeting'] as const;
export type ContactSubject = typeof CONTACT_SUBJECTS[number];

export const CONTACT_SUBJECT_LABELS: Record<ContactSubject, string> = {
  general: 'General question',
  support: 'Help with my account or a bug',
  feedback: 'Feedback or a feature idea',
  partnership: 'Partnership',
  sales: 'Plans and pricing',
  meeting: 'Arrange a call',
};

export const subjectLabel = (subject: string) =>
  CONTACT_SUBJECT_LABELS[subject as ContactSubject] ?? subject;
