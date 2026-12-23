import { HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { createHmac } from 'node:crypto';
import { ManagerPermissionKey } from '../../common/enums/manager-permission.enum';
import { Role } from '../../common/enums/role.enum';
import { AppException, ConflictAppException, ForbiddenAppException } from '../../common/exceptions/app.exception';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { AgenciesService } from '../agencies/agencies.service';
import { UsersService } from './users.service';

type Point = { lat: number; lng: number };
const VALID_FOR = '3d';

/**
 * A link that lets one customer send their delivery location without signing
 * in. It can do nothing else, and works once: it carries a fingerprint of the
 * location saved when it was made, so any change of location ends it. Nothing
 * is stored for it.
 */
@Injectable()
export class LocationLinksService {
  private readonly secret: string;

  constructor(
    private readonly users: UsersService,
    private readonly agencies: AgenciesService,
    private readonly jwt: JwtService,
    config: ConfigService,
  ) {
    // Its own key, so this can never pass for a sign-in token, nor the other way round.
    this.secret = this.hmac(config.getOrThrow<string>('jwt.accessSecret'), 'location-link');
  }

  async create(agencyId: string, customerId: string, actor: AuthenticatedUser): Promise<{ token: string }> {
    await this.users.assertManagerAllowed(actor, ManagerPermissionKey.UPDATE_CUSTOMER_LOCATION);
    if (await this.users.managerActionRequiresApproval(actor, ManagerPermissionKey.UPDATE_CUSTOMER_LOCATION)) {
      throw new ForbiddenAppException(
        'MANAGER_PERMISSION_DENIED',
        'Your changes to a location need approval, so you cannot send this link.',
      );
    }
    const customer = await this.users.findByIdScopedOrThrow(customerId, agencyId);
    if (customer.role !== Role.CONSUMER || customer.deletedAt) {
      throw new ConflictAppException('NOT_A_CUSTOMER', 'This user is not a customer.');
    }
    const token = await this.jwt.signAsync(
      { sub: customerId, was: this.fingerprint(customer.location) },
      { secret: this.secret, expiresIn: VALID_FOR },
    );
    return { token };
  }

  /** What the page shows before the customer agrees: only who is asking. */
  async open(token: string): Promise<{ agencyName: string }> {
    const { agencyName } = await this.read(token);
    return { agencyName };
  }

  async save(token: string, { lat, lng }: Point): Promise<{ saved: true }> {
    const { customerId } = await this.read(token);
    await this.users.setOwnDestination(customerId, { lat, lng });
    return { saved: true };
  }

  private async read(token: string) {
    const claims = await this.jwt
      .verifyAsync<{ sub: string; was: string }>(token, { secret: this.secret })
      .catch(() => null);
    const customer = claims && (await this.users.findByIdOrThrow(claims.sub).catch(() => null));
    if (
      !customer?.agency ||
      customer.deletedAt ||
      claims?.was !== this.fingerprint(customer.location) ||
      (await this.agencies.isSuspended(customer.agency))
    ) {
      throw new AppException(
        'LOCATION_LINK_INVALID',
        'This link is old or was already used. Ask your gas agency for a new one.',
        HttpStatus.GONE,
      );
    }
    const agency = await this.agencies.findByIdOrThrow(customer.agency);
    return { customerId: customer._id, agencyName: agency.name };
  }

  private fingerprint(location: Point | null | undefined): string {
    return this.hmac(this.secret, location ? `${location.lat},${location.lng}` : 'none').slice(0, 16);
  }

  private hmac(key: string, text: string): string {
    return createHmac('sha256', key).update(text).digest('hex');
  }
}
