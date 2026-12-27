import { Module } from '@nestjs/common';
import { RoomAssignmentsService } from './room-assignments.service.js';
import { RoomsController } from './rooms.controller.js';
import { RoomsService } from './rooms.service.js';

@Module({
  controllers: [RoomsController],
  providers: [RoomAssignmentsService, RoomsService],
  exports: [RoomAssignmentsService],
})
export class RoomsModule {}
