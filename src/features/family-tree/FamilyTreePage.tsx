import * as React from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  Background,
  BackgroundVariant,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
  useReactFlow,
  type Edge,
  type NodeTypes,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import {
  ArrowUpRight,
  Baby,
  Briefcase,
  Calendar,
  FolderTree,
  Heart,
  Loader2,
  MapPin,
  Maximize2,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  UserPlus,
  Users,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/common/EmptyState";
import { useFamilies } from "@/hooks/useFamilies";
import { useFamilyPersons, useFamilyRelationships } from "@/hooks/usePersons";
import { useAppShell } from "@/layouts/AppShellContext";
import { formatLifespan, getInitials } from "@/lib/formatters";
import type { FamilyTree, Person, Relationship } from "@/types";
import { PersonFormDialog } from "@/features/persons/components/PersonFormDialog";
import { PersonNode } from "./components/PersonNode";
import { UnionNode } from "./components/UnionNode";
import {
  QuickAddRelativeDialog,
  type QuickRelationKind,
} from "./components/QuickAddRelativeDialog";
import { computeFamilyTreeLayout } from "./layout-engine";
import type { FamilyFlowNode } from "./tree-types";

const EMPTY_FAMILIES: FamilyTree[] = [];
const EMPTY_PERSONS: Person[] = [];
const EMPTY_RELATIONSHIPS: Relationship[] = [];

const nodeTypes: NodeTypes = {
  person: PersonNode,
  union: UnionNode,
};

function FamilyTreeCanvas() {
  const { familyId: routeFamilyId } = useParams<{ familyId?: string }>();
  const navigate = useNavigate();
  const { openCreateFamily } = useAppShell();
  const { fitView, zoomIn, zoomOut, setCenter } = useReactFlow();

  const { data: families = EMPTY_FAMILIES, isLoading: familiesLoading } = useFamilies();

  const activeFamilyId = React.useMemo(() => {
    if (routeFamilyId && families.some((f) => f.id === routeFamilyId)) {
      return routeFamilyId;
    }
    return families[0]?.id ?? "";
  }, [routeFamilyId, families]);

  const activeFamily = React.useMemo(
    () => families.find((f) => f.id === activeFamilyId) ?? null,
    [families, activeFamilyId]
  );

  const canEdit =
    !activeFamily ||
    activeFamily.role === "owner" ||
    activeFamily.role === "admin" ||
    activeFamily.role === "editor";

  const {
    data: persons = EMPTY_PERSONS,
    isLoading: personsLoading,
  } = useFamilyPersons(activeFamilyId || undefined);
  const {
    data: relationships = EMPTY_RELATIONSHIPS,
    isLoading: relationshipsLoading,
  } = useFamilyRelationships(activeFamilyId || undefined);

  const [nodes, setNodes, onNodesChange] = useNodesState<FamilyFlowNode>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);
  const [layoutBusy, setLayoutBusy] = React.useState(false);

  const [searchQuery, setSearchQuery] = React.useState("");
  const [selectedPersonId, setSelectedPersonId] = React.useState<string | null>(
    null
  );
  const [addFirstOpen, setAddFirstOpen] = React.useState(false);
  const [editingPerson, setEditingPerson] = React.useState<Person | null>(null);
  const [quickAddState, setQuickAddState] = React.useState<{
    anchor: Person;
    kind: QuickRelationKind;
  } | null>(null);

  const selectedPerson = React.useMemo(
    () => persons.find((p) => p.id === selectedPersonId) ?? null,
    [persons, selectedPersonId]
  );

  // Reset selection when switching families
  React.useEffect(() => {
    setSelectedPersonId(null);
    setSearchQuery("");
  }, [activeFamilyId]);

  const handleSelectPerson = React.useCallback((person: Person) => {
    setSelectedPersonId(person.id);
  }, []);

  const handleQuickAdd = React.useCallback(
    (person: Person, relation: QuickRelationKind) => {
      setQuickAddState({ anchor: person, kind: relation });
    },
    []
  );

  const runLayout = React.useCallback(
    async (shouldFit = false) => {
      if (persons.length === 0) {
        setNodes((prev) => (prev.length === 0 ? prev : []));
        setEdges((prev) => (prev.length === 0 ? prev : []));
        return;
      }

      setLayoutBusy(true);
      try {
        const result = await computeFamilyTreeLayout(persons, relationships, {
          selectedPersonId,
          searchQuery,
          canEdit,
          onSelect: handleSelectPerson,
          onQuickAdd: handleQuickAdd,
        });
        setNodes(result.nodes);
        setEdges(result.edges);

        if (shouldFit) {
          requestAnimationFrame(() => {
            fitView({ padding: 0.22, duration: 380, maxZoom: 1.05 });
          });
        }
      } finally {
        setLayoutBusy(false);
      }
    },
    [
      persons,
      relationships,
      selectedPersonId,
      searchQuery,
      canEdit,
      handleSelectPerson,
      handleQuickAdd,
      setNodes,
      setEdges,
      fitView,
    ]
  );

  // Re-run ELK layout when tree data or search/selection changes
  const previousFamilyRef = React.useRef<string>("");
  const previousCountRef = React.useRef<number>(0);

  React.useEffect(() => {
    const familyChanged = previousFamilyRef.current !== activeFamilyId;
    const countChanged = previousCountRef.current !== persons.length;
    previousFamilyRef.current = activeFamilyId;
    previousCountRef.current = persons.length;

    void runLayout(familyChanged || countChanged);
  }, [activeFamilyId, persons.length, runLayout]);

  // Center canvas on the first search match when the user presses Enter
  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim().toLowerCase();
    if (!q) return;

    const matchNode = nodes.find(
      (n) =>
        n.type === "person" &&
        n.data.person.fullName.toLowerCase().includes(q)
    );
    if (matchNode && matchNode.type === "person") {
      setSelectedPersonId(matchNode.data.person.id);
      setCenter(matchNode.position.x + 112, matchNode.position.y + 48, {
        zoom: 1.05,
        duration: 420,
      });
    }
  };

  const matchCount = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return 0;
    return persons.filter(
      (p) =>
        p.fullName.toLowerCase().includes(q) ||
        (p.occupation?.toLowerCase().includes(q) ?? false) ||
        (p.birthplace?.toLowerCase().includes(q) ?? false)
    ).length;
  }, [persons, searchQuery]);

  if (familiesLoading) {
    return <Skeleton className="h-[calc(100vh-11rem)] w-full rounded-2xl" />;
  }

  if (families.length === 0) {
    return (
      <EmptyState
        icon={<FolderTree className="h-6 w-6" />}
        title="No family trees yet"
        description="Create your first family tree to start visualizing generations interactively."
        action={
          <Button onClick={openCreateFamily}>
            <Plus className="h-4 w-4" />
            Create Family Tree
          </Button>
        }
      />
    );
  }

  const isLoadingTree = personsLoading || relationshipsLoading;

  return (
    <div className="flex flex-col gap-4">
      {/* Top control bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-3 shadow-[0_1px_2px_rgba(35,61,53,0.03)] lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-col gap-2.5 sm:flex-row sm:items-center">
          {/* Family switcher */}
          <div className="w-full sm:w-64">
            <Select
              aria-label="Select family tree"
              value={activeFamilyId}
              onChange={(e) => navigate(`/families/${e.target.value}/tree`)}
              className="h-9 bg-ivory/70 font-medium"
            >
              {families.map((fam) => (
                <option key={fam.id} value={fam.id}>
                  {fam.name}
                </option>
              ))}
            </Select>
          </div>

          {/* Search member input */}
          <form
            onSubmit={handleSearchSubmit}
            className="relative flex-1 sm:max-w-xs"
          >
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Find a member (Enter to focus)..."
              aria-label="Search member in tree"
              className="h-9 bg-ivory/70 pl-8 pr-8 text-xs sm:text-sm"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchQuery("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </form>

          {searchQuery.trim() && (
            <Badge variant={matchCount > 0 ? "gold" : "outline"}>
              {matchCount} {matchCount === 1 ? "match" : "matches"}
            </Badge>
          )}
        </div>

        {/* Right toolbar actions */}
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            variant="outline"
            size="icon"
            className="h-9 w-9"
            title="Zoom in"
            aria-label="Zoom in"
            onClick={() => zoomIn({ duration: 220 })}
          >
            <ZoomIn className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            className="h-9 w-9"
            title="Zoom out"
            aria-label="Zoom out"
            onClick={() => zoomOut({ duration: 220 })}
          >
            <ZoomOut className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="h-9"
            title="Fit tree to screen"
            onClick={() =>
              fitView({ padding: 0.22, duration: 360, maxZoom: 1.05 })
            }
          >
            <Maximize2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Fit</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="h-9"
            title="Re-run automatic ELK.js layout"
            onClick={() => void runLayout(true)}
            disabled={layoutBusy}
          >
            {layoutBusy ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            <span className="hidden sm:inline">Auto Layout</span>
          </Button>
          {canEdit && (
            <Button
              size="sm"
              className="h-9"
              onClick={() => setAddFirstOpen(true)}
            >
              <Plus className="h-4 w-4" />
              Add Member
            </Button>
          )}
        </div>
      </div>

      {/* Main interactive canvas container */}
      <div className="relative h-[calc(100vh-14.5rem)] min-h-[500px] w-full overflow-hidden rounded-2xl border border-border bg-[#F4F1E9] shadow-inner">
        {isLoadingTree ? (
          <div className="flex h-full items-center justify-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin text-forest" />
            Calculating generation layout...
          </div>
        ) : persons.length === 0 ? (
          <div className="flex h-full items-center justify-center p-6">
            <EmptyState
              className="max-w-md border-border bg-card shadow-xs"
              icon={<Users className="h-6 w-6" />}
              title={`Start ${activeFamily?.name ?? "your tree"}`}
              description="Add the first family member and we'll automatically lay out parents, spouses, and children as your tree grows."
              action={
                canEdit ? (
                  <Button onClick={() => setAddFirstOpen(true)}>
                    <Plus className="h-4 w-4" />
                    Add First Member
                  </Button>
                ) : undefined
              }
            />
          </div>
        ) : (
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onPaneClick={() => setSelectedPersonId(null)}
            nodeTypes={nodeTypes}
            minZoom={0.25}
            maxZoom={1.75}
            fitView
            fitViewOptions={{ padding: 0.22, maxZoom: 1.05 }}
            proOptions={{ hideAttribution: true }}
            nodesConnectable={false}
          >
            <Background
              variant={BackgroundVariant.Dots}
              gap={22}
              size={1.25}
              color="#D5CFC1"
            />
            <MiniMap
              className="hidden sm:block !rounded-xl !border !border-border !bg-card/95 !shadow-md"
              nodeColor={(node) =>
                node.type === "union" ? "#D6B98C" : "#233D35"
              }
              maskColor="rgba(247, 245, 239, 0.72)"
              pannable
              zoomable
            />
          </ReactFlow>
        )}

        {/* Relationship legend */}
        {persons.length > 0 && (
          <div className="pointer-events-none absolute bottom-3 left-3 flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card/92 px-3 py-2 text-[11px] font-medium text-muted-foreground shadow-xs backdrop-blur-xs">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-4 rounded-full bg-[#6C7E69]" />
              Parent → Child
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-4 rounded-full bg-gold" />
              Spouse
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0 w-4 border-t-2 border-dashed border-[#B08A52]" />
              Adoptive / Step
            </span>
          </div>
        )}

        {/* Slide-in Member Inspector */}
        {selectedPerson && (
          <Card className="absolute right-3 top-3 z-20 w-[calc(100%-1.5rem)] max-w-xs border-border bg-card/98 p-4 shadow-xl backdrop-blur-xs">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0">
                <Avatar className="h-12 w-12 shrink-0 border-2 border-gold/55">
                  {selectedPerson.photoUrl && (
                    <AvatarImage
                      src={selectedPerson.photoUrl}
                      alt={selectedPerson.fullName}
                    />
                  )}
                  <AvatarFallback className="bg-forest text-ivory text-xs">
                    {getInitials(selectedPerson.fullName)}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <h3 className="truncate font-serif text-base font-semibold text-foreground">
                    {selectedPerson.fullName}
                  </h3>
                  <Badge variant="secondary" className="mt-1 text-[10px]">
                    Generation {selectedPerson.generation}
                  </Badge>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close member panel"
                onClick={() => setSelectedPersonId(null)}
                className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3.5 space-y-1.5 border-y border-border/70 py-3 text-xs text-muted-foreground">
              <p className="flex items-center gap-2">
                <Calendar className="h-3.5 w-3.5 shrink-0 text-sage" />
                <span>
                  {formatLifespan(
                    selectedPerson.birthDate,
                    selectedPerson.deathDate
                  )}
                </span>
              </p>
              {selectedPerson.occupation && (
                <p className="flex items-center gap-2 truncate">
                  <Briefcase className="h-3.5 w-3.5 shrink-0 text-sage" />
                  <span className="truncate">{selectedPerson.occupation}</span>
                </p>
              )}
              {selectedPerson.birthplace && (
                <p className="flex items-center gap-2 truncate">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-sage" />
                  <span className="truncate">{selectedPerson.birthplace}</span>
                </p>
              )}
            </div>

            {canEdit && (
              <div className="mt-3 space-y-2">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Quick Add Relative
                </p>
                <div className="grid grid-cols-3 gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 px-2 text-[11px]"
                    onClick={() =>
                      setQuickAddState({
                        anchor: selectedPerson,
                        kind: "parent",
                      })
                    }
                  >
                    <UserPlus className="h-3 w-3" />
                    Parent
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 px-2 text-[11px]"
                    onClick={() =>
                      setQuickAddState({
                        anchor: selectedPerson,
                        kind: "spouse",
                      })
                    }
                  >
                    <Heart className="h-3 w-3" />
                    Spouse
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 px-2 text-[11px]"
                    onClick={() =>
                      setQuickAddState({
                        anchor: selectedPerson,
                        kind: "child",
                      })
                    }
                  >
                    <Baby className="h-3 w-3" />
                    Child
                  </Button>
                </div>
              </div>
            )}

            <div className="mt-3 flex gap-2">
              <Button asChild size="sm" className="flex-1">
                <Link
                  to={`/families/${activeFamilyId}/persons/${selectedPerson.id}`}
                >
                  Open Profile
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
              {canEdit && (
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="h-8.5 w-8.5 shrink-0"
                  aria-label="Edit member"
                  onClick={() => setEditingPerson(selectedPerson)}
                >
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
              )}
            </div>
          </Card>
        )}
      </div>

      {/* Modals */}
      {activeFamilyId && (
        <>
          <PersonFormDialog
            familyId={activeFamilyId}
            open={addFirstOpen || Boolean(editingPerson)}
            onOpenChange={(open) => {
              if (!open) {
                setAddFirstOpen(false);
                setEditingPerson(null);
              }
            }}
            person={editingPerson}
            defaultGeneration={
              persons.length > 0
                ? Math.max(...persons.map((p) => p.generation))
                : 1
            }
          />

          <QuickAddRelativeDialog
            familyId={activeFamilyId}
            anchorPerson={quickAddState?.anchor ?? null}
            relationKind={quickAddState?.kind ?? "child"}
            members={persons}
            relationships={relationships}
            open={Boolean(quickAddState)}
            onOpenChange={(open) => {
              if (!open) setQuickAddState(null);
            }}
            onCreated={(created) => setSelectedPersonId(created.id)}
          />
        </>
      )}
    </div>
  );
}

export function FamilyTreePage() {
  return (
    <ReactFlowProvider>
      <FamilyTreeCanvas />
    </ReactFlowProvider>
  );
}
