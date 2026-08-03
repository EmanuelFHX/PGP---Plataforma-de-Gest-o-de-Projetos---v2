import { Bell, CheckCheck } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  getNotifications,
  getUnreadNotificationCount,
  markAllNotificationsRead,
  markNotificationRead,
  subscribeToNotifications,
} from "../services/notificationsApi.js";

export function NotificationsMenu({ onInviteResponse, projects = [], user }) {
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [feedback, setFeedback] = useState("");

  const projectNameById = useMemo(() => new Map(projects.map((project) => [project.id, project.name])), [projects]);

  useEffect(() => {
    let active = true;

    if (!user?.id) {
      setNotifications([]);
      setUnreadCount(0);
      return undefined;
    }

    Promise.all([getNotifications(), getUnreadNotificationCount()])
      .then(([items, count]) => {
        if (!active) return;
        setNotifications(items);
        setUnreadCount(count);
      })
      .catch((error) => {
        if (active) setFeedback(notificationError(error));
      });

    const unsubscribe = subscribeToNotifications(user.id, (notification) => {
      setNotifications((current) => [notification, ...current].slice(0, 12));
      setUnreadCount((current) => current + 1);
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [user?.id]);

  async function toggleOpen() {
    const nextOpen = !isOpen;
    setIsOpen(nextOpen);
    setFeedback("");

    if (!nextOpen) return;

    try {
      const [items, count] = await Promise.all([getNotifications(), getUnreadNotificationCount()]);
      setNotifications(items);
      setUnreadCount(count);
    } catch (error) {
      setFeedback(notificationError(error));
    }
  }

  async function handleOpenNotification(notification) {
    try {
      if (!notification.readAt) {
        const updated = await markNotificationRead(notification.id);
        setNotifications((current) => current.map((item) => (item.id === notification.id ? updated : item)));
        setUnreadCount((current) => Math.max(0, current - 1));
      }
    } catch {
      // Navegacao continua mesmo se a leitura falhar.
    }

    setIsOpen(false);
    navigate(notificationRoute(notification));
  }

  async function handleMarkAllRead() {
    setFeedback("");

    try {
      await markAllNotificationsRead();
      setNotifications((current) => current.map((item) => ({ ...item, readAt: item.readAt || new Date().toISOString() })));
      setUnreadCount(0);
    } catch (error) {
      setFeedback(notificationError(error));
    }
  }

  async function handleInviteAction(event, notification, accepted) {
    event.stopPropagation();
    setFeedback("");

    if (!onInviteResponse || !notification.entityId) {
      setFeedback("Nao foi possivel responder este convite.");
      return;
    }

    try {
      await onInviteResponse(notification.entityId, accepted);

      if (!notification.readAt) {
        setUnreadCount((current) => Math.max(0, current - 1));
      }

      setNotifications((current) => current.filter((item) => item.id !== notification.id));
    } catch (error) {
      setFeedback(notificationError(error));
    }
  }

  return (
    <div className="notifications-menu">
      <button className="btn secondary notification-button" onClick={toggleOpen}>
        <Bell size={18} />
        <span>Alertas</span>
        {unreadCount > 0 && <i>{unreadCount > 9 ? "9+" : unreadCount}</i>}
      </button>

      {isOpen && (
        <div className="notifications-popover">
          <div className="notifications-head">
            <div>
              <span className="section-label">ALERTAS</span>
              <strong>Atualizacoes dos projetos</strong>
            </div>
            <button className="icon-button small" onClick={handleMarkAllRead} title="Marcar tudo como lido">
              <CheckCheck size={17} />
            </button>
          </div>

          {feedback && <p className="notification-feedback">{feedback}</p>}

          {notifications.length === 0 ? (
            <p className="notification-empty">Nenhum alerta por enquanto.</p>
          ) : (
            <div className="notification-list">
              {notifications.map((notification) => (
                <div
                  key={notification.id}
                  role="button"
                  tabIndex={0}
                  className={`notification-item ${notification.readAt ? "" : "unread"}`}
                  onClick={() => handleOpenNotification(notification)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") handleOpenNotification(notification);
                  }}
                >
                  <span />
                  <div>
                    <strong>{notification.title}</strong>
                    <p>{notification.description || "Atualizacao registrada no projeto."}</p>
                    <small>
                      {projectNameById.get(notification.projectId) || notification.projectId || "Workspace"} - {notification.time}
                    </small>
                    {notification.type === "project.invite" && (
                      <span className="notification-actions">
                        <button type="button" className="btn secondary" onClick={(event) => handleInviteAction(event, notification, false)}>
                          Recusar
                        </button>
                        <button type="button" className="btn primary" onClick={(event) => handleInviteAction(event, notification, true)}>
                          Aceitar
                        </button>
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function notificationRoute(notification) {
  if (!notification.projectId) return "/historico";

  if (notification.entityType === "task") return "/tarefas";
  if (notification.entityType === "kanban") return "/kanban";
  if (notification.entityType === "bug") return "/bugs";
  if (notification.entityType === "wiki") return "/wiki";
  if (notification.entityType === "github") return "/github";
  if (notification.entityType === "mindmap") return "/mapa-mental";

  return `/projetos/${notification.projectId}`;
}

function notificationError(error) {
  if (error.message.includes("notifications")) {
    return "Tabela notifications ainda nao existe. Rode o SQL indicado no final.";
  }

  if (error.message.includes("row-level security")) {
    return "O Supabase bloqueou os alertas. Atualize as policies de notifications.";
  }

  return error.message;
}
