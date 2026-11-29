import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service.js';

@WebSocketGateway({
  namespace: '/ws',
  path: '/ws/socket.io',
  cors: {
    origin: '*',
  },
})
export class NotificationsGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server!: Server;

  constructor(
    private jwtService: JwtService,
    private prisma: PrismaService,
  ) {}

  async handleConnection(client: Socket) {
    try {
      const token =
        client.handshake.auth?.token ||
        client.handshake.headers?.authorization?.replace('Bearer ', '');

      if (!token) {
        client.emit('auth.rejected');
        client.disconnect();
        return;
      }

      let payload;
      try {
        payload = this.jwtService.verify(token);
      } catch {
        client.emit('auth.rejected');
        client.disconnect();
        return;
      }
      // A deactivated user must not be able to open a new socket with an
      // access token that was issued before deactivation.
      const user = await this.prisma.user.findUnique({
        where: { id: payload.sub },
        select: { active: true },
      });
      if (!user?.active) {
        client.emit('auth.rejected');
        client.disconnect();
        return;
      }

      client.data.user = payload;

      const userId = payload.sub;
      const role = payload.role;

      // Join user-specific room
      await client.join(`user:${userId}`);
      // Join role-specific room
      await client.join(`role:${role}`);

      // If janitor, join specialization category rooms
      if (role === 'janitor') {
        const specs = await this.prisma.janitorSpecialization.findMany({
          where: { janitorId: userId },
        });
        for (const spec of specs) {
          await client.join(`category:${spec.category}`);
        }
      }
    } catch {
      client.disconnect();
    }
  }

  handleDisconnect(_client: Socket) {
    // Cleanup if necessary
  }

  /** Ends live sockets when an account is deactivated by an administrator. */
  async disconnectUser(userId: string, reason = 'account_deactivated'): Promise<void> {
    if (!this.server) {
      return;
    }
    const room = `user:${userId}`;
    this.server.to(room).emit('auth.rejected', { reason });
    this.server.in(room).disconnectSockets(true);
  }

  sendToUser(userId: string, event: string, payload: any) {
    if (this.server) {
      this.server.to(`user:${userId}`).emit(event, payload);
    }
  }

  broadcastToCategory(category: string, event: string, payload: any) {
    if (this.server) {
      this.server.to(`category:${category}`).emit(event, payload);
    }
  }

  broadcastToRole(role: string, event: string, payload: any) {
    if (this.server) {
      this.server.to(`role:${role}`).emit(event, payload);
    }
  }
}
