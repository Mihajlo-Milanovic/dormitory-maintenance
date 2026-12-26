import type { User } from '../generated/prisma/client.js';
import type { OutgoingMail } from '../mail/mail.service.js';
import type { CreatedLink } from './email-token.service.js';

/** Goes to the address that is on the account when the link is created. */
export function activationMail(user: User, link: CreatedLink): OutgoingMail {
  return {
    user,
    to: user.email,
    content: ({ activation }) => activation({ firstName: user.firstName, url: link.url }),
    linkId: link.id,
  };
}
