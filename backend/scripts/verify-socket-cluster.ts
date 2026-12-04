import { io } from 'socket.io-client';

const NODE_1 = process.env.NODE_1_URL || 'http://localhost:5001';
const NODE_2 = process.env.NODE_2_URL || 'http://localhost:5002';
const ROOM_ID = `cluster-verify-${Date.now()}`;

async function main() {
  const clientA = io(NODE_1, { transports: ['websocket'] });
  const clientB = io(NODE_2, { transports: ['websocket'] });

  await Promise.all([
    new Promise<void>((resolve, reject) => {
      clientA.once('connect', () => resolve());
      clientA.once('connect_error', reject);
    }),
    new Promise<void>((resolve, reject) => {
      clientB.once('connect', () => resolve());
      clientB.once('connect_error', reject);
    }),
  ]);

  console.log(`Connected clientA (${clientA.id}) -> ${NODE_1}`);
  console.log(`Connected clientB (${clientB.id}) -> ${NODE_2}`);

  clientA.emit('join_room', ROOM_ID);
  clientB.emit('join_room', ROOM_ID);

  // Give Redis Pub/Sub adapter a brief moment to register room subscriptions
  await new Promise((r) => setTimeout(r, 300));

  const received = new Promise<{ roomId: string; message: string; relayedBy: string }>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Timeout waiting for cross-node Socket.io event')), 5000);
    clientB.once('cluster_pong', (data) => {
      clearTimeout(timer);
      resolve(data);
    });
  });

  clientA.emit('cluster_ping', { roomId: ROOM_ID, message: 'hello-from-backend-1' });
  const payload = await received;

  console.log('Cross-node Socket.io event received on clientB:', JSON.stringify(payload));
  if (payload.message !== 'hello-from-backend-1') {
    throw new Error(`Unexpected payload: ${JSON.stringify(payload)}`);
  }

  clientA.disconnect();
  clientB.disconnect();
  console.log('PASS: Cross-node Socket.io Redis Adapter sync verified!');
}

main().catch((err) => {
  console.error('FAIL:', err);
  process.exit(1);
});
