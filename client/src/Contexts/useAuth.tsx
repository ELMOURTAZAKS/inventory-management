import React, { createContext, useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { Login, Register } from "../Services/AuthService";
import { showSuccessModal } from "../helpers/handlers";
import axios from "axios";

type UserContextType = {
  token: string | null;
  userName: string | null;
  roles: string[];
  authError: string | null;
  clearAuthError: () => void;
  RegisterUser: (
    email: string,
    userName: string,
    password: string,
    role: string
  ) => Promise<void>;
  login: (username: string, password: string) => Promise<void>;
  logout: () => void;
  isLoggedIn: () => boolean;
};

type Props = { children: React.ReactNode };
const AuthContext = createContext<UserContextType>({} as UserContextType);

export const UserProvider = ({ children }: Props) => {
  const navigate = useNavigate();
  const [token, setToken] = useState<string | null>(null);
  const [userName, setUserName] = useState<string | null>(null);
  const [roles, setRoles] = useState<string[]>([]);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isReady, setIsReady] = useState<boolean>(false);

  useEffect(() => {
    const savedToken = localStorage.getItem("token");
    const savedUser = localStorage.getItem("userName");
    const savedRoles = localStorage.getItem("roles");
    if (savedToken) {
      setToken(savedToken);
      axios.defaults.headers.common["Authorization"] = `Bearer ${savedToken}`;
    }
    if (savedUser) setUserName(savedUser);
    if (savedRoles) {
      try {
        setRoles(JSON.parse(savedRoles));
      } catch {
        setRoles([]);
      }
    }
    setIsReady(true);
  }, []);

  const persistSession = (response: any, fallbackName: string) => {
    const accessToken = response.accessToken;
    const name = response.userName || fallbackName;
    const userRoles: string[] = response.roles || ["USER"];

    localStorage.setItem("token", accessToken);
    localStorage.setItem("userName", name);
    localStorage.setItem("roles", JSON.stringify(userRoles));
    axios.defaults.headers.common["Authorization"] = `Bearer ${accessToken}`;

    setToken(accessToken);
    setUserName(name);
    setRoles(userRoles);
    setAuthError(null);
  };

  const RegisterUser = async (
    email: string,
    userNameInput: string,
    password: string,
    role: string
  ) => {
    setAuthError(null);
    try {
      const response = await Register(email, userNameInput, password, role);
      persistSession(response, userNameInput);
      showSuccessModal();
      navigate("/");
    } catch (error: any) {
      setAuthError(error?.message || "Registration failed");
    }
  };

  const login = async (userNameInput: string, password: string) => {
    setAuthError(null);
    try {
      const response = await Login(userNameInput, password);
      persistSession(response, userNameInput);
      showSuccessModal();
      navigate("/");
    } catch (error: any) {
      setAuthError(error?.message || "Invalid username or password");
    }
  };

  const isLoggedIn = () => !!token;

  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("userName");
    localStorage.removeItem("roles");
    delete axios.defaults.headers.common["Authorization"];
    setToken(null);
    setUserName(null);
    setRoles([]);
    navigate("/login");
  };

  const clearAuthError = useCallback(() => setAuthError(null), []);

  return (
    <AuthContext.Provider
      value={{
        token,
        userName,
        roles,
        authError,
        clearAuthError,
        RegisterUser,
        login,
        logout,
        isLoggedIn,
      }}
    >
      {isReady ? children : null}
    </AuthContext.Provider>
  );
};

export const useAuth = () => React.useContext(AuthContext);
