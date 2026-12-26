import Std

namespace JsonResponse

/- The checker receives a resolved Context.json call and two lexical scope chains,
   innermost first. Assume ordinary built-ins, terminating argument evaluation, and
   acyclic plain data without custom toJSON. The proof does not verify the parser,
   handler recognition, or the TS implementation. Unknowns range over all model values. -/

inductive Binding where
  | typeOnly
  | bound (slot : Nat)

structure Scope where
  undef : List Binding
  symbol : List Binding

inductive Expr where
  | literal
  | unknown (slot : Nat)
  | undef
  | symbolCall
  | fn
  | voided (arg : Expr)
  | wrapped (arg : Expr)
  | field (arg : Expr)
  | array (arg : Expr)

-- Syntactic decision, independent of the run-time interpretation below.
def globalName (bindings : List Binding) : Bool :=
  bindings.all fun b => match b with
    | .typeOnly => true
    | .bound _ => false

def invalid (s : Scope) : Expr → Bool
  | .undef => globalName s.undef
  | .symbolCall => globalName s.symbol
  | .fn | .voided _ => true
  | .wrapped e => invalid s e
  | _ => false

def report (s : Scope) (contextJson : Bool) (args : List Expr) : Bool :=
  contextJson && args.head?.any (invalid s)

-- A slot provides the value of an unknown expression or the result of a local call.
inductive Value where
  | scalar | undef | symbol | fn
  | field (v : Value)
  | array (v : Value)

abbrev Env := Nat → Value

def resolve (env : Env) (builtin : Value) : List Binding → Value
  | [] => builtin
  | .typeOnly :: rest => resolve env builtin rest
  | .bound slot :: _ => env slot

def run (s : Scope) (env : Env) : Expr → Value
  | .literal => .scalar
  | .unknown n => env n
  | .undef => resolve env .undef s.undef
  | .symbolCall => resolve env .symbol s.symbol
  | .fn => .fn
  | .voided _ => .undef
  | .wrapped e => run s env e
  | .field e => .field (run s env e)
  | .array e => .array (run s env e)

-- All serializable primitives share one representative. A missing field is
-- omitted, whereas a missing array element is encoded as null.
def encode : Value → Option String
  | .scalar => some "0"
  | .undef | .symbol | .fn => none
  | .field v => match encode v with
    | none => some "{}"
    | some body => some ("{\"x\":" ++ body ++ "}")
  | .array v => some ("[" ++ (encode v).getD "null" ++ "]")

theorem global_iff_always_missing (bs : List Binding) (builtin : Value)
    (h : encode builtin = none) :
    globalName bs = true ↔ ∀ env, encode (resolve env builtin bs) = none := by
  induction bs with
  | nil => simp [globalName, resolve, h]
  | cons b rest ih =>
    cases b with
    | typeOnly => simpa [globalName, resolve] using ih
    | bound n =>
      constructor
      · simp [globalName]
      · intro all
        have impossible := all (fun _ => .scalar)
        simp [resolve, encode] at impossible

theorem invalid_iff_always_missing (s : Scope) (e : Expr) :
    invalid s e = true ↔ ∀ env, encode (run s env e) = none := by
  induction e with
  | undef => exact global_iff_always_missing s.undef .undef rfl
  | symbolCall => exact global_iff_always_missing s.symbol .symbol rfl
  | wrapped e ih => exact ih
  | unknown n =>
    constructor
    · simp [invalid]
    · intro all
      have impossible := all (fun _ => .scalar)
      simp [run, encode] at impossible
  | field e ih =>
    constructor
    · simp [invalid]
    · intro all
      have impossible := all (fun _ => .scalar)
      simp [run, encode] at impossible
      split at impossible <;> contradiction
  | literal | array =>
    simp [invalid, run, encode]
    exact ⟨fun _ => .scalar, trivial⟩
  | fn | voided => simp [invalid, run, encode]

-- For any list of arguments, require a known receiver and an actual first
-- argument. A diagnostic is warranted exactly when no environment can give it a body.
theorem report_iff (s : Scope) (contextJson : Bool) (args : List Expr) :
    report s contextJson args = true ↔
      contextJson = true ∧ ∃ first tail, args = first :: tail ∧
        ∀ env, encode (run s env first) = none := by
  cases args <;> simp [report, invalid_iff_always_missing]

#print axioms global_iff_always_missing
#print axioms invalid_iff_always_missing
#print axioms report_iff

-- Replay the same expressions in the real Oxlint plugin via HONO_LEAN.
def source : Expr → String
  | .literal => "null"
  | .unknown n => s!"unknown{n}"
  | .undef => "undefined"
  | .symbolCall => "Symbol()"
  | .fn => "() => 1"
  | .voided e => "void (" ++ source e ++ ")"
  | .wrapped e => "((" ++ source e ++ ") as unknown)"
  | .field e => "{ x: " ++ source e ++ " }"
  | .array e => "[" ++ source e ++ "]"

def vectors : IO Unit := do
  let scopes : List (Scope × String) := [
    (⟨[], []⟩, ""),
    (⟨[], [.typeOnly]⟩, "type Symbol = string;"),
    (⟨[.bound 1], []⟩, "const undefined = 1;"),
    (⟨[], [.bound 2]⟩, "const Symbol = () => null;"),
    (⟨[.bound 1], [.typeOnly, .bound 2]⟩,
      "const undefined = 1; type Symbol = string; const Symbol = () => null;")]
  let atoms : List Expr := [.undef, .symbolCall, .fn, .literal, .unknown 0, .voided (.unknown 0)]
  for (s, decl) in scopes do
    for isContext in [true, false] do
      let receiver := if isContext then "c" else "other"
      let emit := fun (args : List Expr) => do
        let count := if report s isContext args then 1 else 0
        let params := String.intercalate ", " (args.map source)
        IO.println s!"case {count} {decl} app.get('/', c => {receiver}.json({params}));"
      emit []
      for atom in atoms do
        for e in [atom, .wrapped (.wrapped atom), .array atom, .field atom] do
          emit [e, .undef]

#eval vectors

end JsonResponse
