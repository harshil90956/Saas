import client from "./client";

export async function requestOtp(email) {
  const response = await client.post("/auth/otp/request", { email });
  return response.data;
}

export async function verifyOtp(email, otp) {
  const response = await client.post("/auth/otp/verify", { email, otp });
  return response.data;
}

export async function fetchCurrentUser() {
  const response = await client.get("/auth/me");
  return response.data;
}

export async function refreshToken() {
  const response = await client.post("/auth/refresh");
  return response.data;
}
