import { WebSocketServer, WebSocket } from 'ws';
import type { Server as HttpServer } from 'http';
import type { Warning, SimulationMetrics } from '../../shared/types';

interface ClientConnection {
  ws: WebSocket;
  taskId?: string;
}

class WebSocketService {
  private wss: WebSocketServer | null = null;
  private clients: Map<string, ClientConnection> = new Map();

  init(server: HttpServer) {
    this.wss = new WebSocketServer({ server, path: '/ws' });

    this.wss.on('connection', (ws) => {
      const clientId = Math.random().toString(36).substring(7);
      this.clients.set(clientId, { ws });

      ws.on('message', (data) => {
        try {
          const message = JSON.parse(data.toString());
          if (message.type === 'subscribe' && message.taskId) {
            const client = this.clients.get(clientId);
            if (client) {
              client.taskId = message.taskId;
            }
          }
        } catch (e) {
          console.error('WebSocket message parse error:', e);
        }
      });

      ws.on('close', () => {
        this.clients.delete(clientId);
      });

      ws.send(JSON.stringify({ type: 'connected', clientId }));
    });

    console.log('WebSocket server initialized on /ws');
  }

  pushWarning(taskId: string, warning: Warning) {
    this.clients.forEach((client) => {
      if (client.taskId === taskId && client.ws.readyState === WebSocket.OPEN) {
        client.ws.send(JSON.stringify({
          type: 'warning',
          data: warning,
        }));
      }
    });
  }

  pushMetrics(taskId: string, metrics: SimulationMetrics) {
    this.clients.forEach((client) => {
      if (client.taskId === taskId && client.ws.readyState === WebSocket.OPEN) {
        client.ws.send(JSON.stringify({
          type: 'metrics',
          data: metrics,
        }));
      }
    });
  }

  pushNotification(taskId: string, message: string, level: 'info' | 'warning' | 'critical' = 'info') {
    this.clients.forEach((client) => {
      if (client.taskId === taskId && client.ws.readyState === WebSocket.OPEN) {
        client.ws.send(JSON.stringify({
          type: 'notification',
          data: { message, level, timestamp: new Date().toISOString() },
        }));
      }
    });
  }

  broadcast(message: any) {
    this.clients.forEach((client) => {
      if (client.ws.readyState === WebSocket.OPEN) {
        client.ws.send(JSON.stringify(message));
      }
    });
  }
}

export const wsService = new WebSocketService();
