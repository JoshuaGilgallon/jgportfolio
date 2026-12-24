"use server";

import { AuthError } from "next-auth";
import { redirect } from "next/navigation";
import { signIn, signOut } from "@/auth";
import { rememberDevice } from "./device";

export type LoginState = { error?: string; username?: string };

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const username = String(formData.get("username") ?? "").slice(0, 128);
  try {
    await signIn("credentials", {
      username,
      password: String(formData.get("password") ?? ""),
      redirect: false,
    });
  } catch (error) {
    if (error instanceof AuthError) {
      const code = "code" in error ? (error as { code?: string }).code : undefined;
      return {
        username, // react resets the form, keep the username
        error:
          code === "rate_limited"
            ? "Too many attempts. Try again in 15 minutes."
            : "That username and password don’t match.",
      };
    }
    throw error;
  }
  await rememberDevice();
  redirect("/admin/posts");
}

export async function logout() {
  await signOut({ redirectTo: "/admin/login" });
}
