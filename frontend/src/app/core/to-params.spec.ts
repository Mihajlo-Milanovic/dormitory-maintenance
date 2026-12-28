import { toParams } from './to-params';

test('only values that say something are in the address', () => {
  const query = {
    page: 1,
    pageSize: 50,
    search: '',
    role: undefined,
    emailNotSent: false,
    status: ['waiting', 'paused'],
    category: [],
  };

  expect(toParams(query, { page: 1, pageSize: 25 })).toEqual({
    pageSize: '50',
    emailNotSent: 'false',
    status: 'waiting,paused',
  });
});
