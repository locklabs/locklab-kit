export const ADMIN_LOGS_ROOM = 'admin:logs';

/**
 * Registers RBAC-enforced WebSocket subscription handlers for live log streaming.
 * Non-admin sockets are deterministically denied and never join `admin:logs`.
 */
export function attachAdminLogSocket(io, { isAdminSocket } = {}) {
  if (!io || typeof io.on !== 'function') return () => {};

  const checkAdmin = async socket => {
    if (typeof isAdminSocket === 'function') {
      try { return Boolean(await isAdminSocket(socket)); } catch { return false; }
    }
    return Boolean(socket?.data?.user?.isAdmin);
  };

  const onConnection = socket => {
    const handleJoin = async (_payload, ack) => {
      const allowed = await checkAdmin(socket);
      if (!allowed) {
        socket.leave(ADMIN_LOGS_ROOM);
        if (typeof ack === 'function') ack({ success: false, error: 'Administrator sign-in required.' });
        return;
      }
      socket.join(ADMIN_LOGS_ROOM);
      if (typeof ack === 'function') ack({ success: true });
    };

    const handleLeave = (_payload, ack) => {
      socket.leave(ADMIN_LOGS_ROOM);
      if (typeof ack === 'function') ack({ success: true });
    };

    socket.on('admin:logs:join', handleJoin);
    socket.on('admin:logs:subscribe', handleJoin);
    socket.on('subscribe_admin_logs', handleJoin);

    socket.on('admin:logs:leave', handleLeave);
    socket.on('unsubscribe_admin_logs', handleLeave);
  };

  io.on('connection', onConnection);
  return () => io.off?.('connection', onConnection);
}

export function evictAdminSockets(io, { accountId = null, userId = null, sessionHash = null, disconnect = false } = {}) {
  if (!io?.sockets?.sockets) return 0;
  let evicted = 0;
  for (const [, socket] of io.sockets.sockets) {
    const matchAccount = accountId && socket.data?.accountId === accountId;
    const matchUser = userId && socket.data?.user?.id === userId;
    const matchSession = sessionHash && socket.data?.sessionHash === sessionHash;
    if (matchAccount || matchUser || matchSession) {
      socket.leave(ADMIN_LOGS_ROOM);
      evicted++;
      if (disconnect) socket.disconnect(true);
    }
  }
  return evicted;
}
