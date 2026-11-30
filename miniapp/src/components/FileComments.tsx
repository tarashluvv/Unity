'use client';

import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { MessageCircle, Send, User } from 'lucide-react';

interface Comment {
  id: number;
  file_id: number;
  user_id: number;
  user_name: string;
  user_family_name: string;
  profile_photo_url?: string;
  comment_text: string;
  parent_comment_id?: number;
  mentions: number[];
  created_at: string;
}

interface FileCommentsProps {
  fileId: number;
}

export default function FileComments({ fileId }: FileCommentsProps) {
  const { token, user } = useAuth();
  const queryClient = useQueryClient();
  const [commentText, setCommentText] = useState('');
  const [replyTo, setReplyTo] = useState<number | null>(null);

  const { data: comments = [], isLoading } = useQuery<Comment[]>({
    queryKey: ['file-comments', fileId],
    queryFn: async () => {
      const res = await fetch(`/api/comments?file_id=${fileId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      return data.comments || [];
    },
    enabled: !!token,
  });

  const addCommentMutation = useMutation({
    mutationFn: async (newComment: {
      comment_text: string;
      parent_comment_id?: number;
      mentions: number[];
    }) => {
      const res = await fetch('/api/comments', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token || ''}`,
        },
        body: JSON.stringify({
          file_id: fileId,
          ...newComment,
        }),
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['file-comments', fileId] });
      setCommentText('');
      setReplyTo(null);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;

    // Extract mentions (@username)
    const mentionRegex = /@(\w+)/g;
    const mentions: number[] = [];
    // In a real app, you'd look up user IDs by username
    // For now, we'll just send empty mentions array

    addCommentMutation.mutate({
      comment_text: commentText,
      parent_comment_id: replyTo || undefined,
      mentions,
    });
  };

  const topLevelComments = comments.filter((c) => !c.parent_comment_id);
  const getReplies = (parentId: number) => comments.filter((c) => c.parent_comment_id === parentId);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="w-6 h-6 border-2 border-gray-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 text-sm font-semibold text-gray-400 uppercase tracking-wider">
        <MessageCircle size={16} />
        Комментарии ({comments.length})
      </div>

      {/* Comment List */}
      <div className="space-y-3">
        {topLevelComments.map((comment) => (
          <div key={comment.id} className="space-y-2">
            <div className="bg-white/5 border border-gray-700/30 rounded-2xl p-3">
              <div className="flex items-start gap-2">
                <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center flex-shrink-0">
                  {comment.profile_photo_url ? (
                    <img
                      src={comment.profile_photo_url}
                      alt=""
                      className="w-full h-full rounded-full object-cover"
                    />
                  ) : (
                    <User size={16} className="text-gray-400" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-[#d7d7d7]">
                      {comment.user_name} {comment.user_family_name}
                    </span>
                    <span className="text-xs text-gray-500" suppressHydrationWarning>
                      {comment.created_at.slice(0, 10)}
                    </span>
                  </div>
                  <p className="text-sm text-gray-300 mt-1">{comment.comment_text}</p>
                  <button
                    onClick={() => setReplyTo(comment.id)}
                    className="text-xs text-blue-400 mt-1"
                  >
                    Ответить
                  </button>
                </div>
              </div>
            </div>

            {/* Replies */}
            {getReplies(comment.id).map((reply) => (
              <div
                key={reply.id}
                className="ml-8 bg-white/5 border border-gray-700/30 rounded-2xl p-3"
              >
                <div className="flex items-start gap-2">
                  <div className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center flex-shrink-0">
                    {reply.profile_photo_url ? (
                      <img
                        src={reply.profile_photo_url}
                        alt=""
                        className="w-full h-full rounded-full object-cover"
                      />
                    ) : (
                      <User size={14} className="text-gray-400" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium text-[#d7d7d7]">
                        {reply.user_name} {reply.user_family_name}
                      </span>
                      <span className="text-xs text-gray-500" suppressHydrationWarning>
                        {reply.created_at.slice(0, 10)}
                      </span>
                    </div>
                    <p className="text-xs text-gray-300 mt-1">{reply.comment_text}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>

      {/* Add Comment Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-white/5 border border-gray-700/30 rounded-2xl p-3"
      >
        {replyTo && (
          <div className="flex items-center justify-between mb-2 pb-2 border-b border-gray-700/30">
            <span className="text-xs text-gray-400">Ответ на комментарий</span>
            <button type="button" onClick={() => setReplyTo(null)} className="text-xs text-red-400">
              Отменить
            </button>
          </div>
        )}
        <div className="flex gap-2">
          <input
            type="text"
            value={commentText}
            onChange={(e) => setCommentText(e.target.value)}
            placeholder="Написать комментарий... (используйте @имя для упоминания)"
            className="flex-1 bg-transparent text-sm text-[#d7d7d7] placeholder-gray-500 outline-none"
          />
          <button
            type="submit"
            disabled={!commentText.trim() || addCommentMutation.isPending}
            className="w-8 h-8 flex items-center justify-center rounded-xl bg-blue-600 text-white disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Send size={16} />
          </button>
        </div>
      </form>
    </div>
  );
}
