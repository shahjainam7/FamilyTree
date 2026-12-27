import * as React from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  LogIn,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";
import { AuthLayout } from "@/features/auth/AuthLayout";
import { useAuth } from "@/features/auth/AuthContext";
import { Button } from "@/components/ui/button";
import { RoleBadge } from "@/components/common/RoleBadge";
import { familyKeys } from "@/hooks/useFamilies";
import { invitationKeys } from "@/hooks/useInvitations";
import {
  invitationsService,
  type InvitationInfo,
} from "@/services/invitations.service";

export function AcceptInvitationPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, isAuthenticated, logout } = useAuth();

  const invitationId = searchParams.get("id") ?? "";
  const queryEmail = searchParams.get("email") ?? "";

  const [info, setInfo] = React.useState<InvitationInfo | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [accepting, setAccepting] = React.useState(false);

  React.useEffect(() => {
    if (!invitationId) {
      setError("Invalid invitation link (missing invitation ID).");
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    invitationsService
      .getInfo(invitationId)
      .then((data) => {
        if (!cancelled) {
          setInfo(data);
          setError(null);
        }
      })
      .catch((err: Error) => {
        if (!cancelled) {
          setError(err.message || "Invitation could not be found.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [invitationId]);

  const handleAccept = async () => {
    if (!info) return;
    setAccepting(true);
    setError(null);
    try {
      await invitationsService.accept(info.id);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: familyKeys.all }),
        queryClient.invalidateQueries({ queryKey: familyKeys.dashboard }),
        queryClient.invalidateQueries({ queryKey: invitationKeys.all }),
      ]);
      toast.success(`Joined "${info.familyName}"`, {
        description: `You now have ${info.role} access.`,
      });
      navigate(`/families/${info.familyId}`, { replace: true });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not accept invitation."
      );
    } finally {
      setAccepting(false);
    }
  };

  const targetEmail = info?.email ?? queryEmail;
  const emailMatches =
    Boolean(user) &&
    Boolean(info) &&
    user!.email.trim().toLowerCase() === info!.email.trim().toLowerCase();

  const registerHref = `/register?email=${encodeURIComponent(targetEmail)}&invite=${encodeURIComponent(invitationId)}`;
  const loginHref = `/login?email=${encodeURIComponent(targetEmail)}&invite=${encodeURIComponent(invitationId)}`;

  return (
    <AuthLayout
      title="Family Invitation"
      subtitle="Join your family workspace to collaborate on relatives, trees, and memories."
    >
      {loading ? (
        <div className="flex items-center gap-2.5 rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin text-forest" />
          Loading invitation details...
        </div>
      ) : error && !info ? (
        <div className="space-y-4 rounded-xl border border-destructive/30 bg-destructive/10 p-5 text-sm text-destructive">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <p>{error}</p>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link to="/login">Go to Sign In</Link>
          </Button>
        </div>
      ) : info ? (
        <div className="space-y-5">
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs font-medium text-destructive"
            >
              {error}
            </div>
          )}

          <div className="space-y-3 rounded-xl border border-border bg-card p-5 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Invited To
              </p>
              <RoleBadge role={info.role} />
            </div>
            <h2 className="font-serif text-2xl font-semibold text-foreground">
              {info.familyName}
            </h2>
            <p className="text-sm text-muted-foreground">
              <span className="font-medium text-foreground">
                {info.invitedBy}
              </span>{" "}
              invited{" "}
              <span className="font-medium text-foreground">{info.email}</span>{" "}
              to collaborate as a <span className="capitalize">{info.role}</span>.
            </p>
          </div>

          {info.status === "accepted" && !isAuthenticated ? (
            <div className="space-y-4 rounded-xl border border-sage/50 bg-sage-soft/50 p-4 text-sm text-forest">
              <p className="flex items-center gap-2 font-medium">
                <CheckCircle2 className="h-4 w-4" />
                This invitation has already been accepted.
              </p>
              <Button asChild className="w-full">
                <Link to={loginHref}>
                  <LogIn className="h-4 w-4" />
                  Sign In to Open Family Tree
                </Link>
              </Button>
            </div>
          ) : isAuthenticated && emailMatches ? (
            <div className="space-y-3">
              <Button
                className="w-full"
                size="lg"
                onClick={handleAccept}
                disabled={accepting}
              >
                {accepting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-4 w-4" />
                )}
                Accept &amp; Open Family Tree
              </Button>
            </div>
          ) : isAuthenticated && !emailMatches ? (
            <div className="space-y-3 rounded-xl border border-gold/50 bg-gold-soft/45 p-4 text-xs text-[#5f4722]">
              <p>
                You&apos;re currently signed in as{" "}
                <strong>{user?.email}</strong>, but this invitation is for{" "}
                <strong>{info.email}</strong>.
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  logout();
                }}
              >
                Switch Account
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              {info.accountExists ? (
                <>
                  <Button asChild className="w-full" size="lg">
                    <Link to={loginHref}>
                      <LogIn className="h-4 w-4" />
                      Sign In &amp; Accept Invitation
                    </Link>
                  </Button>
                  <Button asChild variant="outline" className="w-full">
                    <Link to={registerHref}>
                      <UserPlus className="h-4 w-4" />
                      Create a New Account
                    </Link>
                  </Button>
                </>
              ) : (
                <>
                  <Button asChild className="w-full" size="lg">
                    <Link to={registerHref}>
                      <UserPlus className="h-4 w-4" />
                      Create Account &amp; Join Tree
                    </Link>
                  </Button>
                  <Button asChild variant="outline" className="w-full">
                    <Link to={loginHref}>
                      <LogIn className="h-4 w-4" />
                      Already have an account? Sign In
                    </Link>
                  </Button>
                </>
              )}
            </div>
          )}
        </div>
      ) : null}
    </AuthLayout>
  );
}
