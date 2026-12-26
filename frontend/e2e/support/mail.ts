import { expect } from '@playwright/test';

const MAILPIT_URL = process.env['MAILPIT_URL'] ?? 'http://localhost:8025';

/** Waits for the newest email to an address and returns the link in it. */
export async function newestLink(address: string): Promise<string> {
  let link: string | undefined;
  await expect(async () => {
    const query = encodeURIComponent(`to:"${address}"`);
    const list = await get<{ messages: { ID: string }[] }>(`search?query=${query}&limit=1`);
    const id = list.messages[0]?.ID;
    expect(id, `an email to ${address}`).toBeDefined();

    const { Text } = await get<{ Text: string }>(`message/${id}`);
    link = /https?:\/\/\S+/.exec(Text)?.[0];
    expect(link, 'a link in the email').toBeDefined();
  }).toPass({ timeout: 10_000 });
  return link!;
}

async function get<Body>(path: string): Promise<Body> {
  const response = await fetch(`${MAILPIT_URL}/api/v1/${path}`);
  if (!response.ok) {
    throw new Error(`Mailpit answered ${response.status}.`);
  }
  return (await response.json()) as Body;
}
