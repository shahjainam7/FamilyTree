import * as React from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  Briefcase,
  Calendar,
  Camera,
  Clock3,
  Heart,
  ImagePlus,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { EmptyState } from "@/components/common/EmptyState";
import { useFamily } from "@/hooks/useFamilies";
import {
  useCreateFamilyEvent,
  useDeletePerson,
  useFamilyEvents,
  useFamilyPersons,
  useFamilyRelationships,
  usePerson,
  useRemoveRelationship,
  useUploadPersonPhoto,
} from "@/hooks/usePersons";
import {
  calculateAge,
  comparePersonsByAge,
  formatCalendarDate,
  formatLifespan,
  getInitials,
} from "@/lib/formatters";
import type { EventType, Person, Relationship } from "@/types";
import { PersonFormDialog } from "./components/PersonFormDialog";
import { DeletePersonDialog } from "./components/DeletePersonDialog";
import { AddRelationshipDialog } from "./components/AddRelationshipDialog";

const GENDER_LABELS: Record<Person["gender"], string> = {
  male: "Male",
  female: "Female",
  other: "Other",
  unspecified: "Not specified",
};

const RELATION_LABEL: Record<Relationship["type"], string> = {
  parent_child: "Parent / Child",
  adoptive_parent: "Adoptive",
  step_parent: "Step",
  spouse: "Spouse",
  former_spouse: "Former Spouse",
};

const EVENT_TYPE_LABELS: Record<EventType, string> = {
  birth: "Birth",
  marriage: "Marriage",
  graduation: "Graduation",
  anniversary: "Anniversary",
  achievement: "Achievement",
  reunion: "Family Reunion",
  memorial: "Memorial",
  custom: "Custom Event",
};

interface RelativeEntry {
  person: Person;
  relationshipId?: string;
  tag?: string;
}

export function PersonProfilePage() {
  const { familyId = "", personId = "" } = useParams<{
    familyId: string;
    personId: string;
  }>();
  const navigate = useNavigate();

  const { data: family } = useFamily(familyId);
  const { data: person, isLoading, isError, error } = usePerson(personId);
  const { data: members = [] } = useFamilyPersons(familyId);
  const { data: relationships = [] } = useFamilyRelationships(familyId);
  const { data: events = [] } = useFamilyEvents(familyId);

  const deletePerson = useDeletePerson(familyId);
  const removeRelationship = useRemoveRelationship(familyId);
  const uploadPhoto = useUploadPersonPhoto(personId, familyId);
  const createEvent = useCreateFamilyEvent(familyId);

  const [editOpen, setEditOpen] = React.useState(false);
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [addRelOpen, setAddRelOpen] = React.useState(false);

  // Photo upload modal state
  const [photoModalOpen, setPhotoModalOpen] = React.useState(false);
  const [photoFile, setPhotoFile] = React.useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = React.useState<string | null>(null);
  const [photoCaption, setPhotoCaption] = React.useState("");
  const [photoError, setPhotoError] = React.useState<string | null>(null);

  // Quick event modal state
  const [eventModalOpen, setEventModalOpen] = React.useState(false);
  const [eventTitle, setEventTitle] = React.useState("");
  const [eventType, setEventType] = React.useState<EventType>("achievement");
  const [eventDate, setEventDate] = React.useState("");
  const [eventDesc, setEventDesc] = React.useState("");
  const [eventError, setEventError] = React.useState<string | null>(null);

  const canEdit =
    !family ||
    family.role === "owner" ||
    family.role === "admin" ||
    family.role === "editor";

  // Derive parents, spouses, children, and siblings from the relationship graph
  const grouped = React.useMemo(() => {
    const map = new Map(members.map((m) => [m.id, m]));
    const parents: RelativeEntry[] = [];
    const spouses: RelativeEntry[] = [];
    const children: RelativeEntry[] = [];
    const parentIds = new Set<string>();

    for (const rel of relationships) {
      const isParentEdge =
        rel.type === "parent_child" ||
        rel.type === "adoptive_parent" ||
        rel.type === "step_parent";

      if (isParentEdge && rel.targetPersonId === personId) {
        const p = map.get(rel.sourcePersonId);
        if (p) {
          parents.push({
            person: p,
            relationshipId: rel.id,
            tag: rel.type === "parent_child" ? undefined : RELATION_LABEL[rel.type],
          });
          parentIds.add(p.id);
        }
      } else if (isParentEdge && rel.sourcePersonId === personId) {
        const p = map.get(rel.targetPersonId);
        if (p) {
          children.push({
            person: p,
            relationshipId: rel.id,
            tag: rel.type === "parent_child" ? undefined : RELATION_LABEL[rel.type],
          });
        }
      } else if (
        (rel.type === "spouse" || rel.type === "former_spouse") &&
        (rel.sourcePersonId === personId || rel.targetPersonId === personId)
      ) {
        const otherId =
          rel.sourcePersonId === personId
            ? rel.targetPersonId
            : rel.sourcePersonId;
        const p = map.get(otherId);
        if (p) {
          spouses.push({
            person: p,
            relationshipId: rel.id,
            tag: rel.type === "former_spouse" ? "Former Spouse" : undefined,
          });
        }
      }
    }

    // Siblings share at least one parent with this person
    const siblingMap = new Map<string, RelativeEntry>();
    if (parentIds.size > 0) {
      for (const rel of relationships) {
        const isParentEdge =
          rel.type === "parent_child" ||
          rel.type === "adoptive_parent" ||
          rel.type === "step_parent";
        if (
          isParentEdge &&
          parentIds.has(rel.sourcePersonId) &&
          rel.targetPersonId !== personId
        ) {
          const sib = map.get(rel.targetPersonId);
          if (sib && !siblingMap.has(sib.id)) {
            siblingMap.set(sib.id, { person: sib });
          }
        }
      }
    }

    const byAge = (a: RelativeEntry, b: RelativeEntry) =>
      comparePersonsByAge(a.person, b.person);

    return {
      parents: parents.sort(byAge),
      spouses: spouses.sort(byAge),
      children: children.sort(byAge),
      siblings: Array.from(siblingMap.values()).sort(byAge),
    };
  }, [members, relationships, personId]);

  const personEvents = React.useMemo(
    () => events.filter((ev) => ev.relatedPersonIds.includes(personId)),
    [events, personId]
  );

  const galleryPhotos = React.useMemo(() => {
    if (!person) return [];
    const list = [...(person.photos ?? [])];
    if (person.photoUrl && !list.some((p) => p.url === person.photoUrl)) {
      list.unshift({
        id: "portrait-primary",
        url: person.photoUrl,
        caption: `${person.fullName} portrait`,
        uploadedAt: new Date().toISOString(),
      });
    }
    return list;
  }, [person]);

  const handleConfirmDelete = () => {
    deletePerson.mutate(personId, {
      onSuccess: () => {
        setDeleteOpen(false);
        navigate(`/families/${familyId}`);
      },
    });
  };

  const handlePhotoFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setPhotoError("Please select a PNG, JPG, or WebP image.");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setPhotoError("Image must be smaller than 2 MB.");
      return;
    }
    setPhotoError(null);
    setPhotoFile(file);
    const reader = new FileReader();
    reader.onload = () => setPhotoPreview(String(reader.result));
    reader.readAsDataURL(file);
  };

  const handleUploadPhotoSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!photoFile) {
      setPhotoError("Please choose an image file first.");
      return;
    }
    uploadPhoto.mutate(
      { file: photoFile, caption: photoCaption },
      {
        onSuccess: () => {
          setPhotoModalOpen(false);
          setPhotoFile(null);
          setPhotoPreview(null);
          setPhotoCaption("");
          setPhotoError(null);
        },
      }
    );
  };

  const handleCreateEventSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (eventTitle.trim().length < 2) {
      setEventError("Please enter a short event title.");
      return;
    }
    if (!eventDate) {
      setEventError("Please select a date for this event.");
      return;
    }
    setEventError(null);
    createEvent.mutate(
      {
        title: eventTitle,
        type: eventType,
        date: eventDate,
        description: eventDesc,
        relatedPersonIds: [personId],
      },
      {
        onSuccess: () => {
          setEventModalOpen(false);
          setEventTitle("");
          setEventDate("");
          setEventDesc("");
        },
      }
    );
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-44 w-full rounded-2xl" />
        <Skeleton className="h-12 w-80 rounded-xl" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  if (isError || !person) {
    return (
      <EmptyState
        icon={<AlertCircle className="h-6 w-6 text-destructive" />}
        title="Member profile not found"
        description={
          error instanceof Error
            ? error.message
            : "This member record may have been removed."
        }
        action={
          <Button asChild variant="outline">
            <Link to={`/families/${familyId}`}>
              <ArrowLeft className="h-4 w-4" />
              Back to Workspace
            </Link>
          </Button>
        }
      />
    );
  }

  const isDeceased = Boolean(
    person.isDeceased || person.deathDate || person.deathTithi
  );
  const age = isDeceased
    ? person.deathDate
      ? calculateAge(person.birthDate, person.deathDate)
      : null
    : calculateAge(person.birthDate);

  return (
    <div className="space-y-6">
      {/* Navigation & actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          asChild
          variant="ghost"
          size="sm"
          className="text-muted-foreground"
        >
          <Link to={`/families/${familyId}`}>
            <ArrowLeft className="h-4 w-4" />
            Back to {family?.name ?? "Family"}
          </Link>
        </Button>

        {canEdit && (
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setEditOpen(true)}>
              <Pencil className="h-4 w-4" />
              Edit Profile
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setDeleteOpen(true)}
              className="text-destructive hover:bg-destructive/10 hover:text-destructive"
            >
              <Trash2 className="h-4 w-4" />
              Remove
            </Button>
          </div>
        )}
      </div>

      {/* Hero Profile Header */}
      <Card className="overflow-hidden">
        <div className="h-2 bg-gradient-to-r from-forest via-sage to-gold" />
        <CardContent className="p-6 sm:p-8">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
            <Avatar className="h-28 w-28 shrink-0 border-4 border-ivory shadow-md ring-2 ring-gold/40">
              {person.photoUrl && (
                <AvatarImage src={person.photoUrl} alt={person.fullName} />
              )}
              <AvatarFallback className="bg-forest font-serif text-3xl text-ivory">
                {getInitials(person.fullName)}
              </AvatarFallback>
            </Avatar>

            <div className="min-w-0 flex-1 space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="secondary">Generation {person.generation}</Badge>
                {isDeceased ? (
                  <Badge variant="outline">In Loving Memory</Badge>
                ) : (
                  <Badge variant="gold">Living</Badge>
                )}
              </div>

              <h2 className="font-serif text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
                {person.fullName}
              </h2>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-4 w-4 text-sage" />
                  {formatLifespan(person.birthDate, person.deathDate, isDeceased)}
                  {age !== null && (
                    <span className="text-xs">
                      ({person.deathDate ? `lived ${age} yrs` : `age ${age}`})
                    </span>
                  )}
                </span>
                {person.birthplace && (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-4 w-4 text-sage" />
                    {person.birthplace}
                  </span>
                )}
                {person.occupation && (
                  <span className="inline-flex items-center gap-1.5">
                    <Briefcase className="h-4 w-4 text-sage" />
                    {person.occupation}
                  </span>
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Profile Tabs */}
      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="relationships">
            Relationships
            <Badge variant="secondary" className="ml-1 px-1.5 py-0 text-[10px]">
              {grouped.parents.length +
                grouped.spouses.length +
                grouped.children.length +
                grouped.siblings.length}
            </Badge>
          </TabsTrigger>
          <TabsTrigger value="photos">
            Photos
            <Badge variant="secondary" className="ml-1 px-1.5 py-0 text-[10px]">
              {galleryPhotos.length}
            </Badge>
          </TabsTrigger>
          <TabsTrigger value="timeline">
            Timeline
            <Badge variant="secondary" className="ml-1 px-1.5 py-0 text-[10px]">
              {personEvents.length}
            </Badge>
          </TabsTrigger>
        </TabsList>

        {/* Tab 1: Overview */}
        <TabsContent value="overview" className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>Biography</CardTitle>
                <CardDescription>
                  Personal history, memories, and notes preserved by the family.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {person.biography ? (
                  <p className="whitespace-pre-line text-sm leading-7 text-foreground/90">
                    {person.biography}
                  </p>
                ) : (
                  <div className="rounded-xl border border-dashed border-border bg-ivory/60 p-6 text-center">
                    <p className="text-sm text-muted-foreground">
                      No biography recorded for {person.fullName} yet.
                    </p>
                    {canEdit && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="mt-3"
                        onClick={() => setEditOpen(true)}
                      >
                        Add Biography
                      </Button>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Vital Details</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <DetailRow label="Gender" value={GENDER_LABELS[person.gender]} />
                <DetailRow
                  label="Born"
                  value={formatCalendarDate(person.birthDate)}
                />
                {person.birthTithi && (
                  <DetailRow label="Birth Tithi" value={person.birthTithi} />
                )}
                {person.deathDate && (
                  <DetailRow
                    label="Passed"
                    value={formatCalendarDate(person.deathDate)}
                  />
                )}
                {person.deathTithi && (
                  <DetailRow label="Death Tithi" value={person.deathTithi} />
                )}
                <DetailRow
                  label="Birthplace"
                  value={person.birthplace ?? "Not recorded"}
                />
                <DetailRow
                  label="Occupation"
                  value={person.occupation ?? "Not recorded"}
                />
                <DetailRow
                  label="Generation"
                  value={`Generation ${person.generation}`}
                />
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Tab 2: Relationships */}
        <TabsContent value="relationships" className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              Connected relatives in {family?.name ?? "this family tree"}.
              Siblings are automatically inferred from shared parents.
            </p>
            {canEdit && (
              <Button size="sm" onClick={() => setAddRelOpen(true)}>
                <UserPlus className="h-4 w-4" />
                Add Relationship
              </Button>
            )}
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            <RelationshipGroupCard
              title="Parents"
              icon={<Users className="h-4 w-4 text-sage" />}
              entries={grouped.parents}
              emptyText="No parents linked yet."
              canEdit={canEdit}
              onRemove={(relId) => removeRelationship.mutate(relId)}
            />
            <RelationshipGroupCard
              title="Spouse / Partner"
              icon={<Heart className="h-4 w-4 text-gold" />}
              entries={grouped.spouses}
              emptyText="No spouse or partner linked yet."
              canEdit={canEdit}
              onRemove={(relId) => removeRelationship.mutate(relId)}
            />
            <RelationshipGroupCard
              title="Children"
              icon={<Users className="h-4 w-4 text-sage" />}
              entries={grouped.children}
              emptyText="No children linked yet."
              canEdit={canEdit}
              onRemove={(relId) => removeRelationship.mutate(relId)}
            />
            <RelationshipGroupCard
              title="Siblings (Inferred)"
              icon={<Users className="h-4 w-4 text-sage" />}
              entries={grouped.siblings}
              emptyText="Link shared parents to display siblings automatically."
              canEdit={false}
            />
          </div>
        </TabsContent>

        {/* Tab 3: Photos */}
        <TabsContent value="photos" className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              Portraits and archived photographs for {person.fullName}.
            </p>
            {canEdit && (
              <Button size="sm" onClick={() => setPhotoModalOpen(true)}>
                <ImagePlus className="h-4 w-4" />
                Upload Photo
              </Button>
            )}
          </div>

          {galleryPhotos.length === 0 ? (
            <EmptyState
              icon={<Camera className="h-6 w-6" />}
              title="No photos uploaded yet"
              description="Add portraits, scans, or family snapshots to keep memories attached to this profile."
              action={
                canEdit ? (
                  <Button onClick={() => setPhotoModalOpen(true)}>
                    <ImagePlus className="h-4 w-4" />
                    Upload First Photo
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {galleryPhotos.map((photo) => (
                <Card key={photo.id} className="overflow-hidden">
                  <div className="aspect-[4/3] w-full bg-ivory">
                    <img
                      src={photo.url}
                      alt={photo.caption}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="p-3.5">
                    <p className="text-sm font-medium text-foreground">
                      {photo.caption}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {formatCalendarDate(photo.uploadedAt)}
                    </p>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* Tab 4: Timeline */}
        <TabsContent value="timeline" className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              Life milestones and historical moments involving{" "}
              {person.fullName}.
            </p>
            {canEdit && (
              <Button size="sm" onClick={() => setEventModalOpen(true)}>
                <Plus className="h-4 w-4" />
                Add Event
              </Button>
            )}
          </div>

          {personEvents.length === 0 ? (
            <EmptyState
              icon={<Clock3 className="h-6 w-6" />}
              title="No timeline events recorded"
              description="Capture births, marriages, graduations, or favorite memories linked to this member."
              action={
                canEdit ? (
                  <Button onClick={() => setEventModalOpen(true)}>
                    <Plus className="h-4 w-4" />
                    Record Event
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div className="relative space-y-4 pl-6 before:absolute before:bottom-2 before:left-[9px] before:top-2 before:w-px before:bg-border">
              {personEvents.map((ev) => (
                <div key={ev.id} className="relative">
                  <span
                    aria-hidden="true"
                    className="absolute -left-6 top-5 h-3 w-3 rounded-full border-2 border-ivory bg-forest ring-2 ring-sage/40"
                  />
                  <Card className="p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Badge variant="gold">
                        {EVENT_TYPE_LABELS[ev.type]}
                      </Badge>
                      <span className="text-xs font-medium text-muted-foreground">
                        {formatCalendarDate(ev.date)}
                      </span>
                    </div>
                    <h4 className="mt-2.5 font-serif text-lg font-semibold text-foreground">
                      {ev.title}
                    </h4>
                    {ev.description && (
                      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                        {ev.description}
                      </p>
                    )}
                  </Card>
                </div>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Edit / Delete / Relationship dialogs */}
      <PersonFormDialog
        familyId={familyId}
        open={editOpen}
        onOpenChange={setEditOpen}
        person={person}
      />

      <DeletePersonDialog
        person={person}
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        onConfirm={handleConfirmDelete}
        isDeleting={deletePerson.isPending}
      />

      <AddRelationshipDialog
        familyId={familyId}
        currentPerson={person}
        members={members}
        open={addRelOpen}
        onOpenChange={setAddRelOpen}
      />

      {/* Photo upload modal */}
      <Dialog open={photoModalOpen} onOpenChange={setPhotoModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Upload Photo</DialogTitle>
            <DialogDescription>
              Add a photograph to {person.fullName}&apos;s gallery (PNG, JPG, or
              WebP up to 2 MB).
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleUploadPhotoSubmit} className="space-y-4">
            {photoError && (
              <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">
                {photoError}
              </p>
            )}
            <div className="space-y-2">
              <Input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handlePhotoFilePick}
              />
              {photoPreview && (
                <div className="overflow-hidden rounded-xl border border-border bg-ivory">
                  <img
                    src={photoPreview}
                    alt="Upload preview"
                    className="max-h-56 w-full object-contain"
                  />
                </div>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="photo-caption">Caption</Label>
              <Input
                id="photo-caption"
                placeholder="e.g., Summer reunion at Lake Champlain, 1994"
                value={photoCaption}
                onChange={(e) => setPhotoCaption(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setPhotoModalOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={uploadPhoto.isPending}>
                {uploadPhoto.isPending && (
                  <Loader2 className="h-4 w-4 animate-spin" />
                )}
                Save Photo
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Quick timeline event modal */}
      <Dialog open={eventModalOpen} onOpenChange={setEventModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Record Life Event</DialogTitle>
            <DialogDescription>
              Add a milestone directly to {person.fullName}&apos;s timeline.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateEventSubmit} className="space-y-4">
            {eventError && (
              <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">
                {eventError}
              </p>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="ev-title">Event Title</Label>
              <Input
                id="ev-title"
                placeholder="e.g., Graduated from University of Vermont"
                value={eventTitle}
                onChange={(e) => setEventTitle(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="ev-type">Type</Label>
                <Select
                  id="ev-type"
                  value={eventType}
                  onChange={(e) => setEventType(e.target.value as EventType)}
                >
                  {Object.entries(EVENT_TYPE_LABELS).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ev-date">Date</Label>
                <Input
                  id="ev-date"
                  type="date"
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ev-desc">Description (Optional)</Label>
              <Textarea
                id="ev-desc"
                rows={3}
                placeholder="Share details about this milestone..."
                value={eventDesc}
                onChange={(e) => setEventDesc(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEventModalOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={createEvent.isPending}>
                {createEvent.isPending && (
                  <Loader2 className="h-4 w-4 animate-spin" />
                )}
                Add Event
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-border/60 pb-2.5 last:border-b-0 last:pb-0">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right font-medium text-foreground">{value}</span>
    </div>
  );
}

function RelationshipGroupCard({
  title,
  icon,
  entries,
  emptyText,
  canEdit,
  onRemove,
}: {
  title: string;
  icon: React.ReactNode;
  entries: RelativeEntry[];
  emptyText: string;
  canEdit: boolean;
  onRemove?: (relationshipId: string) => void;
}) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          {icon}
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {entries.length === 0 ? (
          <p className="text-sm text-muted-foreground">{emptyText}</p>
        ) : (
          <ul className="space-y-2.5">
            {entries.map((entry) => (
              <li
                key={`${title}-${entry.person.id}-${entry.relationshipId ?? "derived"}`}
                className="flex items-center gap-3 rounded-lg border border-border/70 bg-ivory/60 p-2.5 transition-colors hover:bg-ivory"
              >
                <Link
                  to={`/families/${entry.person.familyId}/persons/${entry.person.id}`}
                  className="flex min-w-0 flex-1 items-center gap-3"
                >
                  <Avatar className="h-9 w-9 border-gold/40">
                    {entry.person.photoUrl && (
                      <AvatarImage
                        src={entry.person.photoUrl}
                        alt={entry.person.fullName}
                      />
                    )}
                    <AvatarFallback className="text-xs">
                      {getInitials(entry.person.fullName)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground hover:text-forest">
                      {entry.person.fullName}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {formatLifespan(
                        entry.person.birthDate,
                        entry.person.deathDate
                      )}
                      {entry.tag ? ` · ${entry.tag}` : ""}
                    </p>
                  </div>
                </Link>

                {canEdit && onRemove && entry.relationshipId && (
                  <button
                    type="button"
                    aria-label={`Remove link to ${entry.person.fullName}`}
                    onClick={() => onRemove(entry.relationshipId!)}
                    className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
