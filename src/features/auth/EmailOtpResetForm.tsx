"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Link from "@mui/material/Link";
import Stack from "@mui/material/Stack";
import Step from "@mui/material/Step";
import StepLabel from "@mui/material/StepLabel";
import Stepper from "@mui/material/Stepper";
import Typography from "@mui/material/Typography";
import { useMutation } from "@tanstack/react-query";
import NextLink from "next/link";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { FormContainer } from "@/components/forms/FormContainer";
import { RHFTextField } from "@/components/forms/RHFTextField";
import { ROUTES } from "@/constants/routes";
import apiClient from "@/utils/apiClient";
import { getApiErrorMessage } from "@/utils/apiError";

const message = (error: unknown) => getApiErrorMessage(error, "Something went wrong. Please try again.");
import { PasswordFields } from "./PasswordFields";
import { emailOnlySchema, passwordPairSchema } from "./recoverySchemas";

type Stage = "email" | "code" | "password" | "done";
const STEPS: Stage[] = ["email", "code", "password"];
/** Matches the backend's PASSWORD_OTP_RESEND_SECONDS default. */
const RESEND_SECONDS = 60;
const codeSchema = z.object({ otp: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code") });

/**
 * Forgot password: registered email → 6-digit code → new password.
 *
 * The first step answers the same way whether or not the account exists, so the
 * copy says "if". A mail server problem is shown as an error, never as "sent".
 */
export function EmailOtpResetForm() {
  const [stage, setStage] = useState<Stage>("email");
  const [email, setEmail] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [sendError, setSendError] = useState<string | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = window.setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => window.clearTimeout(t);
  }, [cooldown]);

  const emailForm = useForm<z.infer<typeof emailOnlySchema>>({ resolver: zodResolver(emailOnlySchema), defaultValues: { email: "" } });
  const codeForm = useForm<z.infer<typeof codeSchema>>({ resolver: zodResolver(codeSchema), defaultValues: { otp: "" } });
  const passwordForm = useForm<z.infer<typeof passwordPairSchema>>({
    resolver: zodResolver(passwordPairSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  const requestCode = useMutation({
    mutationFn: (address: string) => apiClient.post("/auth/forgot-password/otp", { email: address, audience: "pharmacy" }),
    onMutate: () => setSendError(null),
    onSuccess: (_, address) => {
      setEmail(address);
      setStage("code");
      setCooldown(RESEND_SECONDS);
      codeForm.reset({ otp: "" });
    },
    onError: (error) => setSendError(message(error)),
  });

  const verifyCode = useMutation({
    mutationFn: async (otp: string) => {
      const { data } = await apiClient.post("/auth/forgot-password/otp/verify", { email, otp, audience: "pharmacy" });
      return data.data.resetToken as string;
    },
    onSuccess: (token) => {
      setResetToken(token);
      setStage("password");
    },
    onError: (error) => codeForm.setError("otp", { message: message(error) }),
  });

  const resetPassword = useMutation({
    mutationFn: (password: string) =>
      apiClient.post("/auth/reset-password", { token: resetToken, password, audience: "pharmacy" }),
    onSuccess: () => setStage("done"),
    onError: (error) => passwordForm.setError("password", { message: message(error) }),
  });

  if (stage === "done") {
    return (
      <Stack spacing={2}>
        <Alert severity="success" variant="outlined">
          Your password has been updated. For your security, you&apos;ve been signed out on every device.
        </Alert>
        <Button component={NextLink} href={ROUTES.LOGIN} variant="contained" size="large" fullWidth>
          Sign in with your new password
        </Button>
      </Stack>
    );
  }

  return (
    <Stack spacing={2.5}>
      <Stepper activeStep={STEPS.indexOf(stage)} alternativeLabel sx={{ "& .MuiStepLabel-label": { fontSize: 12 } }}>
        <Step><StepLabel>Email</StepLabel></Step>
        <Step><StepLabel>Verify code</StepLabel></Step>
        <Step><StepLabel>New password</StepLabel></Step>
      </Stepper>

      {sendError && (
        <Alert severity="error" variant="outlined">
          {sendError}
        </Alert>
      )}

      {stage === "email" && (
        <FormContainer methods={emailForm} onSubmit={(v) => requestCode.mutate(v.email.trim().toLowerCase())}>
          <Stack spacing={2}>
            <RHFTextField<z.infer<typeof emailOnlySchema>>
              name="email"
              label="Registered email"
              type="email"
              autoComplete="email"
              autoFocus
              fullWidth
            />
            <Button type="submit" size="large" variant="contained" loading={requestCode.isPending} fullWidth>
              Continue
            </Button>
          </Stack>
        </FormContainer>
      )}

      {stage === "code" && (
        <FormContainer methods={codeForm} onSubmit={(v) => verifyCode.mutate(v.otp)}>
          <Stack spacing={2}>
            <Typography variant="body2" color="text.secondary">
              If {email} belongs to a pharmacy account, we&apos;ve sent a 6-digit code to it. The code expires in 5
              minutes.
            </Typography>
            <RHFTextField<z.infer<typeof codeSchema>>
              name="otp"
              label="Verification code"
              autoComplete="one-time-code"
              autoFocus
              fullWidth
              slotProps={{ htmlInput: { maxLength: 6, inputMode: "numeric", style: { letterSpacing: "0.4em", fontWeight: 700 } } }}
            />
            <Button type="submit" size="large" variant="contained" loading={verifyCode.isPending} fullWidth>
              Verify code
            </Button>
            <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center" }}>
              <Link component="button" type="button" variant="body2" onClick={() => setStage("email")}>
                Change email
              </Link>
              <Button size="small" disabled={cooldown > 0 || requestCode.isPending} onClick={() => requestCode.mutate(email)}>
                {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend code"}
              </Button>
            </Stack>
          </Stack>
        </FormContainer>
      )}

      {stage === "password" && (
        <FormContainer methods={passwordForm} onSubmit={(v) => resetPassword.mutate(v.password)}>
          <Stack spacing={2}>
            <PasswordFields />
            <Button type="submit" size="large" variant="contained" loading={resetPassword.isPending} fullWidth>
              Update password
            </Button>
          </Stack>
        </FormContainer>
      )}

      <Typography variant="body2" color="text.secondary" sx={{ textAlign: "center" }}>
        <Link component={NextLink} href="/account-recovery">
          Unable to access your email? Request Admin Assistance
        </Link>
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ textAlign: "center" }}>
        <Link component={NextLink} href={ROUTES.LOGIN}>
          Back to Login
        </Link>
      </Typography>
    </Stack>
  );
}
