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
};
