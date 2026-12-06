import 'dotenv/config';
import { PrismaClient, UserRole } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const adminEmail = process.env.SEED_ADMIN_EMAIL || 'admin@medislot.local';
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'Admin@12345';
  const passwordHash = await bcrypt.hash(adminPassword, 10);

  await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      email: adminEmail,
      passwordHash,
      fullName: 'Hospital Administrator',
      phone: '+92-300-0000000',
      role: UserRole.ADMIN,
    },
  });

  const departments = [
    {
      name: 'General Medicine',
      slug: 'general-medicine',
      description: 'Primary care, fever, infections, and routine adult health checkups.',
    },
    {
      name: 'Cardiology',
      slug: 'cardiology',
      description: 'Heart care, hypertension, chest pain evaluation, and preventive cardiac screening.',
    },
    {
      name: 'Dermatology',
      slug: 'dermatology',
      description: 'Skin allergies, acne, eczema, and clinical dermatology consultations.',
    },
    {
      name: 'Pediatrics',
      slug: 'pediatrics',
      description: 'Child health, growth monitoring, and pediatric outpatient care.',
    },
  ];

  for (const dept of departments) {
    await prisma.department.upsert({
      where: { slug: dept.slug },
      update: {},
      create: dept,
    });
  }

  const packages = [
    {
      name: 'Basic Preventive Checkup',
      slug: 'basic-preventive-checkup',
      description: 'Comprehensive in-person general physician evaluation and vitals screening.',
      price: 2500,
      includedItems: ['General Physician Consultation', 'BP & Blood Sugar Check', 'BMI & Vitals Review'],
    },
    {
      name: 'Heart Care Screening',
      slug: 'heart-care-screening',
      description: 'Targeted cardiac risk checkup with specialist consultation.',
      price: 5000,
      includedItems: ['Cardiologist Consultation', 'BP & Pulse Assessment', 'Lifestyle Risk Plan'],
    },
  ];

  for (const pkg of packages) {
    await prisma.healthPackage.upsert({
      where: { slug: pkg.slug },
      update: {},
      create: pkg,
    });
  }

  const existingAnnouncement = await prisma.announcement.findFirst();
  if (!existingAnnouncement) {
    await prisma.announcement.create({
      data: {
        title: '24/7 Emergency & OPD Open',
        message: 'OPD consultations run Monday to Saturday. Book online or pay at the hospital counter.',
        severity: 'INFO',
        isActive: true,
      },
    });
  }

  console.log('MediSlot database seeded successfully.');
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
