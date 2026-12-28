import { TestBed } from '@angular/core/testing';
import { testMessage } from '../../testing/notifications';
import { LiveService, LOAD_SOCKET_IO, type LiveEvent } from './live.service';

type Handler = (value?: unknown) => void;

const handlers = new Map<string, Handler>();
const socket = {
  on: vi.fn((name: string, handler: Handler) => handlers.set(name, handler)),
  connect: vi.fn(),
  disconnect: vi.fn(),
};
const io = vi.fn(() => socket);
const loadSocketIo = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  loadSocketIo.mockResolvedValue({ io });
  TestBed.configureTestingModule({
    providers: [{ provide: LOAD_SOCKET_IO, useValue: loadSocketIo }],
  });
});

async function open() {
  const events: LiveEvent[] = [];
  const subscription = TestBed.inject(LiveService)
    .open()
    .subscribe((event) => events.push(event));
  await vi.waitFor(() => {
    expect(io).toHaveBeenCalled();
  });
  const receive = (name: string, value?: unknown) => handlers.get(name)?.(value);
  return { events, subscription, receive };
}

test('the package is loaded only when it is needed', async () => {
  const service = TestBed.inject(LiveService).open();
  expect(loadSocketIo).not.toHaveBeenCalled();

  service.subscribe().unsubscribe();
  expect(loadSocketIo).toHaveBeenCalledOnce();
  await Promise.resolve();
  expect(io).not.toHaveBeenCalled(); // nobody waits for it any more
});

test('uses only WebSocket, and says when it has connected again', async () => {
  const { events, receive } = await open();
  expect(io).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ path: '/api/live', transports: ['websocket'] }),
  );

  receive('connect');
  receive('disconnect', 'transport close');
  receive('connect');
  receive('notification', testMessage);
  expect(events).toEqual([
    { type: 'connected', again: false },
    { type: 'connected', again: true },
    { type: 'message', message: testMessage },
  ]);
  expect(socket.connect).not.toHaveBeenCalled(); // Socket.IO does it
});

test('connects again also when the server has closed the connection', async () => {
  const { events, receive } = await open();
  receive('disconnect', 'io server disconnect');

  expect(events).toEqual([{ type: 'closed' }]);
  expect(socket.connect).toHaveBeenCalledOnce();
});

test('disconnects when the subscription ends', async () => {
  const { subscription } = await open();
  expect(socket.disconnect).not.toHaveBeenCalled();

  subscription.unsubscribe();
  expect(socket.disconnect).toHaveBeenCalledOnce();
});
