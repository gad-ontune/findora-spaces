import type { Metadata } from "next";

import { AuthLayout } from "@/components/auth/auth-layout";
import { ForgotPasswordForm } from "@/components/auth/auth-forms";

export const metadata: Metadata = {
  title: "Reset your password",
  description: "Reset your Findora Spaces password with a one-time code sent by SMS or email.",
};

export default function ForgotPasswordPage() {
  return (
    <AuthLayout
      eyebrow="Account recovery"
      title="Reset your password"
      description="We will send a one-time code to the phone number or email saved on your Findora account."
      footer="Never share your reset code. Findora staff will never ask you for it."
    >
      <ForgotPasswordForm />
    </AuthLayout>
  );
}
