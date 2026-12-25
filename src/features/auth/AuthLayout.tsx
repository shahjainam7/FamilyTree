import { BrandLogo } from "@/components/common/BrandLogo";

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}

export function AuthLayout({ title, subtitle, children }: AuthLayoutProps) {
  return (
    <div className="grid min-h-screen w-full bg-background lg:grid-cols-12">
      {/* Left: Form panel */}
      <div className="flex flex-col justify-between px-6 py-8 sm:px-10 lg:col-span-6 lg:px-16 xl:col-span-5">
        <BrandLogo />

        <div className="mx-auto my-10 w-full max-w-md">
          <h1 className="font-serif text-3xl font-semibold tracking-tight text-foreground sm:text-[2.1rem]">
            {title}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {subtitle}
          </p>

          <div className="mt-7">{children}</div>
        </div>

        <p className="text-xs text-muted-foreground">
          © {new Date().getFullYear()} FamilyRoots · Preserve every generation.
        </p>
      </div>

      {/* Right: Heritage brand panel */}
      <div className="relative hidden overflow-hidden bg-forest p-12 text-ivory lg:col-span-6 lg:flex lg:flex-col lg:justify-between xl:col-span-7">
        <svg
          className="pointer-events-none absolute -bottom-10 -right-12 h-[440px] w-[500px] stroke-gold/15"
          viewBox="0 0 400 360"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M210 350V180M210 235L125 160M210 210L295 140M125 160L75 100M125 160L160 88M295 140L252 74M295 140L342 96M75 100L48 64M160 88L142 46M252 74L235 34M342 96L368 58"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <circle cx="48" cy="58" r="10" strokeWidth="2" />
          <circle cx="142" cy="40" r="9" strokeWidth="2" />
          <circle cx="235" cy="28" r="11" strokeWidth="2" />
          <circle cx="368" cy="52" r="9" strokeWidth="2" />
          <circle cx="125" cy="160" r="6" fill="#D6B98C" fillOpacity="0.25" />
          <circle cx="295" cy="140" r="6" fill="#D6B98C" fillOpacity="0.25" />
          <circle cx="210" cy="180" r="7" fill="#D6B98C" fillOpacity="0.3" />
        </svg>

        <div className="relative">
          <span className="inline-flex items-center rounded-full border border-gold/30 bg-gold/10 px-3 py-1 text-xs font-medium text-gold">
            Collaborative Family Archive
          </span>
        </div>

        <div className="relative max-w-lg space-y-6">
          <blockquote className="font-serif text-3xl font-medium leading-snug text-ivory">
            &ldquo;A family tree is not just a record of names—it is the living
            story of where we came from.&rdquo;
          </blockquote>
          <p className="text-sm leading-relaxed text-ivory/75">
            Organize multiple family branches, preserve portraits and stories,
            map generations automatically, and invite relatives to collaborate
            with fine-grained permissions.
          </p>

          <div className="grid grid-cols-3 gap-4 border-t border-ivory/15 pt-6 text-left">
            <div>
              <p className="font-serif text-xl font-semibold text-gold">
                Multi-tree
              </p>
              <p className="mt-0.5 text-xs text-ivory/70">
                Dedicated workspaces per branch
              </p>
            </div>
            <div>
              <p className="font-serif text-xl font-semibold text-gold">
                Timeline
              </p>
              <p className="mt-0.5 text-xs text-ivory/70">
                Chronological family milestones
              </p>
            </div>
            <div>
              <p className="font-serif text-xl font-semibold text-gold">
                Private
              </p>
              <p className="mt-0.5 text-xs text-ivory/70">
                Role-based collaborator access
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
