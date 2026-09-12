import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { PlansService } from '../modules/plans/plans.service';
import { AuthService } from '../modules/auth/auth.service';
import { UsersService } from '../modules/users/users.service';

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
  if (existing) {
    console.log('Demo agency admin already exists, skipping.');
  } else {
    const { user } = await authService.registerAgency({
      agencyName: 'Demo Gas Agency',
      adminName: 'Demo Admin',
      adminEmail: demoEmail,
      adminPassword: 'ChangeMe123!',
    });
    console.log(`Created demo agency + admin: ${demoEmail} / ChangeMe123! (agency: ${user.agency})`);
  }

  await app.close();
}

seed()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  });
