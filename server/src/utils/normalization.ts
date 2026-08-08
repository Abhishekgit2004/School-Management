export const normalizeEmail = (value: string): string => value.trim().toLowerCase();

export const normalizeMobileNumber = (value: string): string => {
  const trimmed = value.trim();
  const hasPlus = trimmed.startsWith('+');
  const digits = trimmed.replace(/\D/g, '');
  return hasPlus ? `+${digits}` : digits;
};

export const buildDisplayName = (firstName: string, lastName: string): string =>
  `${firstName.trim()} ${lastName.trim()}`.trim();
