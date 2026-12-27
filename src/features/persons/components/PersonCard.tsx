import { Link } from "react-router-dom";
import { Briefcase, Calendar, MapPin, MoreVertical, Pencil, Trash2, UserRound } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatLifespan, getInitials } from "@/lib/formatters";
import type { Person } from "@/types";

interface PersonCardProps {
  person: Person;
  onEdit?: (person: Person) => void;
  onDelete?: (person: Person) => void;
}

export function PersonCard({ person, onEdit, onDelete }: PersonCardProps) {
  const profileUrl = `/families/${person.familyId}/persons/${person.id}`;

  return (
    <Card className="group flex flex-col p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-sage/70 hover:shadow-[0_6px_20px_-10px_rgba(35,61,53,0.14)]">
      <div className="flex items-start gap-3.5">
        <Link to={profileUrl} className="shrink-0">
          <Avatar className="h-14 w-14 border-2 border-gold/40">
            {person.photoUrl && (
              <AvatarImage src={person.photoUrl} alt={person.fullName} />
            )}
            <AvatarFallback className="bg-sage-soft text-sm font-semibold text-forest">
              {getInitials(person.fullName)}
            </AvatarFallback>
          </Avatar>
        </Link>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <Link
              to={profileUrl}
              className="truncate font-serif text-base font-semibold text-foreground transition-colors group-hover:text-forest"
            >
              {person.fullName}
            </Link>

            {(onEdit || onDelete) && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    aria-label={`Actions for ${person.fullName}`}
                    className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <MoreVertical className="h-4 w-4" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem asChild>
                    <Link to={profileUrl}>
                      <UserRound className="text-muted-foreground" />
                      View Profile
                    </Link>
                  </DropdownMenuItem>
                  {onEdit && (
                    <DropdownMenuItem onSelect={() => onEdit(person)}>
                      <Pencil className="text-muted-foreground" />
                      Edit Details
                    </DropdownMenuItem>
                  )}
                  {onDelete && (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        onSelect={() => onDelete(person)}
                        className="text-destructive focus:bg-destructive/10 focus:text-destructive"
                      >
                        <Trash2 />
                        Remove Member
                      </DropdownMenuItem>
                    </>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>

          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            <Badge variant="secondary" className="text-[11px] px-2 py-0">
              Gen {person.generation}
            </Badge>
            {(person.isDeceased || person.deathDate || person.deathTithi) && (
              <Badge variant="outline" className="text-[11px] px-2 py-0">
                Memorial
              </Badge>
            )}
          </div>
        </div>
      </div>

      <div className="mt-3.5 space-y-1.5 border-t border-border/70 pt-3 text-xs text-muted-foreground">
        <p className="flex items-center gap-2">
          <Calendar className="h-3.5 w-3.5 shrink-0 text-sage" />
          <span>
            {formatLifespan(person.birthDate, person.deathDate, person.isDeceased)}
          </span>
        </p>
        {person.occupation && (
          <p className="flex items-center gap-2 truncate">
            <Briefcase className="h-3.5 w-3.5 shrink-0 text-sage" />
            <span className="truncate">{person.occupation}</span>
          </p>
        )}
        {person.birthplace && (
          <p className="flex items-center gap-2 truncate">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-sage" />
            <span className="truncate">{person.birthplace}</span>
          </p>
        )}
      </div>
    </Card>
  );
}
