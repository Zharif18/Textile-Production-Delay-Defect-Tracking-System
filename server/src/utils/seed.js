const bcrypt = require('bcrypt');
const mongoose = require('mongoose');
const env = require('../config/env');
const { connectDB } = require('../config/db');
const { User } = require('../models/User');
const { ProductionOrder } = require('../models/ProductionOrder');
const { ProductionStage } = require('../models/ProductionStage');
const { ProductionLog } = require('../models/ProductionLog');
const { Defect } = require('../models/Defect');
const { DelayEvent } = require('../models/DelayEvent');
const { ActivityLog } = require('../models/ActivityLog');
const { Machine } = require('../models/Machine');
const { recalculateOrderStatus } = require('../services/delayService');

const DAY_MS = 24 * 60 * 60 * 1000;
const daysFromNow = (days) => new Date(Date.now() + days * DAY_MS);

const SEED_ORDERS = [
  {
    orderCode: 'TX-2026-001',
    customerName: 'Nordic Loom Apparel',
    productName: 'Cotton Polo Shirt',
    material: 'Combed Cotton Jersey 220 GSM',
    quantity: 1000,
    unit: 'pieces',
    priority: 'high',
    plannedStartOffset: -8,
    dueOffset: 5,
    productionLine: 'Line A',
    profile: 'at_risk_blocked',
  },
  {
    orderCode: 'TX-2026-002',
    customerName: 'Verve Denim Co.',
    productName: 'Selvedge Denim Jacket',
    material: '12oz Organic Indigo Denim',
    quantity: 600,
    unit: 'pieces',
    priority: 'urgent',
    plannedStartOffset: -15,
    dueOffset: -2,
    productionLine: 'Line B',
    profile: 'delayed',
  },
  {
    orderCode: 'TX-2026-003',
    customerName: 'Sunline Athletics',
    productName: 'Dry-Fit Running Tee',
    material: 'Recycled Polyester Micro-Mesh',
    quantity: 2500,
    unit: 'pieces',
    priority: 'medium',
    plannedStartOffset: -14,
    dueOffset: -1,
    productionLine: 'Line C',
    profile: 'completed',
  },
  {
    orderCode: 'TX-2026-004',
    customerName: 'Harbor & Thread',
    productName: 'Linen Chino Trousers',
    material: '55% Linen / 45% Cotton Twill',
    quantity: 800,
    unit: 'pieces',
    priority: 'high',
    plannedStartOffset: -4,
    dueOffset: 8,
    productionLine: 'Line A',
    profile: 'in_progress',
  },
  {
    orderCode: 'TX-2026-005',
    customerName: 'KnitCraft Retail',
    productName: 'Crewneck Fleece Sweatshirt',
    material: '320 GSM Brushed Fleece',
    quantity: 1500,
    unit: 'pieces',
    priority: 'medium',
    plannedStartOffset: -6,
    dueOffset: 4,
    productionLine: 'Line B',
    profile: 'in_progress',
  },
  {
    orderCode: 'TX-2026-006',
    customerName: 'Atlas Workwear',
    productName: 'Heavy Canvas Utility Pant',
    material: '10oz Duck Canvas',
    quantity: 1200,
    unit: 'pieces',
    priority: 'urgent',
    plannedStartOffset: -12,
    dueOffset: -3,
    productionLine: 'Line D',
    profile: 'delayed',
  },
  {
    orderCode: 'TX-2026-007',
    customerName: 'Solstice Resort',
    productName: 'Poplin Button-Down Shirt',
    material: '100% Supima Cotton Poplin',
    quantity: 900,
    unit: 'pieces',
    priority: 'low',
    plannedStartOffset: 2,
    dueOffset: 16,
    productionLine: 'Line C',
    profile: 'planned',
  },
  {
    orderCode: 'TX-2026-008',
    customerName: 'Metro Kids Wear',
    productName: 'Printed Jersey Onesie',
    material: 'Organic Interlock Knit',
    quantity: 2000,
    unit: 'pieces',
    priority: 'medium',
    plannedStartOffset: -20,
    dueOffset: -5,
    productionLine: 'Line A',
    profile: 'completed',
  },
  {
    orderCode: 'TX-2026-009',
    customerName: 'Crestline Uniforms',
    productName: 'Hospital Scrub Set',
    material: '65/35 Poly-Cotton Ripstop',
    quantity: 1800,
    unit: 'sets',
    priority: 'high',
    plannedStartOffset: -5,
    dueOffset: 6,
    productionLine: 'Line D',
    profile: 'in_progress',
  },
  {
    orderCode: 'TX-2026-010',
    customerName: 'Aurora Home Textiles',
    productName: 'Percale Duvet Cover',
    material: '300TC Combed Cotton Percale',
    quantity: 500,
    unit: 'sets',
    priority: 'medium',
    plannedStartOffset: 1,
    dueOffset: 14,
    productionLine: 'Line B',
    profile: 'planned',
  },
  {
    orderCode: 'TX-2026-011',
    customerName: 'Peak Outdoor Gear',
    productName: 'Softshell Windbreaker',
    material: '3-Layer Bonded Softshell',
    quantity: 700,
    unit: 'pieces',
    priority: 'high',
    plannedStartOffset: -9,
    dueOffset: 2,
    productionLine: 'Line C',
    profile: 'at_risk_blocked',
  },
  {
    orderCode: 'TX-2026-012',
    customerName: 'Boreal Knitwear',
    productName: 'Ribbed Merino Cardigan',
    material: '100% Extrafine Merino Wool',
    quantity: 450,
    unit: 'pieces',
    priority: 'low',
    plannedStartOffset: -18,
    dueOffset: -4,
    productionLine: 'Line A',
    profile: 'completed',
  },
];

const STAGE_NAMES = [
  'Fabric Preparation',
  'Cutting',
  'Stitching',
  'Finishing',
  'Quality Inspection',
  'Packing',
];

async function seed() {
  await connectDB();
  console.log('Connected to MongoDB for seeding...');

  await Promise.all([
    User.deleteMany({}),
    ProductionOrder.deleteMany({}),
    ProductionStage.deleteMany({}),
    ProductionLog.deleteMany({}),
    Defect.deleteMany({}),
    DelayEvent.deleteMany({}),
    ActivityLog.deleteMany({}),
    Machine.deleteMany({}),
  ]);

  const hash = (pw) => bcrypt.hash(pw, 10);

  const users = await User.insertMany([
    {
      name: 'Amina Patel (Admin)',
      email: 'admin@textiletrack.demo',
      passwordHash: await hash('Admin@123'),
      role: 'admin',
      department: 'Operations',
    },
    {
      name: 'Rajesh Nair (Manager)',
      email: 'manager@textiletrack.demo',
      passwordHash: await hash('Manager@123'),
      role: 'manager',
      department: 'Production Planning',
    },
    {
      name: 'Priya Sharma (Supervisor)',
      email: 'supervisor@textiletrack.demo',
      passwordHash: await hash('Supervisor@123'),
      role: 'supervisor',
      department: 'Stitching & QC',
    },
    {
      name: 'Karthik Rao (Operator)',
      email: 'operator@textiletrack.demo',
      passwordHash: await hash('Operator@123'),
      role: 'operator',
      department: 'Stitching Line A',
    },
  ]);

  const [, manager, supervisor, operator] = users;

  await Machine.insertMany([
    { machineCode: 'MC-CUT-01', name: 'Auto Spreader & Cutter 1', line: 'Line A', status: 'operational' },
    { machineCode: 'MC-STH-04', name: 'Juki 4-Thread Overlock #4', line: 'Line A', status: 'maintenance' },
    { machineCode: 'MC-STH-09', name: 'Brother Lockstitch #9', line: 'Line B', status: 'operational' },
    { machineCode: 'MC-FIN-02', name: 'Steam Press Tunnel #2', line: 'Line C', status: 'operational' },
  ]);

  for (const item of SEED_ORDERS) {
    const plannedStartDate = daysFromNow(item.plannedStartOffset);
    const dueDate = daysFromNow(item.dueOffset);

    const order = await ProductionOrder.create({
      orderCode: item.orderCode,
      customerName: item.customerName,
      productName: item.productName,
      material: item.material,
      quantity: item.quantity,
      unit: item.unit,
      priority: item.priority,
      plannedStartDate,
      dueDate,
      productionLine: item.productionLine,
      status: item.profile === 'completed' ? 'completed' : 'planned',
      actualCompletionDate: item.profile === 'completed' ? daysFromNow(item.dueOffset - 1) : null,
      createdBy: manager._id,
    });

    const span = dueDate.getTime() - plannedStartDate.getTime();
    const slice = span / STAGE_NAMES.length;

    const createdStages = [];
    for (let i = 0; i < STAGE_NAMES.length; i += 1) {
      const stageStart = new Date(plannedStartDate.getTime() + i * slice);
      const stageEnd = new Date(plannedStartDate.getTime() + (i + 1) * slice);

      let status = 'not_started';
      let goodQty = 0;
      let defectQty = 0;
      let reworkQty = 0;
      let downtimeMinutes = 0;
      let blockedReason = '';

      if (item.profile === 'completed') {
        status = 'completed';
        goodQty = item.quantity;
        defectQty = Math.round(item.quantity * 0.02);
        reworkQty = Math.round(item.quantity * 0.01);
      } else if (item.profile === 'in_progress') {
        if (i < 2) {
          status = 'completed';
          goodQty = item.quantity;
        } else if (i === 2) {
          status = 'in_progress';
          goodQty = Math.round(item.quantity * 0.55);
          defectQty = Math.round(item.quantity * 0.03);
          reworkQty = Math.round(item.quantity * 0.02);
          downtimeMinutes = 30;
        }
      } else if (item.profile === 'at_risk_blocked') {
        if (i < 2) {
          status = 'completed';
          goodQty = item.quantity;
        } else if (i === 2) {
          status = 'blocked';
          goodQty = Math.round(item.quantity * 0.35);
          defectQty = Math.round(item.quantity * 0.05);
          downtimeMinutes = 120;
          blockedReason = 'Machine breakdown on overlock unit';
        }
      } else if (item.profile === 'delayed') {
        if (i < 3) {
          status = 'completed';
          goodQty = item.quantity;
        } else if (i === 3) {
          status = 'in_progress';
          goodQty = Math.round(item.quantity * 0.4);
          defectQty = Math.round(item.quantity * 0.04);
          downtimeMinutes = 90;
        }
      }

      const stage = await ProductionStage.create({
        orderId: order._id,
        stageName: STAGE_NAMES[i],
        sequence: i + 1,
        plannedStart: stageStart,
        plannedEnd: stageEnd,
        actualStart: status !== 'not_started' ? stageStart : null,
        actualEnd: status === 'completed' ? stageEnd : null,
        status,
        targetQty: item.quantity,
        inputQty: goodQty + defectQty,
        goodQty,
        defectQty,
        reworkQty,
        downtimeMinutes,
        blockedReason,
        line: item.productionLine,
        lastUpdatedAt: status !== 'not_started' ? new Date() : null,
      });

      createdStages.push(stage);

      if (goodQty > 0) {
        await ProductionLog.create({
          orderId: order._id,
          stageId: stage._id,
          userId: operator._id,
          date: daysFromNow(Math.min(-1, item.plannedStartOffset + i)),
          shift: i % 2 === 0 ? 'morning' : 'afternoon',
          inputQty: goodQty + defectQty,
          goodQty,
          defectQty,
          reworkQty,
          downtimeMinutes,
          remarks: `Shift output logged for ${stage.stageName}`,
        });
      }
    }

    // Add realistic defects and delay events
    const stitchingStage = createdStages[2];
    const finishingStage = createdStages[3];

    if (item.profile === 'at_risk_blocked' || item.profile === 'delayed') {
      await Defect.create({
        orderId: order._id,
        stageId: stitchingStage._id,
        detectedBy: supervisor._id,
        category: 'Stitching',
        defectType: item.profile === 'delayed' ? 'Open seam' : 'Skipped stitch',
        severity: item.profile === 'at_risk_blocked' ? 'critical' : 'major',
        quantityAffected: Math.max(8, Math.round(item.quantity * 0.025)),
        description: 'Recurring seam tension issue observed during mid-shift inspection.',
        status: 'open',
        machineCode: 'MC-STH-04',
        line: item.productionLine,
        shift: 'morning',
      });

      await DelayEvent.create({
        orderId: order._id,
        stageId: stitchingStage._id,
        reportedBy: supervisor._id,
        reason: item.profile === 'at_risk_blocked' ? 'machine_breakdown' : 'material_shortage',
        startAt: daysFromNow(-2),
        lostMinutes: item.profile === 'at_risk_blocked' ? 120 : 90,
        notes:
          item.profile === 'at_risk_blocked'
            ? 'Overlock looper replacement required; maintenance team notified.'
            : 'Delayed trim accessories batch from dye house.',
      });
    } else if (item.profile === 'in_progress') {
      await Defect.create({
        orderId: order._id,
        stageId: finishingStage._id,
        detectedBy: supervisor._id,
        category: 'Finishing',
        defectType: 'Press mark',
        severity: 'minor',
        quantityAffected: 6,
        description: 'Minor steam press shine on collar placket.',
        status: 'rework',
        rootCause: 'Steam temperature set 10C above fabric spec.',
        correctiveAction: 'Lowered press temperature and re-steamed batch.',
        responsiblePerson: 'Priya Sharma',
        line: item.productionLine,
        shift: 'afternoon',
      });
    }

    await ActivityLog.create({
      actorId: manager._id,
      action: 'order_created',
      entityType: 'order',
      entityId: order._id,
      orderId: order._id,
      message: `Created order ${order.orderCode} for ${order.customerName}`,
    });

    await recalculateOrderStatus(order._id);
  }

  console.log('Seed completed: 4 users, 4 machines, 12 production orders with stages, logs, defects, and delays.');
  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
