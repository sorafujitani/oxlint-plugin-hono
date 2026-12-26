import Std

/- Assume scope resolution supplies stable function IDs and static reads (site, name).
   Each registration has a tag and one name list per path, including the base path.
   [] means unknown paths and [[]] means a static path without parameters.
   Parsing, alias resolution and identifying Hono imports are outside the proof. -/
namespace ParamNameMismatch

inductive Handler where
  | fn (id : Nat)
  | defined (body : Handler)
  | validated (validator body : Handler)
  | compose (left right : Handler)
  | opaqueCall (argument : Handler)

-- Declarative specification of which functions can receive the route context.
inductive Receives (h : Nat) : Handler → Prop where
  | direct : Receives h (.fn h)
  | defined : Receives h f → Receives h (.defined f)
  | body : Receives h f → Receives h (.validated v f)
  | left : Receives h f → Receives h (.compose f g)
  | right : Receives h g → Receives h (.compose f g)

def collect : Handler → List Nat
  | .fn h => [h]
  | .defined f | .validated _ f => collect f
  | .compose f g => collect f ++ collect g
  | .opaqueCall _ => []

theorem collect_correct (h : Nat) (t : Handler) :
    h ∈ collect t ↔ Receives h t := by
  constructor
  · induction t with
    | fn id => simp [collect]; intro eq; subst id; exact .direct
    | defined _ ih => exact fun mem => .defined (ih mem)
    | validated _ _ _ ih => exact fun mem => .body (ih mem)
    | compose _ _ l r =>
      intro mem
      rcases List.mem_append.mp mem with a | b
      · exact .left (l a)
      · exact .right (r b)
    | opaqueCall => simp [collect]
  · intro receives
    induction receives <;> simp_all [collect]

structure Registration where
  tag : Nat
  paths : List (List String)
  handler : Handler

abbrev Reads := Nat → List (Nat × String)
abbrev Report := Nat × Nat × Nat

-- Deduplicate handlers within one registration. Keep repeated reads and routes.
def inspect (reads : Reads) (r : Registration) : List Report :=
  if r.paths.isEmpty then [] else
    (collect r.handler).eraseDups.flatMap fun h =>
      ((reads h).filter fun p => !r.paths.flatten.contains p.2).map fun p => (r.tag, h, p.1)

def diagnose (reads : Reads) (rs : List Registration) : List Report :=
  rs.flatMap (inspect reads)

-- A report must have a witness in one registration. No other route supplies names.
theorem report_iff (reads : Reads) (rs : List Registration) (tag h site : Nat) :
    (tag, h, site) ∈ diagnose reads rs ↔
      ∃ r ∈ rs, r.tag = tag ∧ r.paths ≠ [] ∧ Receives h r.handler ∧
        ∃ name, (site, name) ∈ reads h ∧ ∀ path ∈ r.paths, name ∉ path := by
  rw [diagnose, List.mem_flatMap]
  apply exists_congr
  intro r
  apply and_congr_right
  intro _
  by_cases empty : r.paths = []
  · simp [inspect, empty]
  · simp [inspect, empty, List.mem_flatMap, List.mem_map, List.mem_filter,
      List.mem_flatten, collect_correct]
    grind

-- Appending registrations leaves the earlier reports intact, including multiplicity.
theorem independent (reads : Reads) (xs ys : List Registration) :
    diagnose reads (xs ++ ys) = diagnose reads xs ++ diagnose reads ys := by
  exact List.flatMap_append

-- Inserting an unrelated or correct registration cannot change even the number
-- of reports for an existing site, including when it shares the same handler.
theorem unaffected (reads : Reads) (xs ys : List Registration) (r : Registration)
    (tag h site : Nat)
    (safe : r.tag ≠ tag ∨ ¬ Receives h r.handler ∨
      ∀ name, (site, name) ∈ reads h → ∃ path ∈ r.paths, name ∈ path) :
    (diagnose reads (xs ++ [r] ++ ys)).count (tag, h, site) =
    (diagnose reads (xs ++ ys)).count (tag, h, site) := by
  have absent : (tag, h, site) ∉ diagnose reads [r] := by
    rw [report_iff]
    simp only [List.mem_singleton, exists_eq_left]
    grind
  simp only [independent, List.count_append, List.count_eq_zero_of_not_mem absent, Nat.add_zero]

#print axioms collect_correct
#print axioms report_iff
#print axioms independent
#print axioms unaffected

-- Same Cartesian product as the CLI test. Name equality is the only string operation.
private def sampleReads : Reads
  | 0 => [(0, "id"), (1, "slug")]
  | 1 => [(0, "org")]
  | _ => [(0, "validator")]

private def choices (tag : Nat) : List Registration :=
  let first : Handler := .validated (.fn 2) (.fn 0)
  let second : Handler := .defined (.fn 1)
  let handlers := [first, second, .compose first second,
    .compose (.opaqueCall (.fn 2)) (.compose first first)]
  let routes := [[["id"]], [["slug"]], [["org", "id"]], [["id"], ["slug"]], [[]], []]
  routes.flatMap fun paths => handlers.map fun handler => ⟨tag, paths, handler⟩

private def vectors : List (List (List Nat)) :=
  (choices 0).flatMap fun a => (choices 1).map fun b =>
    (diagnose sampleReads [a, b]).map fun (tag, h, site) => [tag, h, site]

#eval IO.println ("vectors=" ++ toString vectors)

end ParamNameMismatch
