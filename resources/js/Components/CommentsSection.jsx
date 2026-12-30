import { useState, useEffect, useCallback } from 'react';
import { usePage } from '@inertiajs/react';
import axios from 'axios';
import { formatDistanceToNow } from 'date-fns';
import { MentionsInput, Mention } from 'react-mentions';
import Button from '@/Components/Button';
import Avatar from '@/Components/Avatar';
import useAction from '@/Hooks/useAction';

// react-mentions takes its look as styles. Everything is a colour of the theme, so the
// field reads on the dark pages and in the white dialogs alike.
const FIELD_PADDING = '11px 52px 11px 16px';
const mentionStyle = {
    control: { fontSize: 14, lineHeight: '20px' },
    input: {
        margin: 0,
        padding: FIELD_PADDING,
        border: '1px solid var(--color-line-strong)',
        borderRadius: '22px',
        backgroundColor: 'color-mix(in srgb, var(--color-contrast) 5%, transparent)',
        color: 'var(--color-ink)',
        minHeight: '44px',
        maxHeight: '128px',
        overflow: 'auto',
        scrollbarWidth: 'none',
    },
    highlighter: { padding: FIELD_PADDING, border: '1px solid transparent' },
    suggestions: {
        backgroundColor: 'transparent',
        zIndex: 20,
        list: {
            backgroundColor: 'var(--okjt-glass-solid)',
            border: '1px solid var(--color-line-strong)',
            borderRadius: '12px',
            boxShadow: '0 12px 32px rgb(0 0 0 / 0.18)',
            maxHeight: '200px',
            overflowY: 'auto',
        },
        item: {
            padding: '8px 12px',
            color: 'var(--color-ink)',
            fontSize: '14px',
            '&focused': { backgroundColor: 'color-mix(in srgb, var(--color-accent) 12%, transparent)' },
        },
    },
};
const MENTION_MARK = { backgroundColor: 'color-mix(in srgb, var(--color-accent) 16%, transparent)', borderRadius: '4px' };

// Renders @mentions as highlighted spans
function renderCommentBody(body) {
    if (!body) return '';
    // Match react-mentions markup: @[Name](userId)
    const parts = body.split(/(@\[[^\]]+\]\(\d+\))/g);
    return parts.map((part, i) => {
        const match = part.match(/@\[([^\]]+)\]\((\d+)\)/);
        if (match) {
            return (
                <span key={i} className="font-semibold text-accent">
                    @{match[1]}
                </span>
            );
        }
        return part;
    });
}

export default function CommentsSection({ type, id, projectId }) {
    const { auth } = usePage().props;
    const [comments, setComments] = useState([]);
    const [newComment, setNewComment] = useState('');
    const [replyTo, setReplyTo] = useState(null);
    const [editingComment, setEditingComment] = useState(null);
    const [editBody, setEditBody] = useState('');
    const [projectUsers, setProjectUsers] = useState([]);

    // Fetch project members for @mention
    useEffect(() => {
        if (!projectId) return;
        axios.get(`/projects/${projectId}/users`)
            .then(res => {
                setProjectUsers(
                    res.data.map(u => ({ id: u.id.toString(), display: u.name }))
                );
            })
            .catch(() => {});
    }, [projectId]);

    const fetchComments = async () => {
        try {
            const response = await axios.get('/comments', {
                params: { commentable_id: id, commentable_type: type }
            });
            setComments(response.data);
        } catch (error) {
            console.error("Failed to fetch comments", error);
        }
    };

    useEffect(() => {
        if (id && type) {
            fetchComments();
        }
    }, [id, type]);

    // Mention data callback (can be async for server-side search)
    const fetchUsers = useCallback((query, callback) => {
        if (!query) {
            callback(projectUsers);
            return;
        }
        const filtered = projectUsers.filter(u =>
            u.display.toLowerCase().includes(query.toLowerCase())
        );
        callback(filtered);
    }, [projectUsers]);

    const post = useAction((body, parentId) => axios.post('/comments', {
        body,
        commentable_id: id,
        commentable_type: type,
        parent_id: parentId,
    }), {
        error: 'Failed to post comment',
        key: () => 'post',
        onSuccess: (response, body, parentId) => {
            if (parentId) {
                setComments((list) => list.map((c) => (c.id === parentId ? { ...c, replies: [...(c.replies || []), response.data] } : c)));
            } else {
                setComments((list) => [response.data, ...list]);
            }
            setNewComment('');
            setReplyTo(null);
        },
    });

    const update = useAction((commentId, body) => axios.patch(`/comments/${commentId}`, { body }), {
        error: 'Failed to update comment',
        key: () => 'update',
        onSuccess: (response, commentId) => {
            const updateRecursive = (list) => list.map((c) => {
                if (c.id === commentId) return { ...c, body: response.data.body };
                if (c.replies) return { ...c, replies: updateRecursive(c.replies) };
                return c;
            });
            setComments(updateRecursive);
            setEditingComment(null);
            setEditBody('');
        },
    });

    const remove = useAction((commentId) => axios.delete(`/comments/${commentId}`), {
        confirm: 'Delete this comment?',
        error: 'Failed to delete comment',
        onSuccess: (response, commentId) => {
            const deleteRecursive = (list) => list
                .filter((c) => c.id !== commentId)
                .map((c) => (c.replies ? { ...c, replies: deleteRecursive(c.replies) } : c));
            setComments(deleteRecursive);
        },
    });

    const loading = post.pending || update.pending;

    const handleSubmit = (e) => {
        e.preventDefault();
        if (!newComment.trim()) return;
        post.run(newComment, replyTo?.id || null);
    };

    const handleUpdate = (e) => {
        e.preventDefault();
        if (!editBody.trim()) return;
        update.run(editingComment.id, editBody);
    };

    const handleDelete = (commentId) => remove.run(commentId);

    const textButton = 'rounded text-xs font-medium text-soft transition hover:text-ink';

    // Called, not rendered as a component: one made in here would be new on every
    // key press, and the field being edited would lose the cursor.
    const renderComment = (comment, isReply = false) => {
        const isAuthor = comment.user_id === auth.user.id;
        const isEditing = editingComment?.id === comment.id;
        const name = comment.user?.name || 'User';

        return (
            <li key={comment.id} className="flex gap-3">
                <Avatar name={name} size={isReply ? 'sm' : 'md'} />
                <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-baseline gap-x-2 leading-5">
                        <span className="text-sm font-semibold text-ink">{name}</span>
                        <time dateTime={comment.created_at} className="text-xs text-soft">
                            {formatDistanceToNow(new Date(comment.created_at), { addSuffix: true })}
                        </time>
                    </p>

                    {isEditing ? (
                        <form onSubmit={handleUpdate} className="mt-2">
                            <MentionsInput
                                value={editBody}
                                onChange={(e) => setEditBody(e.target.value)}
                                style={mentionStyle}
                                placeholder="Edit your comment..."
                                aria-label="Edit your comment"
                                a11ySuggestionsListLabel="Suggested users"
                            >
                                <Mention
                                    trigger="@"
                                    data={fetchUsers}
                                    displayTransform={(id, display) => `@${display}`}
                                    markup="@[__display__](__id__)"
                                    appendSpaceOnAdd
                                    style={MENTION_MARK}
                                />
                            </MentionsInput>
                            <div className="mt-2 flex justify-end gap-2">
                                <Button type="button" variant="secondary" size="sm" onClick={() => setEditingComment(null)}>Cancel</Button>
                                <Button type="submit" size="sm" disabled={update.pending || !editBody.trim()}>Save</Button>
                            </div>
                        </form>
                    ) : (
                        <>
                            <p className="mt-0.5 whitespace-pre-line break-words text-sm leading-relaxed text-body">{renderCommentBody(comment.body)}</p>
                            <div className="mt-1 flex gap-4">
                                {!isReply && (
                                    <button type="button" onClick={() => { setReplyTo(comment); setNewComment(''); }} className={textButton}>Reply</button>
                                )}
                                {isAuthor && (
                                    <>
                                        <button type="button" onClick={() => { setEditingComment(comment); setEditBody(comment.body); }} className={textButton}>Edit</button>
                                        <button type="button" onClick={() => handleDelete(comment.id)} className={textButton}>Delete</button>
                                    </>
                                )}
                            </div>
                        </>
                    )}

                    {comment.replies?.length > 0 && (
                        <ul className="mt-4 space-y-4 border-l border-line pl-4">
                            {comment.replies.map((reply) => renderComment(reply, true))}
                        </ul>
                    )}
                </div>
            </li>
        );
    };

    const count = comments.reduce((n, c) => n + 1 + (c.replies?.length || 0), 0);

    return (
        <section aria-labelledby={`comments-${type}-${id}`} className="flex h-full flex-col">
            <h3 id={`comments-${type}-${id}`} className="flex items-baseline gap-2 pb-4 text-base font-semibold text-ink">
                Activity
                {count > 0 && <span className="text-xs font-normal text-soft">{count} {count === 1 ? 'comment' : 'comments'}</span>}
            </h3>

            <div tabIndex={0} role="region" aria-label="Comments" className="min-h-0 flex-1 overflow-y-auto pr-1 custom-scrollbar">
                {comments.length === 0 ? (
                    <p className="pb-2 text-sm text-soft">No comments yet. Start the conversation below.</p>
                ) : (
                    <ul className="space-y-6">{comments.map((comment) => renderComment(comment))}</ul>
                )}
            </div>

            <form onSubmit={handleSubmit} className="shrink-0 pt-5">
                {replyTo && (
                    <p className="mb-2 flex items-center justify-between gap-3 text-xs text-soft">
                        <span>Replying to <span className="font-semibold text-ink">{replyTo.user?.name}</span></span>
                        <button type="button" onClick={() => setReplyTo(null)} className={textButton}>Cancel</button>
                    </p>
                )}
                <div className="relative">
                    <MentionsInput
                        value={newComment}
                        onChange={(e) => setNewComment(e.target.value)}
                        placeholder={replyTo ? 'Write a reply' : 'Write a comment'}
                        aria-label={replyTo ? 'Write a reply' : 'Write a comment'}
                        style={mentionStyle}
                        forceSuggestionsAboveCursor
                        a11ySuggestionsListLabel="Suggested users"
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.shiftKey) {
                                e.preventDefault();
                                handleSubmit(e);
                            }
                        }}
                    >
                        <Mention
                            trigger="@"
                            data={fetchUsers}
                            displayTransform={(id, display) => `@${display}`}
                            markup="@[__display__](__id__)"
                            appendSpaceOnAdd
                            style={MENTION_MARK}
                            renderSuggestion={(suggestion, search, highlightedDisplay) => (
                                <span className="flex items-center gap-3">
                                    <Avatar name={suggestion.display} size="sm" />
                                    <span className="truncate">{highlightedDisplay}</span>
                                </span>
                            )}
                        />
                    </MentionsInput>
                    <button
                        type="submit"
                        disabled={loading || !newComment.trim()}
                        aria-label="Post comment"
                        className="okjt-btn-fill absolute bottom-1.5 right-1.5 z-10 flex h-8 w-8 items-center justify-center rounded-full transition disabled:opacity-40"
                    >
                        <i aria-hidden="true" className={`fas ${loading ? 'fa-spinner fa-spin' : 'fa-paper-plane'} text-xs`} />
                    </button>
                </div>
                {projectId && projectUsers.length > 0 && (
                    <p className="mt-2 text-xs text-soft">Type @ to mention someone on the project</p>
                )}
            </form>
        </section>
    );
}
