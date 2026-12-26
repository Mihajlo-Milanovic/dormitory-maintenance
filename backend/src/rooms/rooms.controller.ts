import {
  createRoomSchema,
  updateRoomSchema,
  type CreateRoom,
  type Room,
  type RoomDetails,
  type UpdateRoom,
} from '@dormitory/shared';
import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { Access } from '../auth/access.decorator.js';
import { IdPipe } from '../common/id.pipe.js';
import { RoomsService } from './rooms.service.js';

@Controller('rooms')
@Access(['dorm_manager'])
export class RoomsController {
  constructor(private readonly rooms: RoomsService) {}

  @Get()
  list(): Promise<Room[]> {
    return this.rooms.list();
  }

  @Get(':id')
  get(@Param('id', IdPipe) id: string): Promise<RoomDetails> {
    return this.rooms.get(id);
  }

  @Post()
  create(@Body({ schema: createRoomSchema }) data: CreateRoom): Promise<Room> {
    return this.rooms.create(data);
  }

  @Patch(':id')
  update(
    @Param('id', IdPipe) id: string,
    @Body({ schema: updateRoomSchema }) data: UpdateRoom,
  ): Promise<Room> {
    return this.rooms.update(id, data);
  }
}
