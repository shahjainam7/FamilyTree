import * as React from "react";
import { useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Bell,
  FolderTree,
  ImagePlus,
  Loader2,
  Lock,
  LogOut,
  Save,
  Shield,
  Trash2,
  User as UserIcon,
} from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/features/auth/AuthContext";
import { useFamilies } from "@/hooks/useFamilies";
import { getInitials } from "@/lib/formatters";

const PREFS_STORAGE_KEY = "familyroots_user_preferences_v1";

interface UserPreferences {
  defaultFamilyId: string;
  showMemorialBadges: boolean;
  autoFitTree: boolean;
  privateLivingProfiles: boolean;
  allowEditorInvites: boolean;
  birthdayReminders: boolean;
  invitationAlerts: boolean;
  weeklyDigest: boolean;
}

const DEFAULT_PREFS: UserPreferences = {
  defaultFamilyId: "",
  showMemorialBadges: true,
  autoFitTree: true,
  privateLivingProfiles: true,
  allowEditorInvites: false,
  birthdayReminders: true,
  invitationAlerts: true,
  weeklyDigest: false,
};

function loadPreferences(): UserPreferences {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    return { ...DEFAULT_PREFS, ...(JSON.parse(raw) as Partial<UserPreferences>) };
  } catch {
    return DEFAULT_PREFS;
  }
}

const profileSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters.")
    .max(80, "Name is too long."),
  title: z.string().trim().max(80, "Title is too long.").optional(),
});

const passwordSchema = z
  .object({
    currentPassword: z.string().min(6, "Enter your current password."),
    newPassword: z
      .string()
      .min(8, "New password must be at least 8 characters."),
    confirmPassword: z.string(),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

type ProfileFormValues = z.infer<typeof profileSchema>;
type PasswordFormValues = z.infer<typeof passwordSchema>;

export function SettingsPage() {
  const { user, updateUser, logout } = useAuth();
  const navigate = useNavigate();
  const { data: families = [] } = useFamilies();

  const [prefs, setPrefs] = React.useState<UserPreferences>(loadPreferences);
  const avatarInputRef = React.useRef<HTMLInputElement | null>(null);
  const [avatarPreview, setAvatarPreview] = React.useState<string | undefined>(
    user?.avatarUrl
  );
  const [avatarError, setAvatarError] = React.useState<string | null>(null);
  const [savingProfile, setSavingProfile] = React.useState(false);

  const profileForm = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      fullName: user?.fullName ?? "",
      title: user?.title ?? "",
    },
  });

  const passwordForm = useForm<PasswordFormValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    },
  });

  React.useEffect(() => {
    profileForm.reset({
      fullName: user?.fullName ?? "",
      title: user?.title ?? "",
    });
    setAvatarPreview(user?.avatarUrl);
    setAvatarError(null);
  }, [user, profileForm]);

  const updatePref = <K extends keyof UserPreferences>(
    key: K,
    value: UserPreferences[K]
  ) => {
    setPrefs((prev) => {
      const next = { ...prev, [key]: value };
      localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(next));
      return next;
    });
    toast.success("Preference saved");
  };

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setAvatarError(null);
    if (!file.type.startsWith("image/")) {
      setAvatarError("Please choose a valid PNG, JPG, or WebP image.");
      e.target.value = "";
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setAvatarError("Profile photo must be smaller than 2 MB.");
      e.target.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onload = () => setAvatarPreview(String(reader.result));
    reader.onerror = () => setAvatarError("Could not read the selected image.");
    reader.readAsDataURL(file);
  };

  const handleSaveProfile = async (values: ProfileFormValues) => {
    if (avatarError) return;
    setSavingProfile(true);
    try {
      await updateUser({
        fullName: values.fullName,
        title: values.title || undefined,
        avatarUrl: avatarPreview ?? "",
      });
      toast.success("Profile updated", {
        description: "Your display details and photo have been saved.",
      });
    } catch (error) {
      toast.error("Could not update profile", {
        description:
          error instanceof Error ? error.message : "Please try again.",
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async () => {
    await new Promise((r) => setTimeout(r, 250));
    passwordForm.reset();
    toast.success("Password update validated", {
      description:
        "In mock mode, password persistence will activate once connected to FastAPI.",
    });
  };

  const handleSignOut = () => {
    logout();
    toast.success("Signed out safely");
    navigate("/login", { replace: true });
  };

  return (
    <div className="space-y-6">
      <p className="text-sm text-muted-foreground">
        Manage your personal profile, account security, family workspace
        defaults, privacy rules, and notification preferences.
      </p>

      <Tabs defaultValue="profile">
        <TabsList>
          <TabsTrigger value="profile">
            <UserIcon className="h-3.5 w-3.5" />
            Profile
          </TabsTrigger>
          <TabsTrigger value="account">
            <Lock className="h-3.5 w-3.5" />
            Account
          </TabsTrigger>
          <TabsTrigger value="tree">
            <FolderTree className="h-3.5 w-3.5" />
            Family Tree
          </TabsTrigger>
          <TabsTrigger value="privacy">
            <Shield className="h-3.5 w-3.5" />
            Privacy
          </TabsTrigger>
          <TabsTrigger value="notifications">
            <Bell className="h-3.5 w-3.5" />
            Notifications
          </TabsTrigger>
        </TabsList>

        {/* Profile Tab */}
        <TabsContent value="profile">
          <Card className="max-w-2xl">
            <CardHeader>
              <CardTitle>User Profile</CardTitle>
              <CardDescription>
                Update how your name and role appear across family workspaces.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={profileForm.handleSubmit(handleSaveProfile)}
                className="space-y-5"
                noValidate
              >
                <div className="flex flex-col gap-4 rounded-xl border border-border bg-ivory/70 p-4 sm:flex-row sm:items-center">
                  <Avatar className="h-16 w-16 shrink-0 border-2 border-gold/50">
                    {avatarPreview && (
                      <AvatarImage
                        src={avatarPreview}
                        alt={user?.fullName ?? "Account avatar"}
                      />
                    )}
                    <AvatarFallback className="bg-forest text-base text-ivory">
                      {getInitials(user?.fullName ?? "User")}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1 space-y-2">
                    <div>
                      <p className="font-serif text-lg font-semibold text-foreground">
                        {user?.fullName}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {user?.email} · PNG, JPG, or WebP up to 2 MB
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        ref={avatarInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={handleAvatarChange}
                        className="sr-only"
                        id="account-avatar-upload"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => avatarInputRef.current?.click()}
                      >
                        <ImagePlus className="h-4 w-4" />
                        {avatarPreview ? "Change Photo" : "Upload Photo"}
                      </Button>
                      {avatarPreview && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                          onClick={() => {
                            setAvatarPreview(undefined);
                            setAvatarError(null);
                            if (avatarInputRef.current) {
                              avatarInputRef.current.value = "";
                            }
                          }}
                        >
                          <Trash2 className="h-4 w-4" />
                          Remove
                        </Button>
                      )}
                    </div>
                    {avatarError && (
                      <p className="text-xs font-medium text-destructive">
                        {avatarError}
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="settings-name">Full Name</Label>
                    <Input
                      id="settings-name"
                      aria-invalid={Boolean(profileForm.formState.errors.fullName)}
                      {...profileForm.register("fullName")}
                    />
                    {profileForm.formState.errors.fullName && (
                      <p className="text-xs font-medium text-destructive">
                        {profileForm.formState.errors.fullName.message}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="settings-title">Role / Title</Label>
                    <Input
                      id="settings-title"
                      placeholder="e.g., Family Archivist"
                      {...profileForm.register("title")}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="settings-email">Email Address</Label>
                  <Input
                    id="settings-email"
                    value={user?.email ?? ""}
                    disabled
                    className="bg-muted/60"
                  />
                  <p className="text-xs text-muted-foreground">
                    Email address changes will be enabled with FastAPI account
                    verification in Phase 5.
                  </p>
                </div>

                <Button type="submit" disabled={savingProfile}>
                  {savingProfile ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  Save Profile
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Account Tab */}
        <TabsContent value="account" className="space-y-5">
          <Card className="max-w-2xl">
            <CardHeader>
              <CardTitle>Change Password</CardTitle>
              <CardDescription>
                Choose a strong password with at least 8 characters.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={passwordForm.handleSubmit(handleChangePassword)}
                className="space-y-4"
                noValidate
              >
                <div className="space-y-1.5">
                  <Label htmlFor="pw-current">Current Password</Label>
                  <Input
                    id="pw-current"
                    type="password"
                    {...passwordForm.register("currentPassword")}
                  />
                  {passwordForm.formState.errors.currentPassword && (
                    <p className="text-xs font-medium text-destructive">
                      {passwordForm.formState.errors.currentPassword.message}
                    </p>
                  )}
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="pw-new">New Password</Label>
                    <Input
                      id="pw-new"
                      type="password"
                      {...passwordForm.register("newPassword")}
                    />
                    {passwordForm.formState.errors.newPassword && (
                      <p className="text-xs font-medium text-destructive">
                        {passwordForm.formState.errors.newPassword.message}
                      </p>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="pw-confirm">Confirm New Password</Label>
                    <Input
                      id="pw-confirm"
                      type="password"
                      {...passwordForm.register("confirmPassword")}
                    />
                    {passwordForm.formState.errors.confirmPassword && (
                      <p className="text-xs font-medium text-destructive">
                        {passwordForm.formState.errors.confirmPassword.message}
                      </p>
                    )}
                  </div>
                </div>

                <Button
                  type="submit"
                  disabled={passwordForm.formState.isSubmitting}
                >
                  {passwordForm.formState.isSubmitting && (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  )}
                  Update Password
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="max-w-2xl border-destructive/25">
            <CardHeader>
              <CardTitle className="text-base">Session</CardTitle>
              <CardDescription>
                Sign out from your FamilyRoots account on this browser.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button variant="outline" onClick={handleSignOut}>
                <LogOut className="h-4 w-4" />
                Sign Out
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Family Tree Settings Tab */}
        <TabsContent value="tree">
          <Card className="max-w-2xl">
            <CardHeader>
              <CardTitle>Family Tree Defaults</CardTitle>
              <CardDescription>
                Configure how your interactive family tree canvas behaves.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="space-y-1.5">
                <Label htmlFor="default-family">Default Family Workspace</Label>
                <Select
                  id="default-family"
                  value={prefs.defaultFamilyId}
                  onChange={(e) =>
                    updatePref("defaultFamilyId", e.target.value)
                  }
                >
                  <option value="">Most recently updated</option>
                  {families.map((fam) => (
                    <option key={fam.id} value={fam.id}>
                      {fam.name}
                    </option>
                  ))}
                </Select>
              </div>

              <ToggleRow
                id="pref-memorial"
                title="Show memorial badges"
                description="Display subtle memorial indicators on profiles and tree nodes for deceased relatives."
                checked={prefs.showMemorialBadges}
                onCheckedChange={(v) => updatePref("showMemorialBadges", v)}
              />
              <ToggleRow
                id="pref-autofit"
                title="Auto-fit tree on load"
                description="Automatically center and zoom the canvas when opening a family tree."
                checked={prefs.autoFitTree}
                onCheckedChange={(v) => updatePref("autoFitTree", v)}
              />
            </CardContent>
          </Card>
        </TabsContent>

        {/* Privacy Tab */}
        <TabsContent value="privacy">
          <Card className="max-w-2xl">
            <CardHeader>
              <CardTitle>Privacy Settings</CardTitle>
              <CardDescription>
                Control visibility for living relatives and collaboration rules.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <ToggleRow
                id="pref-living"
                title="Protect living member details"
                description="Hide full birth dates and contact notes of living relatives from Viewer accounts."
                checked={prefs.privateLivingProfiles}
                onCheckedChange={(v) => updatePref("privateLivingProfiles", v)}
              />
              <ToggleRow
                id="pref-editor-invites"
                title="Allow editors to send invites"
                description="Let trusted Editors invite new Viewer relatives without Admin approval."
                checked={prefs.allowEditorInvites}
                onCheckedChange={(v) => updatePref("allowEditorInvites", v)}
              />
            </CardContent>
          </Card>
        </TabsContent>

        {/* Notifications Tab */}
        <TabsContent value="notifications">
          <Card className="max-w-2xl">
            <CardHeader>
              <CardTitle>Notification Preferences</CardTitle>
              <CardDescription>
                Choose which family updates you&apos;d like to be notified about.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <ToggleRow
                id="pref-bday"
                title="Upcoming birthday reminders"
                description="Highlight upcoming birthdays on your dashboard and notification bell."
                checked={prefs.birthdayReminders}
                onCheckedChange={(v) => updatePref("birthdayReminders", v)}
              />
              <ToggleRow
                id="pref-invites"
                title="Invitation updates"
                description="Get notified when a relative accepts or requests an invitation."
                checked={prefs.invitationAlerts}
                onCheckedChange={(v) => updatePref("invitationAlerts", v)}
              />
              <ToggleRow
                id="pref-digest"
                title="Weekly heritage digest"
                description="Receive a summary of new stories, photos, and edits across your family trees."
                checked={prefs.weeklyDigest}
                onCheckedChange={(v) => updatePref("weeklyDigest", v)}
              />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function ToggleRow({
  id,
  title,
  description,
  checked,
  onCheckedChange,
}: {
  id: string;
  title: string;
  description: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4 border-t border-border/70 pt-4 first:border-t-0 first:pt-0">
      <div className="space-y-0.5">
        <Label htmlFor={id} className="cursor-pointer font-medium">
          {title}
        </Label>
        <p className="text-xs leading-relaxed text-muted-foreground">
          {description}
        </p>
      </div>
      <Switch
        id={id}
        checked={checked}
        onCheckedChange={onCheckedChange}
        aria-label={title}
      />
    </div>
  );
}
