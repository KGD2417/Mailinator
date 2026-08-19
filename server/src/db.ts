import { PrismaClient } from '@prisma/client';

export const prisma = new PrismaClient();

export const parseAttrs = (json: string): Record<string, string> => {
  try {
    const v = JSON.parse(json || '{}');
    return v && typeof v === 'object' ? v : {};
  } catch {
    return {};
  }
};
