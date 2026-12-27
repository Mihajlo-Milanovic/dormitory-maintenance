import type { MailTemplates } from './index.js';

export const sr: MailTemplates = {
  activation: ({ firstName, url }) => ({
    subject: 'Aktivirajte nalog za studentski dom',
    greeting: `Zdravo ${firstName},`,
    paragraphs: [
      'Napravljen vam je nalog u aplikaciji studentskog doma. Izaberite lozinku da biste počeli da je koristite.',
      'Link može da se iskoristi jednom i važi 72 sata. Ako istekne, pokušajte da se prijavite i biće vam ponuđen novi.',
    ],
    button: { label: 'Aktiviraj nalog', url },
    ending: 'Ako niste očekivali ovu poruku, možete da je zanemarite.',
  }),
  passwordReset: ({ firstName, url }) => ({
    subject: 'Izaberite novu lozinku',
    greeting: `Zdravo ${firstName},`,
    paragraphs: [
      'Neko je zatražio novu lozinku za vaš nalog u aplikaciji studentskog doma.',
      'Link može da se iskoristi jednom i važi 1 sat. Posle promene bićete odjavljeni na svim uređajima.',
    ],
    button: { label: 'Izaberi novu lozinku', url },
    ending: 'Ako to niste bili vi, zanemarite ovu poruku. Vaša lozinka ostaje ista.',
  }),
  confirmEmail: ({ url }) => ({
    subject: 'Potvrdite novu email adresu',
    greeting: 'Zdravo,',
    paragraphs: [
      'Neko je zatražio da koristi ovu email adresu za svoj nalog u aplikaciji studentskog doma.',
      'Ako ste to bili vi, otvorite link i unesite trenutnu lozinku. Link može da se iskoristi jednom i važi 1 sat.',
    ],
    button: { label: 'Potvrdi email adresu', url },
    ending: 'Ako to niste bili vi, zanemarite ovu poruku. Ništa se neće promeniti.',
  }),
  emailChanged: ({ firstName }) => ({
    subject: 'Vaša email adresa je promenjena',
    greeting: `Zdravo ${firstName},`,
    paragraphs: [
      'Email adresa vašeg naloga u aplikaciji studentskog doma je promenjena, pa se više ne prijavljujete ovom adresom.',
    ],
    ending: 'Ako to niste bili vi, odmah obavestite osoblje doma.',
  }),
};
