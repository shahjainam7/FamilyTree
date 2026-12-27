import * as React from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Eye, EyeOff, Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { USE_MOCK_API } from "@/services/api-client";
import { authService } from "@/services/auth.service";
import { invitationsService } from "@/services/invitations.service";
import { familyKeys } from "@/hooks/useFamilies";
import { invitationKeys } from "@/hooks/useInvitations";
import { useAuth } from "./AuthContext";
import { AuthLayout } from "./AuthLayout";

const loginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
  password: z.string().min(6, "Password must be at least 6 characters."),
  rememberMe: z.boolean(),
});

const resetSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
});

type LoginFormValues = z.infer<typeof loginSchema>;
type ResetFormValues = z.infer<typeof resetSchema>;

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const prefillEmail = searchParams.get("email") ?? "";
  const inviteId = searchParams.get("invite") ?? "";
  const from =
    (location.state as { from?: { pathname?: string } } | null)?.from
      ?.pathname ?? "/";

  const [showPassword, setShowPassword] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [resetOpen, setResetOpen] = React.useState(false);
  const [resetSubmitting, setResetSubmitting] = React.useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: prefillEmail,
      password: "",
      rememberMe: true,
    },
  });

  const resetForm = useForm<ResetFormValues>({
    resolver: zodResolver(resetSchema),
    defaultValues: { email: "" },
  });

  const onSubmit = async (values: LoginFormValues) => {
    setFormError(null);
    try {
      await login(values);

      if (inviteId) {
        try {
          const accepted = await invitationsService.accept(inviteId);
          await Promise.all([
            queryClient.invalidateQueries({ queryKey: familyKeys.all }),
            queryClient.invalidateQueries({ queryKey: familyKeys.dashboard }),
            queryClient.invalidateQueries({ queryKey: invitationKeys.all }),
          ]);
          toast.success(`Invitation accepted — welcome to ${accepted.familyName}`);
          navigate(`/families/${accepted.familyId}`, { replace: true });
          return;
        } catch (inviteErr) {
          toast.error("Signed in, but could not accept invitation", {
            description:
              inviteErr instanceof Error ? inviteErr.message : undefined,
          });
        }
      }

      toast.success("Welcome back to FamilyRoots");
      navigate(from, { replace: true });
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : "Unable to sign in right now."
      );
    }
  };

  const handleFillDemo = () => {
    setValue("email", authService.demoCredentials.email, {
      shouldValidate: true,
    });
    setValue("password", authService.demoCredentials.password, {
      shouldValidate: true,
    });
    setFormError(null);
  };

  const onResetSubmit = async (values: ResetFormValues) => {
    setResetSubmitting(true);
    try {
      await authService.requestPasswordReset(values.email);
      toast.success("Password reset link queued", {
        description: USE_MOCK_API
          ? `Demo mode: no email was sent to ${values.email}.`
          : `If an account exists for ${values.email}, you'll receive instructions shortly.`,
      });
      setResetOpen(false);
      resetForm.reset();
    } catch (error) {
      toast.error("Could not request reset", {
        description: error instanceof Error ? error.message : "Please try again.",
      });
    } finally {
      setResetSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to continue exploring your family trees, stories, and milestones."
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {formError && (
          <div
            role="alert"
            className="rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs font-medium text-destructive"
          >
            {formError}
          </div>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="login-email">Email address</Label>
          <Input
            id="login-email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            aria-invalid={Boolean(errors.email)}
            {...register("email")}
          />
          {errors.email && (
            <p className="text-xs font-medium text-destructive">
              {errors.email.message}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="login-password">Password</Label>
            <button
              type="button"
              onClick={() => setResetOpen(true)}
              className="text-xs font-medium text-forest hover:underline"
            >
              Forgot password?
            </button>
          </div>
          <div className="relative">
            <Input
              id="login-password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder="Enter your password"
              className="pr-10"
              aria-invalid={Boolean(errors.password)}
              {...register("password")}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground hover:text-foreground"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
          {errors.password && (
            <p className="text-xs font-medium text-destructive">
              {errors.password.message}
            </p>
          )}
        </div>

        <div className="flex items-center justify-between pt-0.5">
          <Checkbox label="Remember me" {...register("rememberMe")} />
        </div>

        <Button type="submit" className="w-full" size="lg" disabled={isSubmitting}>
          {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
          Sign In
        </Button>

        {USE_MOCK_API && (
          <div className="rounded-xl border border-gold/40 bg-gold-soft/45 p-3.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="font-semibold text-[#5f4722]">Demo Workspace</p>
                <p className="mt-0.5 text-[#5f4722]/80">
                  {authService.demoCredentials.email} ·{" "}
                  {authService.demoCredentials.password}
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleFillDemo}
                className="shrink-0 border-gold/60 bg-card text-charcoal hover:bg-gold-soft"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#8f7040]" />
                Fill
              </Button>
            </div>
          </div>
        )}
      </form>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        New to FamilyRoots?{" "}
        <Link
          to="/register"
          className="font-semibold text-forest hover:underline"
        >
          Create an account
        </Link>
      </p>

      {/* Forgot password dialog */}
      <Dialog open={resetOpen} onOpenChange={setResetOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Reset your password</DialogTitle>
            <DialogDescription>
              Enter the email linked to your account and we&apos;ll send reset
              instructions.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={resetForm.handleSubmit(onResetSubmit)}
            className="space-y-4"
            noValidate
          >
            <div className="space-y-1.5">
              <Label htmlFor="reset-email">Email address</Label>
              <Input
                id="reset-email"
                type="email"
                placeholder="you@example.com"
                {...resetForm.register("email")}
              />
              {resetForm.formState.errors.email && (
                <p className="text-xs font-medium text-destructive">
                  {resetForm.formState.errors.email.message}
                </p>
              )}
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setResetOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={resetSubmitting}>
                {resetSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                Send Reset Link
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </AuthLayout>
  );
}
