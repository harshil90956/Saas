import client from "./client";

export async function fetchUsers(params = {}) {
  const response = await client.get("/users", { params });
  return response.data;
}

export async function fetchUserById(id) {
  const response = await client.get(`/users/${id}`);
  return response.data;
}

export async function createUser(data) {
  const response = await client.post("/users", data);
  return response.data;
}

export async function updateUser(id, data) {
  const response = await client.put(`/users/${id}`, data);
  return response.data;
}

export async function deleteUser(id) {
  const response = await client.delete(`/users/${id}`);
  return response.data;
}

export async function fetchAgents() {
  const response = await client.get("/users", { params: { role: "AGENT" } });
  return response.data;
}

export async function fetchManagers() {
  const response = await client.get("/users", { params: { role: "MANAGER" } });
  return response.data;
}
