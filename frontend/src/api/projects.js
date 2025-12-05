import client from "./client";

export async function fetchProjects(params = {}) {
  const response = await client.get("/projects", { params });
  return response.data;
}

export async function fetchProjectById(id) {
  const response = await client.get(`/projects/${id}`);
  return response.data;
}

export async function createProject(data) {
  const response = await client.post("/projects", data);
  return response.data;
}

export async function updateProject(id, data) {
  const response = await client.put(`/projects/${id}`, data);
  return response.data;
}

export async function deleteProject(id) {
  const response = await client.delete(`/projects/${id}`);
  return response.data;
}
