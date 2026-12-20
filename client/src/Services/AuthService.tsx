import axios from "axios";
import { API_BASE_URL as apiBase } from "../config/api";

export const Login = async (username: string, password: string) => {
  try {
    const response = await axios.post<any>(`${apiBase}/Api/Auth/Login`, {
      userName: username,
      password: password,
    });
    return response.data;
  } catch (error: any) {
    const msg =
      error.response?.data?.message || "Invalid username or password";
    throw new Error(msg);
  }
};

export const Register = async (
  email: string,
  userName: string,
  password: string,
  role: string
) => {
  try {
    const response = await axios.post<any>(`${apiBase}/Api/Auth/Register`, {
      userName: userName,
      email: email,
      password: password,
      role: role,
    });
    return response.data;
  } catch (error: any) {
    const msg =
      error.response?.data?.message || "Registration failed. Please try again.";
    throw new Error(msg);
  }
};
