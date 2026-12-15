// Must match the check constraint on "order".status in db/schema.sql.
export const ORDER_STATUSES = ["awaiting_payment", "paid", "printing", "shipped", "cancelled"] as const;

// Columns for components/admin/OrdersTable
export const ORDER_ROW_SQL = `select o.id, o.created_at, o.total, o.status, o.full_name, jsonb_array_length(o.items) as n, u.email
  from "order" o join "user" u on u.id = o.user_id`;
