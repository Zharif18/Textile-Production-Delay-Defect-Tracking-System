const { z } = require('zod');
const { DELAY_REASONS } = require('../models/DelayEvent');

const createDelaySchema = z.object({
  stageId: z.string().optional(),
  reason: z.enum(DELAY_REASONS),
  startAt: z.coerce.date().optional(),
  endAt: z.coerce.date().nullable().optional(),
  lostMinutes: z.coerce.number().int().min(1, 'Lost minutes must be at least 1'),
  notes: z.string().trim().max(500).optional(),
});

module.exports = { createDelaySchema };
