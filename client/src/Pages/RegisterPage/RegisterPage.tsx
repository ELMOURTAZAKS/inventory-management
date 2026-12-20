import React, { useEffect } from "react";
import * as Yup from "yup";
import { useAuth } from "../../Contexts/useAuth";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import { Link } from "react-router-dom";
import { AlertCircle, UserPlus } from "lucide-react";

type RegisterFormInputs = {
  email: string;
  username: string;
  password: string;
  confirmPassword: string;
  role: "Technician" | "Engineer" | "Operator" | "Supervisor";
};

const validation = Yup.object().shape({
  email: Yup.string().email("Enter a valid email").required("Email is required"),
  username: Yup.string().required("Username is required"),
  password: Yup.string()
    .min(4, "Password must be at least 4 characters")
    .required("Password is required"),
  confirmPassword: Yup.string()
    .oneOf([Yup.ref("password")], "Passwords must match")
    .required("Confirm password is required"),
  role: Yup.string()
    .oneOf(
      ["Technician", "Engineer", "Operator", "Supervisor"],
      "Please select a valid job title"
    )
    .required("Job title is required"),
});

const RegisterPage = () => {
  const { RegisterUser, authError, clearAuthError } = useAuth();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormInputs>({ resolver: yupResolver(validation) });

  useEffect(() => {
    clearAuthError();
  }, [clearAuthError]);

  const handleRegister = async (form: RegisterFormInputs) => {
    await RegisterUser(form.email, form.username, form.password, form.role);
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-8 bg-slate-50 dark:bg-slate-950">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl p-8 space-y-6">
        <div className="text-center space-y-1">
          <h1 className="text-2xl font-bold bg-gradient-to-r from-cyan-500 to-emerald-400 bg-clip-text text-transparent">
            Create an Account
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            New accounts start with the standard USER role
          </p>
        </div>

        {authError && (
          <div className="flex items-center gap-2 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-sm">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{authError}</span>
          </div>
        )}

        <form className="space-y-4" onSubmit={handleSubmit(handleRegister)}>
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
              placeholder="johndoe"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500"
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
              htmlFor="email"
              className="block mb-1.5 text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Email
            </label>
            <input
              type="email"
              id="email"
              placeholder="name@company.com"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500"
              {...register("email")}
            />
            {errors.email && (
              <p className="mt-1 text-xs text-rose-500">{errors.email.message}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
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
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500"
                {...register("password")}
              />
              {errors.password && (
                <p className="mt-1 text-xs text-rose-500">
                  {errors.password.message}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="confirm-password"
                className="block mb-1.5 text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Confirm
              </label>
              <input
                type="password"
                id="confirm-password"
                placeholder="••••••••"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500"
                {...register("confirmPassword")}
              />
              {errors.confirmPassword && (
                <p className="mt-1 text-xs text-rose-500">
                  {errors.confirmPassword.message}
                </p>
              )}
            </div>
          </div>

          <div>
            <label
              htmlFor="jobTitle"
              className="block mb-1.5 text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Job Title
            </label>
            <select
              {...register("role")}
              id="jobTitle"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500"
            >
              <option value="Engineer">Engineer</option>
              <option value="Technician">Technician</option>
              <option value="Operator">Operator</option>
              <option value="Supervisor">Supervisor</option>
            </select>
            {errors.role && (
              <p className="mt-1 text-xs text-rose-500">{errors.role.message}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-cyan-500 hover:bg-cyan-600 text-white font-medium text-sm shadow-sm transition-colors disabled:opacity-50"
          >
            <UserPlus className="w-4 h-4" />
            {isSubmitting ? "Creating account..." : "Create account"}
          </button>
        </form>

        <p className="text-center text-sm text-slate-500 dark:text-slate-400">
          Already have an account?{" "}
          <Link to="/login" className="font-medium text-cyan-500 hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
};

export default RegisterPage;
