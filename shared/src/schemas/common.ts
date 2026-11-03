import { z } from 'zod';

// Bounded non-empty string. Real IDs are UUIDs; mock IDs are readable slugs.
export const idSchema = z.string().min(1).max(64);

// Query strings arrive as text ("true"/"false", "20"), so we convert them.
export const queryBoolean = z.enum(['true', 'false']).transform((v) => v === 'true');

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});
