import client from "./client";

export async function fetchSuperAdminUsers(params = {}) {
  const response = await client.get("/super-admin/users", { params });
  return response.data;
}

export async function createSuperAdminUser(data) {
  const response = await client.post("/super-admin/users", data);
  return response.data;
}

export async function updateSuperAdminUser(id, data) {
  const response = await client.put(`/super-admin/users/${id}`, data);
  return response.data;
}

export async function deleteSuperAdminUser(id) {
  const response = await client.delete(`/super-admin/users/${id}`);
  return response.data;
}
