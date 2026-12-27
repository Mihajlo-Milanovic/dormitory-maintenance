import {
  CAPACITY_MAX,
  CAPACITY_MIN,
  FLOOR_MAX,
  FLOOR_MIN,
  ROOM_NUMBER_MAX_LENGTH,
} from './limits.js';
import { z } from './validation.js';

/** `204a` and `204A` are the same room. */
export const roomNumberSchema = z
  .string()
  .trim()
  .toUpperCase()
  .min(1, 'REQUIRED')
  .max(ROOM_NUMBER_MAX_LENGTH, 'TOO_LONG');

/** Points to a room in a request. */
export const roomIdSchema = z.guid().toLowerCase();

/** An empty number field has the value null. */
function wholeNumber(min: number, max: number) {
  return z
    .number({
      error: ({ input }) => (input === undefined || input === null ? 'REQUIRED' : 'INVALID_VALUE'),
    })
    .int()
    .min(min, 'OUT_OF_RANGE')
    .max(max, 'OUT_OF_RANGE');
}

export const createRoomSchema = z.object({
  number: roomNumberSchema,
  floor: wholeNumber(FLOOR_MIN, FLOOR_MAX),
  capacity: wholeNumber(CAPACITY_MIN, CAPACITY_MAX),
});
export type CreateRoom = z.infer<typeof createRoomSchema>;

/** Only the fields that are sent are changed. */
export const updateRoomSchema = createRoomSchema.extend({ active: z.boolean() }).partial();
export type UpdateRoom = z.infer<typeof updateRoomSchema>;

export interface Room {
  id: string;
  number: string;
  floor: number;
  /** The number of beds. */
  capacity: number;
  /** False means that nobody can move in. */
  active: boolean;
  /** The number of taken beds. */
  occupied: number;
}

export interface Occupant {
  accountId: string;
  firstName: string;
  lastName: string;
  from: string;
}

export interface FormerOccupant extends Occupant {
  to: string;
}

export interface RoomDetails extends Room {
  occupants: Occupant[];
  /** Ended assignments, the newest first. */
  history: FormerOccupant[];
}
