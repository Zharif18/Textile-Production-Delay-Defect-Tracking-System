const { z } = require('zod');
const {
  DEFECT_CATEGORIES,
  DEFECT_SEVERITIES,
  DEFECT_STATUSES,
} = require('../models/Defect');

const createDefectSchema = z.object({
  stageId: z.string().min(1, 'Stage ID is required'),
  category: z.enum(DEFECT_CATEGORIES).default('Stitching'),
  defectType: z.string().trim().min(2, 'Defect type is required').max(120),
  severity: z.enum(DEFECT_SEVERITIES).default('minor'),
  quantityAffected: z.coerce.number().int().min(1, 'Quantity affected must be at least 1'),
  description: z.string().trim().min(3, 'Description is required').max(1000),
  machineCode: z.string().trim().max(50).optional(),
  line: z.string().trim().max(50).optional(),
  shift: z.enum(['morning', 'afternoon', 'night', '']).optional(),
});

const updateDefectSchema = z.object({
  status: z.enum(DEFECT_STATUSES).optional(),
  severity: z.enum(DEFECT_SEVERITIES).optional(),
  rootCause: z.string().trim().max(500).optional(),
  correctiveAction: z.string().trim().max(500).optional(),
  responsiblePerson: z.string().trim().max(120).optional(),
  targetClosureDate: z.coerce.date().nullable().optional(),
});

module.exports = {
  createDefectSchema,
  updateDefectSchema,
};
