import { hasSupabaseConfig, supabase } from "./supabaseClient.js";

const NOTIFICATION_SELECT =
  "id,recipient_id,actor_id,project_id,activity_event_id,type,title,description,entity_type,entity_id,read_at,created_at";

export async function getNotifications({ limit = 12 } = {}) {
  if (!hasSupabaseConfig) return [];

  const { data, error } = await supabase
    .from("notifications")
    .select(NOTIFICATION_SELECT)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) throw new Error(error.message);
  return data.map(mapNotification);
}

export async function getUnreadNotificationCount() {
  if (!hasSupabaseConfig) return 0;

  const { count, error } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .is("read_at", null);

  if (error) throw new Error(error.message);
  return count || 0;
}

export async function markNotificationRead(notificationId) {
  if (!notificationId || !hasSupabaseConfig) return null;

  const { data, error } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("id", notificationId)
    .select(NOTIFICATION_SELECT)
    .single();

  if (error) throw new Error(error.message);
  return mapNotification(data);
}

export async function markAllNotificationsRead() {
  if (!hasSupabaseConfig) return;

  const { error } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .is("read_at", null);

  if (error) throw new Error(error.message);
}

export function subscribeToNotifications(userId, onNotification) {
  if (!hasSupabaseConfig || !userId) return () => {};

  const channel = supabase
    .channel(`notifications:${userId}`)
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "notifications",
        filter: `recipient_id=eq.${userId}`,
      },
      (payload) => onNotification(mapNotification(payload.new)),
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}

function mapNotification(notification) {
  return {
    id: notification.id,
    recipientId: notification.recipient_id,
    actorId: notification.actor_id,
    projectId: notification.project_id,
    activityEventId: notification.activity_event_id,
    type: notification.type,
    title: notification.title,
    description: notification.description,
    entityType: notification.entity_type,
    entityId: notification.entity_id,
    readAt: notification.read_at,
    createdAt: notification.created_at,
    time: formatRelativeTime(notification.created_at),
  };
}

function formatRelativeTime(value) {
  if (!value) return "";

  const diffMs = Date.now() - new Date(value).getTime();
  const diffMinutes = Math.max(0, Math.floor(diffMs / 60000));

  if (diffMinutes < 1) return "agora";
  if (diffMinutes < 60) return `ha ${diffMinutes} min`;

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `ha ${diffHours} h`;

  const diffDays = Math.floor(diffHours / 24);
  return `ha ${diffDays} d`;
}
