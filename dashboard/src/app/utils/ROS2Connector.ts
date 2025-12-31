// ═══════════════════════════════════════════════════════════════
// FARADAY ROS2 CONNECTOR
// ═══════════════════════════════════════════════════════════════
// WebSocket connector pour rosbridge_server
// Permet la connexion au robot Unitree R1 en temps réel
// ═══════════════════════════════════════════════════════════════

export interface ROS2Message {
  op: string;
  topic?: string;
  type?: string;
  msg?: any;
}

export class ROS2Connector {
  private ws: WebSocket | null = null;
  public connected: boolean = false;
  private subscribers: Map<string, (msg: any) => void> = new Map();
  private reconnectTimer: NodeJS.Timeout | null = null;

  connect(ip: string, port: number): void {
    const url = `ws://${ip}:${port}`;
    console.log(`[ROS2] Connecting to ${url}...`);

    this.ws = new WebSocket(url);

    this.ws.onopen = () => {
      console.log('[ROS2] ✅ Connected to robot');
      this.connected = true;
    };

    this.ws.onmessage = (event) => {
      try {
        const data: ROS2Message = JSON.parse(event.data);
        
        // Si c'est un message de topic
        if (data.op === 'publish' && data.topic) {
          const callback = this.subscribers.get(data.topic);
          if (callback) {
            callback(data.msg);
          }
        }
      } catch (error) {
        console.error('[ROS2] Error parsing message:', error);
      }
    };

    this.ws.onerror = (error) => {
      console.error('[ROS2] ❌ Connection error:', error);
    };

    this.ws.onclose = () => {
      console.log('[ROS2] 🔌 Disconnected');
      this.connected = false;
      
      // Auto-reconnect après 3 secondes
      if (this.reconnectTimer) {
        clearTimeout(this.reconnectTimer);
      }
      this.reconnectTimer = setTimeout(() => {
        console.log('[ROS2] Reconnecting...');
        this.connect(ip, port);
      }, 3000);
    };
  }

  // Subscribe à un topic ROS2
  subscribe(topic: string, messageType: string, callback: (msg: any) => void): void {
    // Envoie la commande subscribe à rosbridge
    this.send({
      op: 'subscribe',
      topic: topic,
      type: messageType
    });

    // Stocke le callback
    this.subscribers.set(topic, callback);
    console.log(`[ROS2] 📡 Subscribed to ${topic}`);
  }

  // Envoie un message au robot
  send(message: ROS2Message): void {
    if (this.connected && this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(message));
    }
  }

  disconnect(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.subscribers.clear();
    this.connected = false;
  }
}
