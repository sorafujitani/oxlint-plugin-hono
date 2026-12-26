-- Hono 5.0.5, default router. Inputs are slash-separated segments of an
-- absolute path. The final '?' of the full route enables optional expansion.
-- String splitting, character tests and AST resolution are outside the proof.
-- The generated vectors check the model against the TypeScript implementation.
namespace RoutePath

def marker := ":__proto__".toList

def boundary : List Char → Bool
  | [] => true
  | c :: _ => !(c.isAlphanum || c == '_')

def reserved (s : String) : Bool :=
  marker.isPrefixOf s.toList && boundary (s.toList.drop marker.length)

def HasReserved (xs : List String) : Prop :=
  ∃ s ∈ xs, ∃ suffix, s.toList = marker ++ suffix ∧ boundary suffix

theorem reserved_iff (xs : List String) : xs.any reserved = true ↔ HasReserved xs := by
  simp only [List.any_eq_true, reserved, Bool.and_eq_true, List.isPrefixOf_iff_prefix,
    List.prefix_iff_eq_append, HasReserved]
  constructor
  · rintro ⟨s, hs, heq, hb⟩
    exact ⟨s, hs, _, heq.symm, hb⟩
  · rintro ⟨s, hs, suffix, heq, hb⟩
    refine ⟨s, hs, ?_⟩
    rw [heq, List.drop_left]
    exact ⟨rfl, hb⟩

def optional (s : String) : Bool := s.endsWith "?" && s.contains ':'

-- The expanded segment loses its trailing '?' before the next step.
def star (s : String) : Bool := s.endsWith (if optional s then "*?" else "*")

def scan (prev : Bool) : List String → Bool
  | [] => false
  | s :: xs =>
    if s == "" then scan prev xs
    else (prev && optional s) || scan (star s) xs

-- Independent specification: a decomposition around two adjacent segments
-- after discarding empty segments, with arbitrary context on both sides.
def Adjacent (ys : List String) : Prop :=
  ∃ left a b right, ys = left ++ a :: b :: right ∧ star a ∧ optional b

def StartsOptional (ys : List String) : Prop :=
  ∃ b rest, ys = b :: rest ∧ optional b

theorem adjacent_cons (s : String) (ys : List String) :
    Adjacent (s :: ys) ↔ (star s ∧ StartsOptional ys) ∨ Adjacent ys := by
  constructor
  · rintro ⟨left, a, b, right, heq, ha, hb⟩
    cases left with
    | nil =>
      simp only [List.nil_append, List.cons.injEq] at heq
      exact .inl ⟨heq.1.symm ▸ ha, b, right, heq.2, hb⟩
    | cons x left =>
      simp only [List.cons_append, List.cons.injEq] at heq
      exact .inr ⟨left, a, b, right, heq.2, ha, hb⟩
  · rintro (⟨ha, b, right, rfl, hb⟩ | ⟨left, a, b, right, rfl, ha, hb⟩)
    · exact ⟨[], s, b, right, rfl, ha, hb⟩
    · exact ⟨s :: left, a, b, right, rfl, ha, hb⟩

def compact (xs : List String) := xs.filter (· != "")

-- Invariant: an incoming wildcard can add exactly one boundary pair.
theorem scan_iff (xs : List String) (prev : Bool) :
    scan prev xs = true ↔ (prev ∧ StartsOptional (compact xs)) ∨ Adjacent (compact xs) := by
  induction xs generalizing prev with
  | nil => simp [scan, compact, StartsOptional, Adjacent]
  | cons s xs ih =>
    by_cases h : s = ""
    · simp [h, scan, compact, ih]
    · have hc : compact (s :: xs) = s :: compact xs := by simp [compact, h]
      rw [hc, adjacent_cons]
      simp [scan, h, ih, StartsOptional]

inductive Result where
  | protoParam | optionalAfterWildcard | ok
  deriving DecidableEq, Repr

def classify (xs : List String) (enabled : Bool) : Result :=
  if xs.any reserved then .protoParam
  else if enabled && scan false xs then .optionalAfterWildcard
  else .ok

theorem rejected_iff (xs : List String) (enabled : Bool) :
    classify xs enabled ≠ .ok ↔ HasReserved xs ∨ (enabled ∧ Adjacent (compact xs)) := by
  rw [← reserved_iff, classify]
  split
  · rename_i h
    exact iff_of_true (by simp) (.inl h)
  · rename_i h
    rw [or_iff_right h]
    simp [scan_iff]

#print axioms reserved_iff
#print axioms scan_iff
#print axioms rejected_iff

-- One line per input for the optional HONO_LEAN test. Paths use no tabs or newlines.
#eval do
  for parent in ["*", "x*", "x*y", "files", "*/dir", ":part*?", ":part{.*}", "*/:x?/dir"] do
    for child in [":name?", "/:name?", ":name", ":name{[0-9]+}?", ":name{a/b}?", "literal?",
                  "x:y?", ":id{^abc}", ":__proto__", ":__proto__?", ":__proto__{[a-z]+}",
                  ":__proto__-id", ":__proto__x", ":__proto__9", ":__proto___", "__proto__"] do
      for tail in ["", "/", "/details", "/:end?"] do
        let path := "/root/" ++ parent ++ "/" ++ child ++ tail
        let result := classify (path.splitOn "/") (path.endsWith "?")
        let reason := match result with
          | .protoParam => "protoParam"
          | .optionalAfterWildcard => "optionalAfterWildcard"
          | .ok => "ok"
        IO.println (path ++ "\t" ++ reason)

end RoutePath
