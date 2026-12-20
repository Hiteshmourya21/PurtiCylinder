import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { LegalConsentDto } from './dto/legal-consent.dto';
import { UpdateSelfDto } from './dto/update-self.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UsersService } from './users.service';

function build(legalConsent: unknown) {
  const repo = {
    findById: jest.fn(async () => ({ _id: 'u1', legalConsent })),
    update: jest.fn(async (id: string, patch: object) => ({ _id: id, ...patch })),
  };
  const service = new UsersService(repo as any, {} as any, {} as any, {} as any, {} as any);
  return { repo, service };
}

describe('UsersService.recordLegalConsent', () => {
  it('records the version, language and time', async () => {
    const { repo, service } = build(null);
    await service.recordLegalConsent('u1', { version: '2026-12-20', locale: 'hi' });
    expect(repo.update).toHaveBeenCalledWith('u1', {
      legalConsent: { version: '2026-12-20', locale: 'hi', acceptedAt: expect.any(Date) },
    });
  });

  it('keeps the first date when the same version is sent again', async () => {
    const { repo, service } = build({ version: '2026-12-20', locale: 'en', acceptedAt: new Date(0) });
    await service.recordLegalConsent('u1', { version: '2026-12-20', locale: 'hi' });
    expect(repo.update).not.toHaveBeenCalled();
  });

  it('replaces an older version', async () => {
    const { repo, service } = build({ version: '2026-12-20', locale: 'en', acceptedAt: new Date(0) });
    await service.recordLegalConsent('u1', { version: '2027-03-01', locale: 'en' });
    expect(repo.update).toHaveBeenCalledTimes(1);
  });

  it('refuses a version that is not a date', async () => {
    const errors = await validate(plainToInstance(LegalConsentDto, { version: 'latest', locale: 'en' }));
    expect(errors.map((error) => error.property)).toEqual(['version']);
  });

  // Otherwise an admin could agree for a customer through the normal edit form.
  it.each([UpdateSelfDto, UpdateUserDto])('cannot be set through %p', async (Dto) => {
    const errors = await validate(plainToInstance(Dto as any, { legalConsent: {} }) as object, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(errors.map((error) => error.property)).toContain('legalConsent');
  });
});
