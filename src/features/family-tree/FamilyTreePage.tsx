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
  Expand,
  FolderTree,
  Heart,
  Loader2,
  MapPin,
  Maximize2,
  Minimize2,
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
import { Switch } from "@/components/ui/switch";
import { EmptyState } from "@/components/common/EmptyState";
import { useFamilies } from "@/hooks/useFamilies";
import {
  useFamilyPersons,
  useFamilyRelationships,
  useUpdatePerson,
} from "@/hooks/usePersons";
import { useAppShell } from "@/layouts/AppShellContext";
import { formatLifespan, getInitials } from "@/lib/formatters";
import type { FamilyTree, Person, Relationship } from "@/types";
import { PersonFormDialog } from "@/features/persons/components/PersonFormDialog";
import { PersonNode } from "./components/PersonNode";
import { UnionNode } from "./components/UnionNode";
import { GenerationLabelNode } from "./components/GenerationLabelNode";
import {
  QuickAddRelativeDialog,
  type QuickRelationKind,
} from "./components/QuickAddRelativeDialog";
import { getGenerationTheme, MEMORIAL_STYLE } from "./generation-theme";
import { computeFamilyTreeLayout } from "./layout-engine";
import type { FamilyFlowNode } from "./tree-types";

const EMPTY_FAMILIES: FamilyTree[] = [];
const EMPTY_PERSONS: Person[] = [];
const EMPTY_RELATIONSHIPS: Relationship[] = [];

const nodeTypes: NodeTypes = {
  person: PersonNode,
  union: UnionNode,
  genLabel: GenerationLabelNode,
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
  const [isExpanded, setIsExpanded] = React.useState(false);

  React.useEffect(() => {
    if (!isExpanded) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsExpanded(false);
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isExpanded]);

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      if (persons.length > 0) {
        fitView({ padding: 0.2, duration: 280, maxZoom: 1.05 });
      }
    }, 60);
    return () => window.clearTimeout(timer);
  }, [isExpanded, fitView, persons.length]);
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

  // Pull computed generation from the laid-out node so colors & badge match the visual row
  const selectedGeneration = React.useMemo(() => {
    if (!selectedPersonId) return 1;
    const match = nodes.find(
      (n) => n.type === "person" && n.id === selectedPersonId
    );
    if (match && match.type === "person") {
      return match.data.person.generation;
    }
    return selectedPerson?.generation ?? 1;
  }, [nodes, selectedPersonId, selectedPerson]);

  const activeGenerations = React.useMemo(() => {
    const gens = new Set<number>();
    for (const node of nodes) {
      if (node.type === "person") {
        gens.add(node.data.person.generation);
      }
    }
    return Array.from(gens).sort((a, b) => a - b);
  }, [nodes]);

  const updatePerson = useUpdatePerson(activeFamilyId);
  const [deathDateDraft, setDeathDateDraft] = React.useState("");
  const [deathTithiDraft, setDeathTithiDraft] = React.useState("");
  const [deathDateError, setDeathDateError] = React.useState<string | null>(null);

  React.useEffect(() => {
    setDeathDateDraft(selectedPerson?.deathDate ?? "");
    setDeathTithiDraft(selectedPerson?.deathTithi ?? "");
    setDeathDateError(null);
  }, [
    selectedPerson?.id,
    selectedPerson?.deathDate,
    selectedPerson?.deathTithi,
  ]);

  const handleSaveDeathInfo = () => {
    if (!selectedPerson) return;
    if (
      deathDateDraft &&
      selectedPerson.birthDate &&
      deathDateDraft < selectedPerson.birthDate
    ) {
      setDeathDateError("Death date cannot be earlier than birth date.");
      return;
    }
    setDeathDateError(null);
    updatePerson.mutate({
      personId: selectedPerson.id,
      payload: {
        deathDate: deathDateDraft || "",
        deathTithi: deathTithiDraft.trim(),
        isDeceased: true,
      },
    });
  };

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

  // Re-run layout when tree data, relationships, or search/selection changes
  const previousFamilyRef = React.useRef<string>("");
  const previousCountRef = React.useRef<number>(0);
  const previousRelCountRef = React.useRef<number>(0);

  React.useEffect(() => {
    const familyChanged = previousFamilyRef.current !== activeFamilyId;
    const countChanged =
      previousCountRef.current !== persons.length ||
      previousRelCountRef.current !== relationships.length;
    previousFamilyRef.current = activeFamilyId;
    previousCountRef.current = persons.length;
    previousRelCountRef.current = relationships.length;

    void runLayout(familyChanged || countChanged);
  }, [activeFamilyId, persons.length, relationships.length, runLayout]);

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
            title="Re-run automatic tree layout"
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
          <Button
            variant="outline"
            size="sm"
            className="h-9"
            title={isExpanded ? "Exit fullscreen (Esc)" : "Expand tree fullscreen"}
            aria-label={isExpanded ? "Exit fullscreen" : "Expand tree fullscreen"}
            onClick={() => setIsExpanded((prev) => !prev)}
          >
            {isExpanded ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Expand className="h-3.5 w-3.5" />
            )}
            <span className="hidden sm:inline">
              {isExpanded ? "Exit Fullscreen" : "Expand"}
            </span>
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
      <div
        className={
          isExpanded
            ? "fixed inset-0 z-50 h-screen w-screen overflow-hidden"
            : "relative h-[calc(100vh-10.5rem)] min-h-[640px] w-full overflow-hidden rounded-2xl border border-[#2C4A3F] shadow-[0_14px_38px_-16px_rgba(17,30,25,0.55)]"
        }
        style={{
          background:
            "radial-gradient(circle at 22% 18%, #28473C 0%, #1B3029 48%, #12211C 100%)",
        }}
      >
        {/* Exit fullscreen floating button when expanded */}
        {isExpanded && (
          <div className="absolute left-4 top-4 z-30 flex items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setIsExpanded(false)}
              className="border border-[#43685B] bg-[#162721]/92 text-ivory shadow-lg backdrop-blur-xs hover:bg-[#1F362E]"
            >
              <Minimize2 className="h-3.5 w-3.5" />
              Exit Fullscreen (Esc)
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() =>
                fitView({ padding: 0.2, duration: 300, maxZoom: 1.05 })
              }
              className="border border-[#43685B] bg-[#162721]/92 text-ivory shadow-lg backdrop-blur-xs hover:bg-[#1F362E]"
            >
              <Maximize2 className="h-3.5 w-3.5" />
              Fit
            </Button>
          </div>
        )}

        {isLoadingTree ? (
          <div className="flex h-full items-center justify-center gap-2 text-sm text-ivory/80">
            <Loader2 className="h-5 w-5 animate-spin text-gold" />
            Calculating generation layout...
          </div>
        ) : persons.length === 0 ? (
          <div className="flex h-full items-center justify-center p-6">
            <EmptyState
              className="max-w-md border-border bg-card shadow-xl"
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
            minZoom={0.18}
            maxZoom={1.75}
            fitView
            fitViewOptions={{ padding: 0.2, maxZoom: 1.05 }}
            proOptions={{ hideAttribution: true }}
            nodesConnectable={false}
          >
            <Background
              variant={BackgroundVariant.Dots}
              gap={24}
              size={1.4}
              color="rgba(214, 185, 140, 0.20)"
            />
            <MiniMap
              className="hidden sm:block !rounded-xl !border !border-[#3D5E52] !bg-[#15251F]/92 !shadow-xl"
              nodeColor={(node) => {
                if (node.type === "union") return "#E6C78A";
                if (node.type === "genLabel") return "transparent";
                if (node.type === "person") {
                  const p = (node as Extract<FamilyFlowNode, { type: "person" }>)
                    .data.person;
                  if (p.isDeceased || p.deathDate || p.deathTithi) return "#A79C8B";
                  return getGenerationTheme(p.generation).edgeOnDark;
                }
                return "#8CC7B1";
              }}
              maskColor="rgba(12, 22, 18, 0.65)"
              pannable
              zoomable
            />
          </ReactFlow>
        )}

        {/* Relationship & generation legend */}
        {persons.length > 0 && (
          <div className="pointer-events-none absolute bottom-3 left-3 flex max-w-[calc(100%-1.5rem)] flex-col gap-1.5 rounded-xl border border-[#3B5C50] bg-[#15251F]/90 px-3 py-2 text-[11px] font-medium text-ivory/90 shadow-lg backdrop-blur-xs">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-0.5 w-4 rounded-full bg-[#8CC7B1]" />
                Parent → Child
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-0.5 w-4 rounded-full bg-[#E6C78A]" />
                Spouse
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-0 w-4 border-t-2 border-dashed border-[#E2B571]" />
                Adoptive / Step
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="h-2.5 w-2.5 rounded-sm border border-dashed"
                  style={{
                    backgroundColor: MEMORIAL_STYLE.cardBg,
                    borderColor: MEMORIAL_STYLE.border,
                  }}
                />
                Memorial
              </span>
            </div>
            {activeGenerations.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 border-t border-border/60 pt-1.5">
                {activeGenerations.map((gen) => {
                  const t = getGenerationTheme(gen);
                  return (
                    <span
                      key={gen}
                      className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold"
                      style={{
                        backgroundColor: t.badgeBg,
                        color: t.badgeText,
                      }}
                    >
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: t.accent }}
                      />
                      {t.label}
                    </span>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Slide-in Member Inspector */}
        {selectedPerson && (() => {
          const isDeceased = Boolean(
            selectedPerson.isDeceased ||
              selectedPerson.deathDate ||
              selectedPerson.deathTithi
          );
          const theme = getGenerationTheme(selectedGeneration);
          const deathDirty =
            deathDateDraft !== (selectedPerson.deathDate ?? "") ||
            deathTithiDraft !== (selectedPerson.deathTithi ?? "");
          return (
          <Card className="absolute right-3 top-3 z-20 w-[calc(100%-1.5rem)] max-w-xs overflow-hidden border-border bg-card/98 shadow-xl backdrop-blur-xs">
            <div
              className="h-1.5 w-full"
              style={{
                backgroundColor: isDeceased ? "#8F8575" : theme.accent,
              }}
            />
            <div className="p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0">
                <Avatar
                  className="h-12 w-12 shrink-0 border-2"
                  style={{
                    borderColor: isDeceased ? "#AEA494" : theme.accent,
                  }}
                >
                  {selectedPerson.photoUrl && (
                    <AvatarImage
                      src={selectedPerson.photoUrl}
                      alt={selectedPerson.fullName}
                      className={isDeceased ? "grayscale-[45%]" : undefined}
                    />
                  )}
                  <AvatarFallback
                    className="text-xs font-semibold"
                    style={{
                      backgroundColor: isDeceased
                        ? MEMORIAL_STYLE.avatarBg
                        : theme.badgeBg,
                      color: isDeceased
                        ? MEMORIAL_STYLE.avatarText
                        : theme.badgeText,
                    }}
                  >
                    {getInitials(selectedPerson.fullName)}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <h3 className="truncate font-serif text-base font-semibold text-foreground">
                    {selectedPerson.fullName}
                  </h3>
                  <div className="mt-1 flex flex-wrap items-center gap-1">
                    <span
                      className="inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold"
                      style={{
                        backgroundColor: theme.badgeBg,
                        color: theme.badgeText,
                      }}
                    >
                      {theme.label}
                    </span>
                    <Badge
                      variant={isDeceased ? "outline" : "gold"}
                      className="px-1.5 py-0 text-[10px]"
                    >
                      {isDeceased ? "Deceased" : "Living"}
                    </Badge>
                  </div>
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
                    selectedPerson.deathDate,
                    isDeceased
                  )}
                </span>
              </p>
              {selectedPerson.birthTithi && (
                <p className="pl-5 text-[11px] text-muted-foreground">
                  Birth Tithi:{" "}
                  <span className="font-medium text-foreground">
                    {selectedPerson.birthTithi}
                  </span>
                </p>
              )}
              {selectedPerson.deathTithi && (
                <p className="pl-5 text-[11px] text-muted-foreground">
                  Death Tithi:{" "}
                  <span className="font-medium text-foreground">
                    {selectedPerson.deathTithi}
                  </span>
                </p>
              )}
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

            {/* Inline Deceased flag + optional Death Date editor directly on the view card */}
            {canEdit && (
              <div className="mt-3 space-y-2.5 rounded-lg border border-border/80 bg-ivory/70 p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="inspector-deceased-switch"
                    className="cursor-pointer text-[11px] font-semibold text-foreground"
                  >
                    No longer living (Deceased)
                  </label>
                  <Switch
                    id="inspector-deceased-switch"
                    checked={isDeceased}
                    disabled={updatePerson.isPending}
                    aria-label="Mark member as deceased"
                    onCheckedChange={(checked) => {
                      if (!checked) {
                        setDeathDateDraft("");
                        setDeathDateError(null);
                      }
                      updatePerson.mutate({
                        personId: selectedPerson.id,
                        payload: checked
                          ? { isDeceased: true }
                          : { isDeceased: false, deathDate: "" },
                      });
                    }}
                  />
                </div>

                {isDeceased && (
                  <div className="space-y-2 border-t border-border/60 pt-2">
                    <div className="space-y-1">
                      <label
                        htmlFor="inspector-death-date"
                        className="block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground"
                      >
                        Death Date (Optional)
                      </label>
                      <Input
                        id="inspector-death-date"
                        type="date"
                        value={deathDateDraft}
                        onChange={(e) => {
                          setDeathDateDraft(e.target.value);
                          setDeathDateError(null);
                        }}
                        className="h-8 bg-card px-2 text-xs"
                      />
                    </div>
                    <div className="space-y-1">
                      <label
                        htmlFor="inspector-death-tithi"
                        className="block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground"
                      >
                        Death Tithi (Hindu Calendar)
                      </label>
                      <Input
                        id="inspector-death-tithi"
                        value={deathTithiDraft}
                        placeholder="e.g., Shravan Vad Amavasya"
                        onChange={(e) => setDeathTithiDraft(e.target.value)}
                        className="h-8 bg-card px-2 text-xs"
                      />
                    </div>
                    {deathDirty && (
                      <Button
                        type="button"
                        size="sm"
                        className="h-8 w-full text-[11px]"
                        onClick={handleSaveDeathInfo}
                        disabled={updatePerson.isPending}
                      >
                        {updatePerson.isPending ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          "Save Death Details"
                        )}
                      </Button>
                    )}
                    {deathDateError && (
                      <p className="text-[11px] font-medium text-destructive">
                        {deathDateError}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}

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
            </div>
          </Card>
          );
        })()}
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
