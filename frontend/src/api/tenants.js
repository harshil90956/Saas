import client from "./client";

export async function fetchTenants(params = {}) {
  const response = await client.get("/tenants", { params });
  return response.data;
}

export async function fetchTenantById(id) {
  const response = await client.get(`/tenants/${id}`);
  return response.data;
}

export async function createTenant(data) {
  const response = await client.post("/tenants", data);
  return response.data;
}

export async function updateTenant(id, data) {
  const response = await client.put(`/tenants/${id}`, data);
  return response.data;
}

export async function deleteTenant(id) {
  const response = await client.delete(`/tenants/${id}`);
  return response.data;
}

export async function onboardTenant(data) {
  const response = await client.post("/tenants/onboard", data);
  return response.data;
}
