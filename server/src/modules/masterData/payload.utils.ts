import { Types } from 'mongoose';

export const pickDefined = (input: Record<string, unknown>, fields: readonly string[]): Record<string, unknown> => {
  const output: Record<string, unknown> = {};
  for (const field of fields) if (input[field] !== undefined) output[field] = input[field];
  return output;
};

export const convertObjectIds = (input: Record<string, unknown>, fields: readonly string[]): Record<string, unknown> => {
  const output = { ...input };
  for (const field of fields) {
    const value = output[field];
    if (typeof value === 'string') output[field] = new Types.ObjectId(value);
    if (Array.isArray(value)) output[field] = value.map((item) => new Types.ObjectId(String(item)));
  }
  return output;
};

export const normaliseCode = (value: unknown): string => String(value).trim().toUpperCase();
