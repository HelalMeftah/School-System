import { z } from 'zod'

/**
 * Email that tolerates surrounding spaces and letter case:
 * "  Admin@Madar.local " is stored and matched as "admin@madar.local".
 */
export const normalizedEmail = z
  .string()
  .trim()
  .pipe(z.email())
  .transform((value) => value.toLowerCase())
