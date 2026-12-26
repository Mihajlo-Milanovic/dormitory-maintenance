import type { Role } from '@dormitory/shared';
import { SetMetadata } from '@nestjs/common';

export type AccessRule = 'public' | 'logged-in' | readonly [Role, ...Role[]];

export const ACCESS_RULE = 'access-rule';

/** Says who can use an endpoint. An endpoint without this is refused for everyone. */
export const Access = (rule: AccessRule) => SetMetadata(ACCESS_RULE, rule);
