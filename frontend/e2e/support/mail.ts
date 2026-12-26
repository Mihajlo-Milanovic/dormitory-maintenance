import { expect } from '@playwright/test';

const MAILPIT_URL = process.env['MAILPIT_URL'] ?? 'http://localhost:8025';

interface Mail {
  Subject: string;
  Text: string;
}

/** Waits for the newest email to an address and returns the link in it. */
export async function newestLink(address: string): Promise<string> {
  const { Text } = await newestMail(address);
  const link = /https?:\/\/\S+/.exec(Text)?.[0];
  if (!link) {
    throw new Error(`The newest email to ${address} has no link.`);
  }
  return link;
}

/** Waits for the newest email to an address and returns its subject. */
export async function newestSubject(address: string): Promise<string> {
  return (await newestMail(address)).Subject;
}

async function newestMail(address: string): Promise<Mail> {
  let id: string | undefined;
  await expect(async () => {
    const query = encodeURIComponent(`to:"${address}"`);
    const list = await get<{ messages: { ID: string }[] }>(`search?query=${query}&limit=1`);
    id = list.messages[0]?.ID;
    expect(id, `an email to ${address}`).toBeDefined();
  }).toPass({ timeout: 10_000 });
  return get<Mail>(`message/${id}`);
}

async function get<Body>(path: string): Promise<Body> {
  const response = await fetch(`${MAILPIT_URL}/api/v1/${path}`);
  if (!response.ok) {
    throw new Error(`Mailpit answered ${response.status}.`);
  }
  return (await response.json()) as Body;
}
