import { validateApplication } from './application-form';

const validForm = {
  aboutYou: {
    displayName: 'Aisha Khan',
    headline: 'Old Delhi born and raised, food is my love language',
    about: 'I have lived in Old Delhi my whole life and love sharing its food and stories.',
  },
  hosting: {
    primaryCity: 'Delhi',
    areas: ['Chandni Chowk'],
    languages: ['English', 'Hindi'],
    categories: ['food-walks'],
  },
  experience: {
    motivation: 'I want to share the real Delhi with travelers who want authentic food.',
  },
  verification: {
    documents: [
      { type: 'PASSPORT', front: 'file://front.jpg', back: 'file://back.jpg', status: 'PENDING' },
    ],
  },
  emergencyContact: { name: 'Sam Khan', relationship: 'Sibling', phone: '+911234567890' },
  agreements: {
    communityGuidelines: true,
    localBuddyAgreement: true,
    terms: true,
    privacy: true,
  },
};

describe('validateApplication', () => {
  it('accepts a complete application (socials optional)', () => {
    expect(validateApplication(validForm).success).toBe(true);
  });

  it('rejects when a required section is missing', () => {
    const { aboutYou: _omit, ...withoutAbout } = validForm;
    const result = validateApplication(withoutAbout);
    expect(result.success).toBe(false);
    expect(result.issues.some((i) => i.section === 'aboutYou')).toBe(true);
  });

  it('rejects when an agreement is not accepted', () => {
    const result = validateApplication({
      ...validForm,
      agreements: { ...validForm.agreements, terms: false },
    });
    expect(result.success).toBe(false);
    expect(result.issues.some((i) => i.section === 'agreements')).toBe(true);
  });

  it('rejects when no category is selected', () => {
    const result = validateApplication({
      ...validForm,
      hosting: { ...validForm.hosting, categories: [] },
    });
    expect(result.success).toBe(false);
  });

  it('rejects when no verification document is provided', () => {
    const result = validateApplication({ ...validForm, verification: { documents: [] } });
    expect(result.success).toBe(false);
    expect(result.issues.some((i) => i.section === 'verification')).toBe(true);
  });
});
