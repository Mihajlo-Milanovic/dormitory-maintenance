export function getHttpErrorMessage(error: unknown, fallback: string): string {
  if (typeof error === 'string' && error) return error;
  if (error && typeof error === 'object') {
    const e = error as { message?: string; error?: { message?: string | string[] } };
    const apiMessage = e.error?.message;
    if (Array.isArray(apiMessage)) return apiMessage.join(', ');
    if (typeof apiMessage === 'string' && apiMessage) return apiMessage;
    if (typeof e.message === 'string' && e.message) return e.message;
  }
  return fallback;
}
