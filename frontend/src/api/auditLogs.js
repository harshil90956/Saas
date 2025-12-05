import client from "./client";

export async function fetchAuditLogs(params = {}) {
  const response = await client.get("/audit-logs", { params });
  return response.data;
}
