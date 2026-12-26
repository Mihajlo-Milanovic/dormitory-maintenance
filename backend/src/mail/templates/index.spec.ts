import { LOCALES } from '@dormitory/shared';
import { expect, test } from 'vitest';
import { render, TEMPLATES } from './index.js';

const url = 'https://dorm.example/activate#token=abc';

test.each(LOCALES)('the activation email in %s has the name and the link', (locale) => {
  const mail = render(TEMPLATES[locale].activation({ firstName: 'Ana', url }), locale);

  expect(mail.subject).not.toBe('');
  expect(mail.text).toContain('Ana');
  expect(mail.text.split('\n')).toContain(url); // alone in its line, so programs recognize it
  expect(mail.html).toContain('Ana');
  expect(mail.html).toContain(`<a href="${url}">`);
});

test('a name cannot add HTML to the email', () => {
  const firstName = '<a href="https://evil.example">\'&';
  const mail = render(TEMPLATES.en.activation({ firstName, url }), 'en');

  expect(mail.html).not.toContain('<a href="https://evil.example">');
  expect(mail.html).toContain('&lt;a href=&quot;https://evil.example&quot;&gt;&#39;&amp;');
  expect(mail.text).toContain(firstName);
});

test.each(LOCALES)('all other emails in %s have their content', (locale) => {
  const templates = TEMPLATES[locale];
  const reset = render(templates.passwordReset({ firstName: 'Ana', url }), locale);
  const confirm = render(templates.confirmEmail({ url }), locale);
  const changed = render(templates.emailChanged({ firstName: 'Ana' }), locale);

  expect(reset.text).toContain('Ana');
  expect(reset.text).toContain(url);
  expect(confirm.text).toContain(url);
  expect(changed.text).toContain('Ana');
  // The notice has nothing to click on.
  expect(changed.text).not.toContain('http');
  expect(changed.html).not.toContain('<a ');
});
