import axios from "axios";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API_BASE = `${BACKEND_URL}/api`;

export function getToken() {
  return localStorage.getItem("mb_alpha_token");
}

export function setToken(token) {
  localStorage.setItem("mb_alpha_token", token);
}

export function clearToken() {
  localStorage.removeItem("mb_alpha_token");
}

export const api = axios.create({
  baseURL: API_BASE,
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export async function safeRequest(promise) {
  try {
    const res = await promise;
    return { ok: true, data: res.data };
  } catch (e) {
    const msg = e?.response?.data?.detail || e?.message || "Error";
    return { ok: false, error: msg };
  }
}
