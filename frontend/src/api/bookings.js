import client from "./client";

export async function fetchBookings(params = {}) {
  const response = await client.get("/bookings", { params });
  return response.data;
}

export async function fetchBookingById(id) {
  const response = await client.get(`/bookings/${id}`);
  return response.data;
}

export async function createBookingRequest(data) {
  const response = await client.post("/bookings/request", data);
  return response.data;
}

export async function approveBooking(id) {
  const response = await client.post(`/bookings/${id}/approve`);
  return response.data;
}

export async function rejectBooking(id, reason) {
  const response = await client.post(`/bookings/${id}/reject`, { reason });
  return response.data;
}

export async function fetchMyBookings(params = {}) {
  const response = await client.get("/bookings/my", { params });
  return response.data;
}

export async function updateBookingStatus(id, status) {
  const response = await client.patch(`/bookings/${id}/status`, { status });
  return response.data;
}
