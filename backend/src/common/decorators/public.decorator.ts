import { SetMetadata } from '@nestjs/common';

// Opt a route out of the global JwtAuthGuard. Every route requires auth unless
// explicitly marked @Public() — this closes the "forgot to add protect" bug
// class that exposed the old backend's analytics/order endpoints publicly.
export const IS_PUBLIC_KEY = 'isPublic';
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
