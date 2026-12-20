import React, { useEffect } from "react";
import * as Yup from "yup";
import { useAuth } from "../../Contexts/useAuth";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import { Link } from "react-router-dom";
import { AlertCircle, LogIn, Sparkles } from "lucide-react";

type LoginFormInputs = {
  username: string;
  password: string;
};

const validation = Yup.object().shape({
  username: Yup.string().required("Username is required"),
  password: Yup.string().required("Password is required"),
});

const LoginPage = () => {
  const { login, authError, clearAuthError } = useAuth();
  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormInputs>({ resolver: yupResolver(validation) });

  useEffect(() => {
    clearAuthError();
  }, [clearAuthError]);

  const handleLogin = async (form: LoginFormInputs) => {
    await login(form.username, form.password);
  };

  const fillDemoAdmin = () => {
    setValue("username", "admin");
    setValue("password", "admin123");
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 bg-slate-50 dark:bg-slate-950">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl p-8 space-y-6">
        <div className="text-center space-y-1">
          <h1 className="text-2xl font-bold bg-gradient-to-r from-cyan-500 to-emerald-400 bg-clip-text text-transparent">
            InvenTrack
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Sign in to manage your inventory
          </p>
        </div>

        {authError && (
          <div className="flex items-center gap-2 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-sm">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{authError}</span>
          </div>
        )}

        <form className="space-y-4" onSubmit={handleSubmit(handleLogin)}>
          <div>
            <label
              htmlFor="username"
              className="block mb-1.5 text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Username
            </label>
            <input
              type="text"
              id="username"
              placeholder="admin"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500"
              {...register("username")}
            />
            {errors.username && (
              <p className="mt-1 text-xs text-rose-500">
                {errors.username.message}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="password"
              className="block mb-1.5 text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Password
            </label>
            <input
              type="password"
              id="password"
              placeholder="••••••••"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500"
              {...register("password")}
            />
            {errors.password && (
              <p className="mt-1 text-xs text-rose-500">
                {errors.password.message}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-cyan-500 hover:bg-cyan-600 text-white font-medium text-sm shadow-sm transition-colors disabled:opacity-50"
          >
            <LogIn className="w-4 h-4" />
            {isSubmitting ? "Signing in..." : "Sign in"}
          </button>
        </form>

        <button
          type="button"
          onClick={fillDemoAdmin}
          className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
        >
          <Sparkles className="w-3.5 h-3.5 text-cyan-500" />
          Fill Demo Admin (admin / admin123)
        </button>

        <p className="text-center text-sm text-slate-500 dark:text-slate-400">
          Don’t have an account?{" "}
          <Link
            to="/register"
            className="font-medium text-cyan-500 hover:underline"
          >
            Sign up
          </Link>
        </p>
      </div>
    </div>
  );
};

export default LoginPage;
