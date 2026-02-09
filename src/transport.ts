import { Transport } from "@modelcontextprotocol/sdk/shared/transport.js";
import { JSONRPCMessage } from "@modelcontextprotocol/sdk/types.js";

/**
 * SocketTransport - Transport implementation for Bun sockets.
 * Handles framing (newline-delimited JSON) for JSON-RPC messages.
 *
 * Usage:
 *   const transport = new SocketTransport(socket);
 *   // In Bun socket handler:
 *   socket.data = { transport };
 *   // On data:
 *   transport.handleData(data);
 *   // On close:
 *   transport.handleClose();
 */
export class SocketTransport implements Transport {
  onmessage?: (message: JSONRPCMessage) => void;
  onclose?: () => void;
  onerror?: (error: Error) => void;

  private buffer = "";
  private socket: any;

  constructor(socket: any) {
    this.socket = socket;
  }

  async start(): Promise<void> {
    // Socket is assumed to be already connected/listening
    // Data handling is done via handleData() called from outside
  }

  /**
   * Handle incoming data chunk from the socket
   */
  handleData(chunk: string | Buffer): void {
    this.buffer += chunk.toString();

    // Process all complete messages in buffer
    let newlineIndex: number;
    while ((newlineIndex = this.buffer.indexOf("\n")) !== -1) {
      const line = this.buffer.slice(0, newlineIndex).trim();
      this.buffer = this.buffer.slice(newlineIndex + 1);

      if (line) {
        try {
          const message = JSON.parse(line);
          if (this.onmessage) {
            this.onmessage(message);
          }
        } catch (err) {
          console.error("Error parsing JSON-RPC message:", err);
          if (this.onerror) {
            this.onerror(err instanceof Error ? err : new Error(String(err)));
          }
        }
      }
    }
  }

  /**
   * Handle socket closure
   */
  handleClose(): void {
    if (this.onclose) {
      this.onclose();
    }
  }

  /**
   * Handle socket error
   */
  handleError(error: Error): void {
    if (this.onerror) {
      this.onerror(error);
    }
  }

  async send(message: JSONRPCMessage): Promise<void> {
    try {
      this.socket.write(JSON.stringify(message) + "\n");
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      if (this.onerror) {
        this.onerror(error);
      }
      throw error;
    }
  }

  async close(): Promise<void> {
    try {
      this.socket.end();
    } catch {}
    this.handleClose();
  }
}
