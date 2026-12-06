export const EXPERIENCE_OPTIONS = [
  { value: '0-1', label: '0-1 years' },
  { value: '2-3', label: '2-3 years' },
  { value: '4-5', label: '4-5 years' },
  { value: '6-10', label: '6-10 years' },
  { value: '10+', label: '10+ years' },
];

export const experienceLabel = (value?: string) =>
  EXPERIENCE_OPTIONS.find(option => option.value === value)?.label ?? value;

export const parseList = (value: string) =>
  [...new Set(value.split(',').map(item => item.trim()).filter(Boolean))];
