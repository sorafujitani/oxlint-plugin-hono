import Std

/- A field has already been classified and a direct return has a known owner
   and receiver. Unknown spreads/keys may set or clear the schema. This model
   excludes parsing, name resolution, mutations, and the internals of schemas. -/
namespace ResponseValidation

inductive Field where
  | schema | disabled | unknown | other

-- Specification: evaluate the object left to right, allowing either outcome
-- independently at each unknown write. The initial object has no schema.
def possible : List Field → Bool → Bool → Prop
  | [], current, target => current = target
  | .schema :: rest, _, target => possible rest true target
  | .disabled :: rest, _, target => possible rest false target
  | .unknown :: rest, _, target => possible rest false target ∨ possible rest true target
  | .other :: rest, current, target => possible rest current target

-- Implementation: inspect fields in reverse order, stopping at a possible write.
def scan : List Field → Bool → Bool
  | [], initial => initial
  | .schema :: _, _ => true
  | .disabled :: _, _ | .unknown :: _, _ => false
  | .other :: rest, initial => scan rest initial

theorem scan_append (xs ys : List Field) (b : Bool) :
    scan (xs ++ ys) b = scan xs (scan ys b) := by
  induction xs with
  | nil => rfl
  | cons x xs ih => cases x <;> simp [scan, ih]

theorem scan_mono (xs : List Field) : scan xs false = true → scan xs true = true := by
  induction xs with
  | nil => simp [scan]
  | cons x xs ih => cases x <;> simp [scan] <;> exact ih

theorem guaranteed (fields : List Field) (initial : Bool) :
    scan fields.reverse initial = true ↔ ¬ possible fields initial false := by
  induction fields generalizing initial with
  | nil => cases initial <;> simp [possible, scan]
  | cons x xs ih =>
    cases x <;> simp only [List.reverse_cons, scan_append, scan, possible]
    · exact ih true
    · exact ih false
    · rw [not_or, ← ih false, ← ih true]
      exact ⟨fun h => ⟨h, scan_mono _ h⟩, And.left⟩
    · exact ih initial

inductive Owner where
  | handler | middleware | validator | responder | nested
  deriving DecidableEq

inductive Result where
  | contextJson | plain | redirect
  deriving DecidableEq

inductive Output where
  | uncheckedJson | validatedJson | nonJson

-- With a response schema Hono passes Response objects through; only a plain
-- value reaches validation. Model the path, independent of validation success.
def output : Result → Output
  | .plain => .validatedJson
  | .contextJson => .uncheckedJson
  | .redirect => .nonJson

def report (fields : List Field) (owner : Owner) (result : Result) : Bool :=
  scan fields.reverse false && decide (owner = .handler) && decide (result = .contextJson)

theorem report_iff (fields : List Field) (owner : Owner) (result : Result) :
    report fields owner result = true ↔
      (¬ possible fields false false) ∧ owner = .handler ∧ output result = .uncheckedJson := by
  cases result <;> simp [report, guaranteed, output]

-- Each argument supplies its own direct return sites. Only the last argument
-- is registered, regardless of how many earlier middleware callbacks return JSON.
def diagnostics (fields : List Field) (args : List (List Result)) : Nat :=
  (args.getLast?.getD []).countP (report fields .handler)

theorem final_handler (fields : List Field) (middleware : List (List Result)) (body : List Result) :
    0 < diagnostics fields (middleware ++ [body]) ↔
      (¬ possible fields false false) ∧ ∃ r ∈ body, output r = .uncheckedJson := by
  simp [diagnostics, report_iff, List.getLast?_append]
  constructor
  · rintro ⟨r, h, active, unchecked⟩
    exact ⟨active, r, h, unchecked⟩
  · rintro ⟨active, r, h, unchecked⟩
    exact ⟨r, h, active, unchecked⟩

#print axioms final_handler
#print axioms guaranteed
#print axioms report_iff

-- Same source-order product as the Oxlint test, with fields of length 0 to 3.
def sequences : Nat → List (List Field)
  | 0 => [[]]
  | n + 1 => (sequences n).flatMap fun xs =>
      [Field.schema, .disabled, .unknown, .other].map fun x => xs ++ [x]

def vector : String := Id.run do
  let mut bits := "reports="
  for n in [:4] do
    for fields in sequences n do
      for owner in [Owner.handler, .middleware, .validator, .responder, .nested] do
        for result in [Result.contextJson, .plain, .redirect] do
          let found : Bool := match owner with
            | .handler => decide (diagnostics fields [[result]] > 0)
            | .middleware => decide (diagnostics fields [[result], [.plain]] > 0)
            | _ => report fields owner result
          bits := bits.push (if found then '1' else '0')
  return bits

#eval IO.println vector
end ResponseValidation
