import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useEditor } from "@tiptap/react";
import Document from "@tiptap/extension-document";
import Paragraph from "@tiptap/extension-paragraph";
import Text from "@tiptap/extension-text";
import HardBreak from "@tiptap/extension-hard-break";
import Placeholder from "@tiptap/extension-placeholder";
import Collaboration from "@tiptap/extension-collaboration";
import CollaborationCursor from "@tiptap/extension-collaboration-cursor";
import * as Y from "yjs";
import { WebsocketProvider } from "y-websocket";
import { IndexeddbPersistence } from "y-indexeddb";
import axios from "axios";
import { BASE_URL, BASE_URL_V1 } from "api/serviceUtils";
import { UserDetailsType } from "userstypes";
import { editorToPlainText, getUserColor, plainTextToYjsXmlFragment } from "utility/editorUtils";

export interface CollaboratorInfo {
  id: string;
  name: string;
  color: string;
  avatar?: string | null;
}

export interface UseYjsCollaborationOptions {
  commonNoteId: number | null | undefined;
  user: UserDetailsType | null | undefined;
  initialContent: string;
  enabled: boolean;
  readOnly?: boolean;
  onChange: (text: string) => void;
}

function getWsUrl(httpUrl: string): string {
  return httpUrl.replace(/^http/, "ws");
}

function getCollabWsUrl(): string {
  const envUrl = process.env.REACT_APP_COLLAB_WS_URL;
  if (envUrl) return envUrl;
  return `${getWsUrl(BASE_URL)}/ws/collab`;
}

/**
 * Yjs + TipTap 实时协作编辑 Hook
 *
 * 1. 通过 /api/auth/token 用 Cookie 换取 JWT
 * 2. 创建 Y.Doc 并绑定 y-indexeddb 本地持久化
 * 3. 若 Yjs 文档为空，写入初始内容（避免与已有 IndexedDB/远端内容冲突）
 * 4. 通过 y-websocket 连接到协作服务
 * 5. 返回配置好 Collaboration / CollaborationCursor 的 TipTap editor
 */
export function useYjsCollaboration({
  commonNoteId,
  user,
  initialContent,
  enabled,
  readOnly = false,
  onChange,
}: UseYjsCollaborationOptions) {
  const [token, setToken] = useState<string | null>(null);
  const [tokenError, setTokenError] = useState<string | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [onlineUsers, setOnlineUsers] = useState<CollaboratorInfo[]>([]);
  const [isDocReady, setIsDocReady] = useState(false);
  const [idbSynced, setIdbSynced] = useState(false);
  const [wsSynced, setWsSynced] = useState(false);
  const [wsSyncTimedOut, setWsSyncTimedOut] = useState(false);

  const onChangeRef = useRef(onChange);
  const seededRef = useRef(false);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  // 获取 JWT（协作服务要求 URL 携带 token）
  useEffect(() => {
    if (!enabled || !user) return;
    let cancelled = false;
    axios
      .get(`${BASE_URL_V1}/auth/token`, { withCredentials: true })
      .then((res) => {
        if (!cancelled) setToken(res.data?.object ?? null);
      })
      .catch((err) => {
        if (!cancelled) setTokenError(err.message || "获取令牌失败");
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, user]);

  // Yjs 文档：不依赖 token，可立即创建以支持本地编辑和 IndexedDB 持久化
  const ydoc = useMemo(() => {
    if (!enabled || !commonNoteId) return null;
    return new Y.Doc();
  }, [enabled, commonNoteId]);

  const idbPersistence = useMemo(() => {
    if (!ydoc || !commonNoteId) return null;
    return new IndexeddbPersistence(`note-${commonNoteId}`, ydoc);
  }, [ydoc, commonNoteId]);

  // WebSocket provider：需要 token 才创建
  const provider = useMemo(() => {
    if (!ydoc || !commonNoteId || !token) return null;
    return new WebsocketProvider(
      getCollabWsUrl(),
      String(commonNoteId),
      ydoc,
      { params: { token } }
    );
  }, [ydoc, commonNoteId, token]);

  // 监听 IndexedDB 同步完成
  useEffect(() => {
    if (!idbPersistence) {
      setIdbSynced(false);
      return;
    }
    let cancelled = false;
    const handleSynced = () => {
      if (!cancelled) setIdbSynced(true);
    };
    idbPersistence.on("synced", handleSynced);
    // 兜底：如果事件在监听器挂载前已触发，直接检查内部标志
    const p = idbPersistence as unknown as { _synced?: boolean };
    if (p._synced) handleSynced();
    return () => {
      cancelled = true;
      idbPersistence.off("synced", handleSynced);
    };
  }, [idbPersistence]);

  // 监听 WebSocket 同步完成（含超时兜底）
  useEffect(() => {
    if (!provider) {
      setWsSynced(false);
      setWsSyncTimedOut(false);
      return;
    }
    let cancelled = false;
    const handleSynced = (isSynced: boolean) => {
      if (!cancelled && isSynced) setWsSynced(true);
    };
    provider.on("sync", handleSynced);

    // 超时兜底：5 秒内未同步则放弃等待，允许在离线/弱网下继续编辑
    const timeout = setTimeout(() => {
      if (!cancelled) setWsSyncTimedOut(true);
    }, 5000);

    return () => {
      cancelled = true;
      clearTimeout(timeout);
      provider.off("sync", handleSynced);
    };
  }, [provider]);

  // 初始化 Yjs 文档内容：
  // 必须等待 IndexedDB 同步完成；若 WebSocket 可用还需等待远端同步（或超时），
  // 否则会在远端内容到达前写入 initialContent，CRDT 合并后内容翻倍。
  useEffect(() => {
    if (!ydoc) {
      seededRef.current = false;
      setIsDocReady(false);
      return;
    }

    if (!idbSynced) return;
    if (provider && !wsSynced && !wsSyncTimedOut) return;

    // 远端同步完成后留一小段窗口，让服务端/远端更新应用到 ydoc，
    // 避免在 fragment.length 还是 0 的瞬间就写入 initialContent。
    const timer = setTimeout(() => {
      if (!seededRef.current) {
        const fragment = ydoc.getXmlFragment("default");
        if (fragment.length === 0) {
          plainTextToYjsXmlFragment(initialContent ?? "", fragment);
        }
        seededRef.current = true;
      }
      setIsDocReady(true);
    }, provider && wsSynced ? 200 : 0);

    return () => clearTimeout(timer);
  }, [ydoc, initialContent, idbSynced, wsSynced, wsSyncTimedOut, provider]);

  // 资源清理：拆成独立 effect，避免 provider 从 null→实例时误销毁仍需使用的 ydoc/idbPersistence
  useEffect(() => {
    return () => { provider?.destroy(); };
  }, [provider]);

  useEffect(() => {
    return () => { idbPersistence?.destroy(); };
  }, [idbPersistence]);

  useEffect(() => {
    return () => { ydoc?.destroy(); };
  }, [ydoc]);

  // 监听连接状态和在线用户
  useEffect(() => {
    if (!provider || !user) return;

    const handleStatus = (event: { status: string }) => {
      setIsConnected(event.status === "connected");
    };
    provider.on("status", handleStatus);

    const awareness = provider.awareness;
    const handleAwarenessChange = () => {
      const states = Array.from(awareness.getStates().values()) as Array<{ user?: CollaboratorInfo }>;
      const others = states
        .filter((state) => state.user && state.user.id !== String(user.id))
        .map((state) => state.user!);
      setOnlineUsers(others);
    };
    awareness.on("change", handleAwarenessChange);
    handleAwarenessChange();

    return () => {
      provider.off("status", handleStatus);
      awareness.off("change", handleAwarenessChange);
    };
  }, [provider, user]);

  const localUser: CollaboratorInfo | null = useMemo(() => {
    if (!user) return null;
    return {
      id: String(user.id),
      name: user.fullName ?? "",
      color: getUserColor(String(user.id)),
      avatar: user.profilePicture,
    };
  }, [user]);

  const editor = useEditor(
    {
      editable: enabled && !readOnly,
      extensions: [
        Document,
        Paragraph,
        Text,
        HardBreak,
        Placeholder.configure({ placeholder: "写个笔记..." }),
        ...(ydoc ? [Collaboration.configure({ document: ydoc })] : []),
        ...(provider && localUser
          ? [
              CollaborationCursor.configure({
                provider,
                user: localUser,
              }),
            ]
          : []),
      ],
      onUpdate: ({ editor: currentEditor }) => {
        onChangeRef.current(editorToPlainText(currentEditor));
      },
    },
    [ydoc, provider, readOnly, enabled, isDocReady, localUser]
  );

  // 版本恢复：用新内容原子替换整个 Yjs 文档。
  // 包在单个事务中，确保通过 CRDT 同步到所有协作者与服务端，避免半成品状态。
  const replaceContent = useCallback(
    (text: string) => {
      if (!ydoc) return;
      const fragment = ydoc.getXmlFragment("default");
      ydoc.transact(() => {
        if (fragment.length > 0) {
          fragment.delete(0, fragment.length);
        }
        const lines = (text ?? "").split("\n");
        if (lines.length === 0 || (lines.length === 1 && lines[0] === "")) {
          fragment.insert(0, [new Y.XmlElement("paragraph")]);
          return;
        }
        const paragraphs = lines.map((line) => {
          const paragraph = new Y.XmlElement("paragraph");
          if (line) {
            paragraph.insert(0, [new Y.XmlText(line)]);
          }
          return paragraph;
        });
        fragment.insert(0, paragraphs);
      });
    },
    [ydoc]
  );

  return {
    editor,
    isConnected,
    onlineUsers,
    tokenError,
    isReady: isDocReady,
    replaceContent,
  };
}

export default useYjsCollaboration;
