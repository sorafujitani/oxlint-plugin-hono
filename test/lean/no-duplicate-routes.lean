import Std

/- One app, unconditional registrations and terminal handlers. Method 0 means ALL.
   Assume the shared path check and normalized expansion keys as inputs. We verify
   coverage, not parsing, Hono's router, mount snapshots or first-line selection. -/
structure Route where
  valid : Bool
  method : Nat
  keys : List Nat

structure State where
  table : List (Nat × Nat)
  count : Nat

-- Only membership matters for coverage, so the table can retain repeated keys.
def duplicate (s : State) (r : Route) : Bool :=
  r.valid && decide (r.keys ≠ []) && r.keys.all fun k =>
    s.table.contains (r.method, k) || s.table.contains (0, k)

def register (s : State) (r : Route) : State :=
  if r.valid then
    ⟨r.keys.map (r.method, ·) ++ s.table, s.count + (duplicate s r).toNat⟩
  else s

def run (rs : List Route) : State := rs.foldl register ⟨[], 0⟩

-- The specification searches the original registrations separately for each key.
def shadowed (rs : List Route) (r : Route) : Prop :=
  r.valid = true ∧ r.keys ≠ [] ∧ ∀ k ∈ r.keys, ∃ p ∈ rs,
    p.valid = true ∧ (p.method = r.method ∨ p.method = 0) ∧ k ∈ p.keys

theorem indexed (rs : List Route) (s : State) (m k : Nat) :
    (m, k) ∈ (rs.foldl register s).table ↔ (m, k) ∈ s.table ∨
      ∃ p ∈ rs, p.valid = true ∧ p.method = m ∧ k ∈ p.keys := by
  induction rs generalizing s with
  | nil => simp
  | cons r rs ih =>
    rw [List.foldl_cons, ih]
    cases h : r.valid <;> simp [register, h] <;> grind

theorem duplicate_iff (rs : List Route) (r : Route) :
    duplicate (run rs) r = true ↔ shadowed rs r := by
  simp only [duplicate, Bool.and_eq_true, decide_eq_true_eq, List.all_eq_true, Bool.or_eq_true,
    List.contains_iff_mem, run, indexed, List.not_mem_nil, false_or, shadowed]
  grind

-- Inserting an invalid route anywhere preserves both the table and the total reports.
theorem ignore_invalid (before after : List Route) (bad : Route) (h : bad.valid = false) :
    run (before ++ bad :: after) = run (before ++ after) := by
  simp [run, register, h]

theorem optional_shadows_short (rs : List Route) (method short long : Nat) :
    duplicate (run (rs ++ [⟨true, method, [short, long]⟩])) ⟨true, method, [short]⟩ = true := by
  rw [duplicate_iff]
  simp [shadowed]

#print axioms indexed
#print axioms duplicate_iff
#print axioms ignore_invalid
#print axioms optional_shadows_short

-- Same order as the PBT: short, required, optional, reserved; GET, POST, ALL.
def pairs (allowOptional : Bool) : List Nat :=
  let routes := [(true, [0]), (true, [1]), (allowOptional, [0, 1]), (false, [1])].flatMap
    fun (ok, keys) => [1, 2, 0].map fun m => Route.mk ok m keys
  routes.flatMap fun a => routes.map fun b => (run [a, b]).count

#eval IO.println s!"counts: {[pairs true, pairs false]}"
