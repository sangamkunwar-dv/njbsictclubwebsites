import { createFileRoute, useNavigate, useSearch } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { z } from "zod";
import { Github, User, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { toast } from "sonner";
import { useAuth, generateMemberId, setPendingGlobalRole, type UserRole } from "@/components/auth-provider";
import { Logo } from "@/components/logo";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>) => ({ redirect: (s.redirect as string) || "/" }),
  component: AuthPage,
});

type JoinAs = Exclude<UserRole, "admin">;

function AuthPage() {
  const nav = useNavigate();
  const { user } = useAuth();
  const { redirect } = useSearch({ from: "/auth" });
  const [joinAs, setJoinAs] = useState<JoinAs>("visitor");

  useEffect(() => { if (user) nav({ to: redirect as string }); }, [user, redirect, nav]);

  const oauthGoogle = async () => {
    setPendingGlobalRole(joinAs);
    const result = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin });
    if (result.error) toast.error("Google sign-in failed");
  };

  const oauthGitHub = async () => {
    setPendingGlobalRole(joinAs);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "github",
      options: { redirectTo: window.location.origin },
    });
    if (error) {
      toast.error("GitHub sign-in isn't enabled yet. An admin needs to configure the GitHub provider.");
    }
  };

  return (
    <div className="min-h-[calc(100vh-8rem)] flex items-center justify-center px-4 py-16 bg-hero">
      <Card className="w-full max-w-md p-8 border-border/50 shadow-elegant glass">
        <div className="flex justify-center mb-6">
          <Logo showText={false} className="scale-125" />
        </div>
        <h1 className="text-2xl font-bold font-display text-center">Welcome to ICT Club</h1>
        <p className="text-sm text-muted-foreground text-center mt-1 mb-6">
          Sign in to RSVP for events and join the community.
        </p>

        <div className="mb-6">
          <Label className="mb-2 block text-xs uppercase tracking-wider text-muted-foreground">I'm joining as</Label>
          <div className="grid grid-cols-2 gap-2">
            <RoleChip active={joinAs === "visitor"} onClick={() => setJoinAs("visitor")} icon={<User className="h-4 w-4" />} label="Visitor" hint="Browse & RSVP" />
            <RoleChip active={joinAs === "member"} onClick={() => setJoinAs("member")} icon={<Users className="h-4 w-4" />} label="Member" hint="Get NJBs ID + QR" />
          </div>
          <p className="mt-2 text-[10px] text-muted-foreground text-center">
            Applies to Email, Google &amp; GitHub sign-up.
          </p>
        </div>

        <Tabs defaultValue="signin">
          <TabsList className="grid grid-cols-2 w-full">
            <TabsTrigger value="signin">Sign in</TabsTrigger>
            <TabsTrigger value="signup">Sign up</TabsTrigger>
          </TabsList>
          <TabsContent value="signin"><SignInForm /></TabsContent>
          <TabsContent value="signup"><SignUpForm role={joinAs} /></TabsContent>
        </Tabs>

        <div className="relative my-6">
          <div className="absolute inset-0 flex items-center"><span className="w-full border-t border-border" /></div>
          <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-card px-2 text-muted-foreground">or continue with</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" onClick={oauthGoogle} className="w-full">
            <GoogleIcon /> Google
          </Button>
          <Button variant="outline" onClick={oauthGitHub} className="w-full">
            <Github className="h-4 w-4 mr-2" /> GitHub
          </Button>
        </div>

        <p className="text-[11px] text-muted-foreground text-center mt-6">
          By continuing you agree to our Terms and Privacy Policy.
        </p>
      </Card>
    </div>
  );
}

function RoleChip({ active, onClick, icon, label, hint }: { active: boolean; onClick: () => void; icon: React.ReactNode; label: string; hint: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex flex-col items-center gap-1 rounded-lg border p-2.5 text-xs font-medium transition-all",
        active
          ? "border-primary bg-primary/10 text-primary shadow-elegant"
          : "border-border text-muted-foreground hover:border-primary/50",
      )}
    >
      {icon}
      {label}
      <span className="text-[10px] font-normal text-muted-foreground">{hint}</span>
    </button>
  );
}

const signInSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(6).max(100),
});

function SignInForm() {
  const [form, setForm] = useState({ email: "", password: "" });
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = signInSchema.safeParse(form);
    if (!r.success) { toast.error(r.error.issues[0].message); return; }
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword(r.data);
    setLoading(false);
    if (error) toast.error(error.message);
    else toast.success("Welcome back!");
  };

  return (
    <form onSubmit={submit} className="space-y-4 mt-4">
      <div>
        <Label>Email</Label>
        <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
      </div>
      <div>
        <Label>Password</Label>
        <Input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
      </div>
      <Button type="submit" disabled={loading} className="w-full bg-gradient-primary">
        {loading ? "Signing in..." : "Sign in"}
      </Button>
    </form>
  );
}

const signUpSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email(),
  password: z.string().min(6).max(100),
});

function SignUpForm({ role }: { role: JoinAs }) {
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = signUpSchema.safeParse(form);
    if (!r.success) { toast.error(r.error.issues[0].message); return; }
    setLoading(true);

    const emailKey = r.data.email.toLowerCase();
    localStorage.setItem(`ict-pending-role-${emailKey}`, role);
    if (role === "member") {
      localStorage.setItem(`ict-pending-memberid-${emailKey}`, generateMemberId());
    }

    const { error } = await supabase.auth.signUp({
      email: r.data.email,
      password: r.data.password,
      options: { emailRedirectTo: window.location.origin, data: { full_name: r.data.name } },
    });
    setLoading(false);
    if (error) toast.error(error.message);
    else toast.success(role === "member" ? "Member account created! Your QR code is ready in your profile." : "Account created!");
  };

  return (
    <form onSubmit={submit} className="space-y-4 mt-4">
      <div>
        <Label>Full name</Label>
        <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
      </div>
      <div>
        <Label>Email</Label>
        <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
      </div>
      <div>
        <Label>Password</Label>
        <Input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required minLength={6} />
      </div>
      <Button type="submit" disabled={loading} className="w-full bg-gradient-primary">
        {loading ? "Creating..." : `Create ${role} account`}
      </Button>
    </form>
  );
}

function GoogleIcon() {
  return (
    <svg className="h-4 w-4 mr-2" viewBox="0 0 24 24">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
    </svg>
  );
}
