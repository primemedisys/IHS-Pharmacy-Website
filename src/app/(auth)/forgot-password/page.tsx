import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import type { Metadata } from "next";
import { EmailOtpResetForm } from "@/features/auth/EmailOtpResetForm";

export const metadata: Metadata = { title: "Forgot Password" };

export default function ForgotPasswordPage() {
  return (
    <Stack spacing={3}>
      <Stack spacing={0.5}>
        <Typography variant="h5" component="h1" sx={{ fontWeight: 700 }}>
          Forgot Password?
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Enter your registered email and we&apos;ll send you a 6-digit verification code.
        </Typography>
      </Stack>
      <EmailOtpResetForm />
    </Stack>
  );
}
