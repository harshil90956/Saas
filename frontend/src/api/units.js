import client from "./client";

export async function fetchUnits(params = {}) {
  const response = await client.get("/units", { params });
  return response.data;
}

export async function fetchUnitById(id) {
  const response = await client.get(`/units/${id}`);
  return response.data;
}

export async function createUnit(data) {
  const response = await client.post("/units", data);
  return response.data;
}

export async function updateUnit(id, data) {
  const response = await client.put(`/units/${id}`, data);
  return response.data;
}

export async function deleteUnit(id) {
  const response = await client.delete(`/units/${id}`);
  return response.data;
}
