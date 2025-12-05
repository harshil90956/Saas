import client from "./client";

export async function fetchLeads(params = {}) {
  const response = await client.get("/leads", { params });
  return response.data;
}

export async function fetchLeadById(id) {
  const response = await client.get(`/leads/${id}`);
  return response.data;
}

export async function createLead(data) {
  const response = await client.post("/leads", data);
  return response.data;
}

export async function updateLead(id, data) {
  const response = await client.put(`/leads/${id}`, data);
  return response.data;
}

export async function assignLead(leadId, agentId) {
  const response = await client.post(`/leads/${leadId}/assign`, { agent_id: agentId });
  return response.data;
}

export async function uploadLeadsCsv(formData) {
  const response = await client.post("/leads/import", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return response.data;
}

export async function fetchMyLeads(params = {}) {
  const response = await client.get("/leads/my", { params });
  return response.data;
}

export async function updateLeadStatus(id, status) {
  const response = await client.patch(`/leads/${id}/status`, { status });
  return response.data;
}

export async function assignLeadAgent(leadId, agentId) {
  const response = await client.patch(`/leads/${leadId}/assign-agent`, {
    assigned_agent_id: agentId,
  });
  return response.data;
}

export async function createLeadActivity(leadId, data) {
  const response = await client.post(`/leads/${leadId}/activities`, data);
  return response.data;
}

export async function getLeadActivities(leadId) {
  const response = await client.get(`/leads/${leadId}/activities`);
  return response.data;
}

export async function getLeadTags(leadId) {
  const response = await client.get(`/leads/${leadId}/tags`);
  return response.data;
}

export async function addLeadTag(leadId, name) {
  const response = await client.post(`/leads/${leadId}/tags`, { name });
  return response.data;
}

export async function removeLeadTag(leadId, tagId) {
  const response = await client.delete(`/leads/${leadId}/tags/${tagId}`);
  return response.data;
}

export async function bulkUpdateLeadStatus(leadIds, status) {
  const response = await client.post("/leads/bulk/update-status", {
    leadIds,
    status,
  });
  return response.data;
}

export async function bulkAssignAgent(leadIds, agentId) {
  const response = await client.post("/leads/bulk/assign-agent", {
    leadIds,
    agentId,
  });
  return response.data;
}

export async function bulkUnassignAgent(leadIds) {
  const response = await client.post("/leads/bulk/unassign-agent", {
    leadIds,
  });
  return response.data;
}

export async function bulkDeleteLeads(leadIds) {
  const response = await client.post("/leads/bulk/delete", {
    leadIds,
  });
  return response.data;
}

export async function getLeadNotes(leadId) {
  const response = await client.get(`/leads/${leadId}/notes`);
  return response.data;
}

export async function addLeadNote(leadId, data) {
  const response = await client.post(`/leads/${leadId}/notes`, data);
  return response.data;
}
