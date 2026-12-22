import { Injectable } from '@nestjs/common';
import { AddOnsService } from '../add-ons/add-ons.service';
import { PlansService } from '../plans/plans.service';

const byPrice = (a: { price: number }, b: { price: number }) => a.price - b.price;

/** What the website may tell anyone about plans and add-ons. Nothing about agencies. */
@Injectable()
export class PublicOffersService {
  constructor(
    private readonly plans: PlansService,
    private readonly addOns: AddOnsService,
  ) {}

  /** Only what the platform admin marked for the website: a plan can also be a private deal. */
  async list() {
    const [plans, addOns] = await Promise.all([this.plans.findAll(), this.addOns.findAll()]);
    return {
      plans: plans
        .filter((plan) => plan.isPublic)
        .sort(byPrice)
        .map(({ name, price, billingPeriod, maintenancePrice, limits, features }) => ({
          name,
          price,
          billingPeriod,
          maintenancePrice: maintenancePrice ?? 0,
          limits,
          features,
        })),
      addOns: addOns
        .filter((addOn) => addOn.isPublic)
        .sort((a, b) => byPrice(b, a))
        .map(({ name, description, price, billingPeriod }) => ({ name, description, price, billingPeriod })),
    };
  }
}
