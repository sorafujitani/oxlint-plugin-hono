import Std

namespace HandlerHtml

-- Assume a resolved final handler directly returning a query, param or header.
-- A nonempty key can supply a string. An empty or missing key selects the object.
-- Options have known, unique names. Uses are flattened local aliases (true = custom).
-- This models default conversion, not AST resolution, control flow or custom HTML.
inductive Field where
  | request
  | schema
  | disabled
  deriving DecidableEq

inductive Output where
  | html
  | json
  | custom
  deriving DecidableEq

-- The rule excludes handlers with a schema or exclusively custom uses.
def reports (fields : List Field) (uses : List Bool) (key : String) : Bool :=
  !key.isEmpty && fields.all (· != .schema) && !(!uses.isEmpty && uses.all id)

-- Runtime specification: request validation leaves the result alone; a response
-- schema serializes it as JSON. A custom responder takes over conversion.
def defaultOutput (key : String) : List Field → Output
  | [] => if key = "" then .json else .html
  | .schema :: _ => .json
  | _ :: rest => defaultOutput key rest

-- A standalone definition still exposes its original handler.
def outputs (fields : List Field) (uses : List Bool) (key : String) : List Output :=
  (if uses.isEmpty then [false] else uses).map
    (fun custom => if custom then .custom else defaultOutput key fields)

theorem default_html_iff (fields : List Field) (key : String) :
    defaultOutput key fields = .html ↔ key ≠ "" ∧ .schema ∉ fields := by
  induction fields with
  | nil => simp [defaultOutput]
  | cons field rest ih => cases field <;> simp [defaultOutput, ih]

theorem original_available (uses : List Bool) :
    (!(!uses.isEmpty && uses.all id)) = true ↔
      false ∈ (if uses.isEmpty then [false] else uses) := by
  cases uses <;> simp

-- Both directions hold for arbitrary lengths and orders of options and uses.
theorem reports_iff_html (fields : List Field) (uses : List Bool) (key : String) :
    reports fields uses key = true ↔ .html ∈ outputs fields uses key := by
  simp only [reports, Bool.and_eq_true, original_available, outputs, List.mem_map]
  simp [List.all_eq_true, default_html_iff]
  grind

#print axioms HandlerHtml.reports_iff_html

-- Compact vectors for the Oxlint/Hono test: fields, uses, key, diagnostic count.
#eval do
  let options : List (List Field) := [[], [.request], [.request, .schema], [.disabled]]
  let routes := [[], [false], [true], [true, true], [true, false], [false, true]]
  for (fields, i) in options.zipIdx do
    for (uses, j) in routes.zipIdx do
      for key in ["", "id"] do
        IO.println s!"html {i} {j} {key.isEmpty.not.toNat} {(reports fields uses key).toNat}"

end HandlerHtml
