import { NestFactory } from '@nestjs/core';
import { getModelToken } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { AppModule } from '../app.module';
import { PlansService } from '../modules/plans/plans.service';
import { AuthService } from '../modules/auth/auth.service';
import { UsersService } from '../modules/users/users.service';
import { Agency, AgencyDocument } from '../modules/agencies/schemas/agency.schema';
import * as dns from 'node:dns';

dns.setServers(['8.8.8.8', '1.1.1.1']);

// One-time / idempotent seed: ensures a default Plan exists and creates a demo
// agency + admin so the freshly-scaffolded backend can be exercised end to
// end (Swagger UI, a manual walkthrough) without needing the frontend yet.
// Run with: npm run seed
async function seed() {
  const app = await NestFactory.createApplicationContext(AppModule);

  const plansService = app.get(PlansService);
  const authService = app.get(AuthService);
  const usersService = app.get(UsersService);

  await plansService.findDefault();
  console.log('Default plan ready.');

  const demoEmail = 'admin@demo-agency.test';
  const existing = await usersService.findByEmailWithPassword(demoEmail);
  let agencyId: string;

  if (existing) {
    console.log('Demo agency admin already exists, skipping creation.');
    agencyId = existing.agency!.toString();
  } else {
    const { user } = await authService.registerAgency({
      agencyName: 'Demo Gas Agency',
      adminName: 'Demo Admin',
      adminEmail: demoEmail,
      adminPassword: 'ChangeMe123!',
    });
    console.log(`Created demo agency + admin: ${demoEmail} / ChangeMe123! (agency: ${user.agency})`);
    agencyId = user.agency!.toString();
  }

  // Grant the demo agency plan-gated features (multi-warehouse, custom
  // branding) via an override, without loosening the actual Free plan
  // definition every new real agency starts on. Idempotent — always ensured,
  // not just on first creation.
  const agencyModel = app.get<Model<AgencyDocument>>(getModelToken(Agency.name));
  await agencyModel.findByIdAndUpdate(agencyId, {
    planOverrides: { features: { multiWarehouse: true, whiteLabel: true } },
  });
  console.log('Ensured demo agency multiWarehouse + whiteLabel overrides for testing.');

  const platformEmail = 'platform@purticylinder.internal';
  const existingPlatformAdmin = await usersService.findByEmailWithPassword(platformEmail);
  if (existingPlatformAdmin) {
    console.log('Platform admin already exists, skipping creation.');
  } else {
    await usersService.createPlatformAdmin({
      name: 'Platform Admin',
      email: platformEmail,
      password: 'ChangeMe123!',
    });
    console.log(`Created platform admin: ${platformEmail} / ChangeMe123!`);
  }

  await app.close();
}

seed()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  });
