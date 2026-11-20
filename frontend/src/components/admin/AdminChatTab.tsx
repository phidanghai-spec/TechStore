'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import { ChatConversationSummary, ChatMessageItem } from '@/types/admin';
import { BACKEND_URL, SOCKET_URL, getAdminHeaders } from './adminUtils';

export default function AdminChatTab() {
  const [conversations, setConversations] = useState<ChatConversationSummary[]>([]);
  const [activeCustomerId, setActiveCustomerId] = useState<string | null>(null);
  const activeCustomerIdRef = useRef<string | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMessageItem[]>([]);
  const [adminChatInput, setAdminChatInput] = useState('');
  const [isCustomerTyping, setIsCustomerTyping] = useState(false);
  const socketRef = useRef<Socket | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const fetchAdminChatList = useCallback(async () => {
    try {
      const res = await fetch(`${BACKEND_URL}/api/chats/admin/list`, { headers: getAdminHeaders() });
      if (res.ok) setConversations(await res.json());
    } catch (e) {
      console.error(e);
    }
  }, []);

  useEffect(() => {
    const load = async () => {
      await fetchAdminChatList();
    };
    load();

    const socket = io(SOCKET_URL, { withCredentials: true });
    socketRef.current = socket;

    socket.on('new_message_notification', () => {
      fetchAdminChatList();
    });

    socket.on('receive_message', (msg: ChatMessageItem) => {
      const currentRoom = activeCustomerIdRef.current;
      if (currentRoom && (msg.senderId === currentRoom || msg.receiverId === currentRoom)) {
        setChatMessages((prev) => [...prev, msg]);
      }
    });

    socket.on('typing_status', (data: { isTyping: boolean; senderName: string }) => {
      if (activeCustomerIdRef.current) {
        setIsCustomerTyping(data.isTyping);
      }
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [fetchAdminChatList]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages, isCustomerTyping]);

  const handleSelectCustomerChat = async (customerId: string) => {
    setActiveCustomerId(customerId);
    activeCustomerIdRef.current = customerId;
    setChatMessages([]);
    setIsCustomerTyping(false);

    if (socketRef.current) {
      socketRef.current.emit('join_room', customerId);
    }

    try {
      const res = await fetch(`${BACKEND_URL}/api/chats/admin/history/${customerId}`, {
        headers: getAdminHeaders(),
      });
      if (res.ok) setChatMessages(await res.json());
    } catch (err) {
      console.error(err);
    }
  };

  const handleAdminSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminChatInput.trim() || !activeCustomerId || !socketRef.current) return;
    const rawUser = localStorage.getItem('admin_user');
    if (!rawUser) return;
    const storedUser = JSON.parse(rawUser) as { id: string };

    socketRef.current.emit('send_message', {
      senderId: storedUser.id,
      receiverId: activeCustomerId,
      message: adminChatInput.trim(),
      roomId: activeCustomerId,
    });

    socketRef.current.emit('typing', {
      roomId: activeCustomerId,
      isTyping: false,
      senderName: 'Admin',
    });

    setAdminChatInput('');
  };

  const handleAdminChatInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setAdminChatInput(e.target.value);
    if (!socketRef.current || !activeCustomerId) return;
    socketRef.current.emit('typing', {
      roomId: activeCustomerId,
      isTyping: e.target.value.length > 0,
      senderName: 'Admin',
    });
  };

  return (
    <div className="row g-0 rounded border border-secondary overflow-hidden bg-black" style={{ height: '550px' }}>
      <div className="col-md-4 border-end border-secondary bg-dark d-flex flex-column" style={{ height: '100%' }}>
        <div className="p-3 bg-black border-bottom border-secondary">
          <h6 className="m-0 text-white fw-bold">Danh sách hội thoại</h6>
        </div>
        <div className="flex-grow-1 overflow-y-auto">
          {conversations.length === 0 && (
            <p className="text-secondary fs-8 text-center mt-5">Chưa có khách hàng nhắn tin.</p>
          )}
          {conversations.map((conv) => (
            <div
              key={conv.userId}
              onClick={() => handleSelectCustomerChat(conv.userId)}
              className={`p-3 border-bottom border-dark cursor-pointer transition-all hover-bg-dark ${
                conv.userId === activeCustomerId ? 'bg-black border-start border-primary border-4' : ''
              }`}
            >
              <strong className="d-block text-white fs-7">{conv.fullName}</strong>
              <small className="text-secondary fs-8 text-truncate d-block mt-1">{conv.lastMessage}</small>
            </div>
          ))}
        </div>
      </div>

      <div className="col-md-8 d-flex flex-column bg-black" style={{ height: '100%' }}>
        {activeCustomerId ? (
          <>
            <div className="p-3 bg-dark border-bottom border-secondary d-flex justify-content-between align-items-center">
              <strong className="text-white fs-7">
                Chat với: {conversations.find((c) => c.userId === activeCustomerId)?.fullName}
              </strong>
            </div>

            <div className="flex-grow-1 p-3 overflow-y-auto d-flex flex-column gap-2" style={{ minHeight: 0 }}>
              {chatMessages.map((msg, index) => {
                const isMe = msg.sender?.role === 'ADMIN';
                return (
                  <div key={msg.id || index} className={`d-flex flex-column ${isMe ? 'align-items-end' : 'align-items-start'}`}>
                    <span className="text-secondary mb-1" style={{ fontSize: '0.65rem' }}>
                      {isMe ? 'Bạn (Admin)' : msg.sender?.fullName || 'Khách hàng'}
                    </span>
                    <div
                      className={`p-2 rounded-3 fs-7 max-w-85 ${isMe ? 'bg-primary text-white' : 'bg-secondary text-white'}`}
                      style={{ wordBreak: 'break-word' }}
                    >
                      {msg.message}
                    </div>
                  </div>
                );
              })}

              {isCustomerTyping && (
                <div className="d-flex flex-column align-items-start">
                  <span className="text-secondary mb-1" style={{ fontSize: '0.65rem' }}>
                    Khách hàng
                  </span>
                  <div className="p-2 rounded-3 fs-7 bg-secondary text-gray-400 italic">
                    Khách hàng đang nhập tin nhắn...
                  </div>
                </div>
              )}

              <div ref={chatEndRef} />
            </div>

            <div className="p-3 border-top border-secondary bg-dark">
              <form onSubmit={handleAdminSendChat} className="d-flex gap-2">
                <input
                  type="text"
                  className="form-control bg-black border-secondary text-white fs-7"
                  placeholder="Nhập câu trả lời của admin..."
                  value={adminChatInput}
                  onChange={handleAdminChatInputChange}
                />
                <button type="submit" className="btn btn-primary btn-sm px-4">
                  Gửi
                </button>
              </form>
            </div>
          </>
        ) : (
          <div className="my-auto text-center text-secondary">
            <p className="fs-5 mb-0">💬 Chọn một khách hàng bên trái để bắt đầu chat hỗ trợ trực tuyến.</p>
          </div>
        )}
      </div>
    </div>
  );
}
